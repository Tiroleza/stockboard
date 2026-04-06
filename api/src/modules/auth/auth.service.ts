import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

const BCRYPT_COST = 12;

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

@Injectable()
export class AuthService {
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
    } catch (err) {
      throw new InternalServerErrorException('Could not create account');
    }

    const tokens = await this._generateTokens(user.id, user.role);
    return { ...tokens, user };
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    // Compare password even when user is not found to prevent timing attacks
    const dummyHash =
      '$2b$12$invalidhashusedtopreventimuserenumeration0000000000000000';
    const isValid =
      existing !== null
        ? await bcrypt.compare(dto.password, existing.passwordHash)
        : await bcrypt.compare(dto.password, dummyHash).then(() => false);

    if (!existing || !isValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (existing.deletedAt !== null) {
      throw new UnauthorizedException('Account is deactivated');
    }

    const tokens = await this._generateTokens(existing.id, existing.role);
    return {
      ...tokens,
      user: { id: existing.id, email: existing.email, role: existing.role, tenantId: existing.tenantId },
    };
  }

  async refresh(userId: string, incomingRefreshToken: string): Promise<TokenPair> {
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

    const isMatch = await bcrypt.compare(incomingRefreshToken, user.refreshTokenHash);
    if (!isMatch) {
      // Rotated token reuse detected — invalidate entire token family (ADR-007 Rule 13)
      await this.prisma.user.update({
        where: { id: userId },
        data: { refreshTokenHash: null, updatedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh token reuse detected — all sessions revoked');
    }

    // Issue new token pair (rotation)
    return this._generateTokens(userId, user.role);
  }

  async logout(userId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshTokenHash: null, updatedAt: new Date() },
    });
  }

  /**
   * Generates a new access token (15 min) and refresh token (7 days).
   * Saves the bcrypt hash of the refresh token in the database for server-side
   * validation and rotation tracking (ADR-007 Rules 1 and 13).
   */
  async _generateTokens(userId: string, role: UserRole): Promise<TokenPair> {
    // Fetch tenantId from DB since it is needed in the access token payload
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { tenantId: true },
    });

    const payload = { sub: userId, tenantId: user.tenantId, role };

    const refreshSecret = this.config.get<string>('JWT_REFRESH_SECRET');

    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(payload, { expiresIn: '15m' }),
      this.jwt.signAsync(payload, {
        secret: refreshSecret,
        expiresIn: '7d',
      }),
    ]);

    // Store bcrypt hash of refresh token — never the raw token (ADR-007 Rule 10)
    const refreshTokenHash = await bcrypt.hash(refreshToken, BCRYPT_COST);
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshTokenHash, updatedAt: new Date() },
    });

    return { accessToken, refreshToken };
  }
}
