import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { createHash, randomUUID } from 'crypto';
const tokenDigest = (value: string) => createHash('sha256').update(value).digest('hex');
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

const BCRYPT_COST = 12;

/**
 * Pre-computed valid bcrypt hash used when a user is not found.
 * This ensures `bcrypt.compare` always runs a full hash comparison,
 * preventing timing-based user enumeration attacks (ADR-007 Rule 10).
 *
 * An invalid hash format (e.g. '$2b$12$invalidhash...') causes bcrypt to
 * short-circuit and return immediately — leaking whether the user exists.
 * A valid hash of any string is required so bcrypt runs its full work factor.
 */
const TIMING_SAFE_HASH = bcrypt.hashSync('timing-attack-prevention-dummy', BCRYPT_COST);

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  tenantId: string;
}

interface AuthResult extends TokenPair {
  user: AuthUser;
}

export interface UserDataExport {
  profile: {
    id: string;
    email: string;
    role: string;
    tenantId: string;
    createdAt: Date;
  };
  ordersCount: number;
  marketplaceConnections: number;
  exportedAt: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResult> {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException('Email already in use');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_COST);

    let user: AuthUser;
    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const tenant = await tx.tenant.create({
          data: { name: dto.tenantName },
        });

        const created = await tx.user.create({
          data: {
            email: dto.email,
            passwordHash,
            role: UserRole.OWNER,
            tenantId: tenant.id,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        });

        return created;
      });

      user = { id: result.id, email: result.email, role: result.role, tenantId: result.tenantId };
    } catch {
      throw new InternalServerErrorException('Could not create account');
    }

    const tokens = await this.generateTokens(user.id, user.role);
    return { ...tokens, user };
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    // Always run bcrypt.compare against a valid hash to prevent timing-based
    // user enumeration. An invalid dummy hash format causes bcrypt to exit early,
    // leaking whether the user exists via response time differences (ADR-007 Rule 10).
    const hash = existing ? existing.passwordHash : TIMING_SAFE_HASH;
    const isValid = await bcrypt.compare(dto.password, hash);

    if (!existing || !isValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (existing.deletedAt !== null) {
      throw new UnauthorizedException('Account is deactivated');
    }

    const tokens = await this.generateTokens(existing.id, existing.role);

    // Login alert — stub: log intent, mail service to be wired later
    if (existing.notifEmailLogin) {
      this.logger.log({
        message: 'Login alert email stub — mail service not yet configured',
        module: 'AuthService',
        userId: existing.id,
      });
    }

    return {
      ...tokens,
      user: { id: existing.id, email: existing.email, role: existing.role, tenantId: existing.tenantId },
    };
  }

  async refresh(userId: string, incomingRefreshToken: string): Promise<TokenPair> {
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; kind: string }>(incomingRefreshToken, {
        secret: this.config.get<string>('JWT_REFRESH_SECRET'), algorithms: ['HS256'],
      });
      if (payload.sub !== userId || payload.kind !== 'refresh') throw new Error('Invalid refresh identity');
    } catch { throw new UnauthorizedException('Refresh token is invalid or expired'); }
    const user = await this.prisma.user.findUnique({
      where: { id: userId, deletedAt: null },
    });

    if (!user || !user.refreshTokenHash) {
      // Token family is already invalidated or user does not exist —
      // treat as token theft: clear any stored hash and reject.
      if (user) {
        await this.prisma.user.update({
          where: { id: userId },
          data: { refreshTokenHash: null, updatedAt: new Date() },
        });
      }
      throw new UnauthorizedException('Refresh token is invalid or has been revoked');
    }

    const isMatch = await bcrypt.compare(tokenDigest(incomingRefreshToken), user.refreshTokenHash);
    if (!isMatch) {
      // Rotated token reuse detected — invalidate entire token family (ADR-007 Rule 13)
      await this.prisma.user.update({
        where: { id: userId },
        data: { refreshTokenHash: null, updatedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh token reuse detected — all sessions revoked');
    }

    // Issue new token pair (rotation)
    return this.generateTokens(userId, user.role, user.refreshTokenHash);
  }

  async logout(userId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshTokenHash: null, updatedAt: new Date() },
    });
  }

  /**
   * LGPD data portability — exports all personal data for a user (ADR-007 Rule 8).
   * Returns aggregated data counts and profile information as JSON.
   */
  async exportUserData(userId: string, tenantId: string): Promise<UserDataExport> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId, tenantId, deletedAt: null },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const [ordersCount, connectionsCount] = await Promise.all([
      this.prisma.order.count({ where: { tenantId } }),
      this.prisma.marketplaceConnection.count({ where: { tenantId } }),
    ]);

    return {
      profile: {
        id: user.id,
        email: user.email,
        role: user.role,
        tenantId: user.tenantId,
        createdAt: user.createdAt,
      },
      ordersCount,
      marketplaceConnections: connectionsCount,
      exportedAt: new Date().toISOString(),
    };
  }

  /**
   * LGPD right to deletion — soft-deletes the account by setting deletedAt.
   * A 30-day grace period applies before permanent deletion (ADR-007 Rule 9).
   * The actual cascade deletion of orders, financials, and connections is
   * performed by a background job after the grace period expires.
   */
  async softDeleteAccount(userId: string, tenantId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId, tenantId, deletedAt: null },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        deletedAt: new Date(),
        // Invalidate all sessions immediately on account deletion (ADR-007 Rule 11)
        refreshTokenHash: null,
        updatedAt: new Date(),
      },
    });
  }

  /**
   * Revokes all existing sessions by issuing a fresh token pair.
   * Because generateTokens overwrites the stored refreshTokenHash, all
   * previously issued refresh tokens become invalid immediately (ADR-007 Rule 11).
   */
  async revokeAllSessions(userId: string, role: UserRole): Promise<TokenPair> {
    return this.generateTokens(userId, role);
  }

  /**
   * Generates a new access token (15 min) and refresh token (7 days).
   * Saves the bcrypt hash of a SHA-256 digest of the refresh token in the database for server-side
   * validation and rotation tracking (ADR-007 Rules 1 and 13).
   *
   * The JWT payload includes tenantId so guards can enforce tenant isolation
   * without additional DB lookups.
   */
  async generateTokens(userId: string, role: UserRole, expectedRefreshHash?: string): Promise<TokenPair> {
    // Fetch tenantId from DB since it is needed in the access token payload
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { tenantId: true },
    });

    const payload = { sub: userId, tenantId: user.tenantId, role };

    const refreshSecret = this.config.get<string>('JWT_REFRESH_SECRET');

    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(payload, { expiresIn: '15m' }),
      this.jwt.signAsync({ ...payload, kind: 'refresh', jti: randomUUID() }, {
        secret: refreshSecret,
        expiresIn: '7d',
      }),
    ]);

    // Store bcrypt hash of refresh token — never the raw token (ADR-007 Rule 10)
    const refreshTokenHash = await bcrypt.hash(tokenDigest(refreshToken), BCRYPT_COST);
    if (expectedRefreshHash) {
      const rotated = await this.prisma.user.updateMany({
        where: { id: userId, refreshTokenHash: expectedRefreshHash, deletedAt: null },
        data: { refreshTokenHash, updatedAt: new Date() },
      });
      if (rotated.count !== 1) throw new UnauthorizedException('Session changed during refresh');
    } else {
      await this.prisma.user.update({ where: { id: userId }, data: { refreshTokenHash, updatedAt: new Date() } });
    }

    return { accessToken, refreshToken };
  }
}
