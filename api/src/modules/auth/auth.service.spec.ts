import { ConflictException, InternalServerErrorException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createHash } from 'crypto';
const tokenDigest = (value: string) => createHash('sha256').update(value).digest('hex');
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import type { RegisterDto } from './dto/register.dto';
import type { LoginDto } from './dto/login.dto';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeUser(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'user-uuid-1',
    email: 'test@example.com',
    passwordHash: '$2b$12$validhashvalue..................................',
    role: UserRole.OWNER,
    tenantId: 'tenant-uuid-1',
    refreshTokenHash: null as string | null,
    deletedAt: null as Date | null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

const mockPrisma = {
  user: {
    findUnique: jest.fn(),
    findUniqueOrThrow: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
  },
  tenant: { create: jest.fn() },
  $transaction: jest.fn(),
};

const mockJwtService = {
  signAsync: jest.fn(),
  verifyAsync: jest.fn(),
};

const mockConfigService = {
  get: jest.fn(),
  getOrThrow: jest.fn(),
};

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

function createService(): AuthService {
  return new AuthService(
    mockPrisma as unknown as PrismaService,
    mockJwtService as unknown as JwtService,
    mockConfigService as unknown as ConfigService,
  );
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = createService();

    // Default token outputs so generateTokens doesn't throw unless overridden
    mockJwtService.signAsync.mockResolvedValue('signed-token');
    mockJwtService.verifyAsync.mockResolvedValue({ sub: 'user-uuid-1', kind: 'refresh' });
    mockPrisma.user.updateMany.mockResolvedValue({ count: 1 });
    mockConfigService.get.mockReturnValue('refresh-secret-value');

    // generateTokens always fetches tenantId via findUniqueOrThrow
    mockPrisma.user.findUniqueOrThrow.mockResolvedValue({ tenantId: 'tenant-uuid-1' });

    // generateTokens stores the refreshTokenHash via update
    mockPrisma.user.update.mockResolvedValue({});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // =========================================================================
  // register
  // =========================================================================

  describe('register', () => {
    const dto: RegisterDto = {
      email: 'new@example.com',
      password: 'password123',
      tenantName: 'My Shop',
      lgpdConsent: true,
    };

    function setupSuccessfulTransaction() {
      const createdUser = makeUser({ id: 'new-user-id', email: dto.email });
      mockPrisma.$transaction.mockImplementation((cb: (tx: unknown) => unknown) => {
        const tx = {
          tenant: { create: jest.fn().mockResolvedValue({ id: 'new-tenant-id' }) },
          user: { create: jest.fn().mockResolvedValue(createdUser) },
        };
        return cb(tx);
      });
      return createdUser;
    }

    it('creates tenant + user and returns accessToken, refreshToken, and user', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null); // no conflict
      const createdUser = setupSuccessfulTransaction();

      const result = await service.register(dto);

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result.user).toEqual({
        id: createdUser.id,
        email: createdUser.email,
        role: createdUser.role,
        tenantId: createdUser.tenantId,
      });
    });

    it('throws ConflictException when email is already in use', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(makeUser());

      await expect(service.register(dto)).rejects.toThrow(ConflictException);
    });

    it('hashes the password with bcrypt before storing — never stores plaintext', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      let capturedHash: string | undefined;
      mockPrisma.$transaction.mockImplementation((cb: (tx: unknown) => unknown) => {
        const tx = {
          tenant: { create: jest.fn().mockResolvedValue({ id: 'tid' }) },
          user: {
            create: jest.fn().mockImplementation(({ data }: { data: Record<string, unknown> }) => {
              capturedHash = data.passwordHash as string;
              return Promise.resolve(makeUser({ email: dto.email }));
            }),
          },
        };
        return cb(tx);
      });

      await service.register(dto);

      expect(capturedHash).toBeDefined();
      expect(capturedHash).not.toBe(dto.password);
      // A valid bcrypt hash starts with $2b$ and has cost 12
      expect(capturedHash).toMatch(/^\$2b\$12\$/);
    });

    it('assigns OWNER role to the new user', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      let capturedRole: string | undefined;
      mockPrisma.$transaction.mockImplementation((cb: (tx: unknown) => unknown) => {
        const tx = {
          tenant: { create: jest.fn().mockResolvedValue({ id: 'tid' }) },
          user: {
            create: jest.fn().mockImplementation(({ data }: { data: Record<string, unknown> }) => {
              capturedRole = data.role as string;
              return Promise.resolve(makeUser({ email: dto.email, role: UserRole.OWNER }));
            }),
          },
        };
        return cb(tx);
      });

      await service.register(dto);

      expect(capturedRole).toBe(UserRole.OWNER);
    });

    it('stores a non-null refreshTokenHash in the DB after registration', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);
      setupSuccessfulTransaction();

      await service.register(dto);

      // user.update is called by _generateTokens to persist the refreshTokenHash
      expect(mockPrisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            refreshTokenHash: expect.any(String),
          }),
        }),
      );
      const storedHash: string = mockPrisma.user.update.mock.calls[0][0].data.refreshTokenHash;
      expect(storedHash.length).toBeGreaterThan(0);
    });

    it('throws InternalServerErrorException when transaction fails', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);
      mockPrisma.$transaction.mockRejectedValue(new Error('DB error'));

      await expect(service.register(dto)).rejects.toThrow(InternalServerErrorException);
    });
  });

  // =========================================================================
  // login
  // =========================================================================

  describe('login', () => {
    const dto: LoginDto = { email: 'test@example.com', password: 'correct-password' };

    it('returns tokens and user when credentials are valid', async () => {
      const hash = await bcrypt.hash(dto.password, 12);
      const user = makeUser({ passwordHash: hash });
      mockPrisma.user.findUnique.mockResolvedValue(user);

      const result = await service.login(dto);

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result.user.email).toBe(dto.email);
    });

    it('throws UnauthorizedException when email is not found', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.login(dto)).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when password is wrong', async () => {
      const hash = await bcrypt.hash('different-password', 12);
      const user = makeUser({ passwordHash: hash });
      mockPrisma.user.findUnique.mockResolvedValue(user);

      await expect(service.login({ ...dto, password: 'wrong-password' })).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('throws UnauthorizedException("Account is deactivated") for soft-deleted users', async () => {
      const hash = await bcrypt.hash(dto.password, 12);
      const user = makeUser({ passwordHash: hash, deletedAt: new Date() });
      mockPrisma.user.findUnique.mockResolvedValue(user);

      await expect(service.login(dto)).rejects.toThrow('Account is deactivated');
    });

    it('calls bcrypt.compare even when user is not found (anti-enumeration timing safety)', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);
      const compareSpy = jest.spyOn(bcrypt, 'compare');

      await service.login(dto).catch(() => {
        // expected to throw
      });

      expect(compareSpy).toHaveBeenCalledTimes(1);
    });
  });

  // =========================================================================
  // refresh
  // =========================================================================

  describe('refresh', () => {
    const userId = 'user-uuid-1';
    const rawRefreshToken = 'raw-refresh-token-value';

    it('returns a new token pair on valid refresh token (rotation)', async () => {
      const hash = await bcrypt.hash(tokenDigest(rawRefreshToken), 12);
      const user = makeUser({ refreshTokenHash: hash });
      mockPrisma.user.findUnique.mockResolvedValue(user);

      const result = await service.refresh(userId, rawRefreshToken);

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
    });

    it('throws UnauthorizedException when user does not exist', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.refresh(userId, rawRefreshToken)).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when refreshTokenHash is null (already revoked)', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(makeUser({ refreshTokenHash: null }));

      await expect(service.refresh(userId, rawRefreshToken)).rejects.toThrow(UnauthorizedException);
    });

    it('clears refreshTokenHash and throws when hash does not match (reuse detection)', async () => {
      const hash = await bcrypt.hash(tokenDigest('different-token'), 12);
      const user = makeUser({ refreshTokenHash: hash });
      mockPrisma.user.findUnique.mockResolvedValue(user);

      await expect(service.refresh(userId, rawRefreshToken)).rejects.toThrow(UnauthorizedException);

      // Must clear the hash (invalidate entire token family) — ADR-007 Rule 13
      expect(mockPrisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: userId },
          data: expect.objectContaining({ refreshTokenHash: null }),
        }),
      );
    });

    it('clears refreshTokenHash when no stored hash exists and user is found', async () => {
      const user = makeUser({ refreshTokenHash: null });
      mockPrisma.user.findUnique.mockResolvedValue(user);

      await expect(service.refresh(userId, rawRefreshToken)).rejects.toThrow(UnauthorizedException);

      // Should update to clear the hash (defensive: no-op but still called)
      expect(mockPrisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ refreshTokenHash: null }),
        }),
      );
    });

    it('rejects the old token after rotation (old hash is gone from DB)', async () => {
      const hash = await bcrypt.hash(tokenDigest(rawRefreshToken), 12);
      const user = makeUser({ refreshTokenHash: hash });
      mockPrisma.user.findUnique.mockResolvedValue(user);

      // First refresh succeeds
      await service.refresh(userId, rawRefreshToken);

      // Simulate DB state after rotation: hash is updated to new value
      // Old token attempt with null stored hash (family invalidated scenario)
      mockPrisma.user.findUnique.mockResolvedValue(makeUser({ refreshTokenHash: null }));

      await expect(service.refresh(userId, rawRefreshToken)).rejects.toThrow(UnauthorizedException);
    });
  });

  // =========================================================================
  // logout
  // =========================================================================

  describe('logout', () => {
    it('clears refreshTokenHash in the DB', async () => {
      const userId = 'user-uuid-1';
      await service.logout(userId);

      expect(mockPrisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: userId },
          data: expect.objectContaining({ refreshTokenHash: null }),
        }),
      );
    });
  });

  // =========================================================================
  // generateTokens
  // =========================================================================

  describe('generateTokens', () => {
    const userId = 'user-uuid-1';
    const role = UserRole.OWNER;

    it('signs access token with 15m expiry', async () => {
      await service.generateTokens(userId, role);

      expect(mockJwtService.signAsync).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({ expiresIn: '15m' }),
      );
    });

    it('signs refresh token with 7d expiry', async () => {
      await service.generateTokens(userId, role);

      expect(mockJwtService.signAsync).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({ expiresIn: '7d' }),
      );
    });

    it('includes sub, tenantId, and role in the JWT payload', async () => {
      await service.generateTokens(userId, role);

      const firstCallPayload = mockJwtService.signAsync.mock.calls[0][0];
      expect(firstCallPayload).toEqual(
        expect.objectContaining({
          sub: userId,
          tenantId: 'tenant-uuid-1',
          role,
        }),
      );
    });

    it('stores the bcrypt hash of the refresh token in the DB (never stores raw token)', async () => {
      // Use two distinct token strings so we can verify which one got hashed
      let callCount = 0;
      mockJwtService.signAsync.mockImplementation(() => {
        callCount++;
        return Promise.resolve(callCount === 1 ? 'access-token-value' : 'refresh-token-value');
      });

      await service.generateTokens(userId, role);

      const updateCall = mockPrisma.user.update.mock.calls[0][0];
      const storedHash: string = updateCall.data.refreshTokenHash;

      // The stored value must be a bcrypt hash of the refresh token, not the raw token
      expect(storedHash).not.toBe('refresh-token-value');
      expect(storedHash).toMatch(/^\$2b\$/);

      const isMatch = await bcrypt.compare(tokenDigest('refresh-token-value'), storedHash);
      expect(isMatch).toBe(true);
    });

    it('uses JWT_REFRESH_SECRET from config for the refresh token', async () => {
      mockConfigService.get.mockReturnValue('my-refresh-secret');

      await service.generateTokens(userId, role);

      expect(mockJwtService.signAsync).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({ secret: 'my-refresh-secret' }),
      );
    });
  });
});
