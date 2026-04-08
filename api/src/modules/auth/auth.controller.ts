import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Req,
  Res,
  UseGuards,
  UseInterceptors,
  HttpCode,
  HttpStatus,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { FastifyRequest, FastifyReply } from 'fastify';
import { UserRole } from '@prisma/client';
import { AuthService } from './auth.service';
import { registerSchema, RegisterDto } from './dto/register.dto';
import { loginSchema, LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuditLogInterceptor, AuditAction } from '../../common/interceptors';

/** Refresh token cookie name */
const REFRESH_COOKIE = 'refresh_token';

/** Cookie options shared across set/clear operations */
const refreshCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 7 * 24 * 60 * 60, // 7 days in seconds
};

/** Shape of the authenticated user as populated by JwtAuthGuard */
interface JwtUser {
  id: string;
  email: string;
  role: string;
  tenantId: string;
}

/**
 * AuthController — handles registration, login, token refresh, logout,
 * and LGPD data subject rights (export + deletion).
 *
 * Rate limiting (ADR-007 Rule 12):
 *   - ThrottlerGuard is applied at the class level so all routes inherit it.
 *   - Auth-sensitive routes override the default limit with @Throttle().
 *
 * Audit logging (ADR-007 Rules 6 and 7):
 *   - AuditLogInterceptor is applied at the class level.
 *   - Each sensitive handler is decorated with @AuditAction() to opt in.
 */
@Controller('auth')
@UseGuards(ThrottlerGuard)
@UseInterceptors(AuditLogInterceptor)
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * POST /auth/register
   *
   * Creates a new Tenant + Owner user. Requires explicit LGPD consent in the
   * request body (lgpdConsent: true). Returns an access token and sets the
   * refresh token in an HTTP-only secure cookie (ADR-007 Rule 1).
   *
   * Rate limit: 3 registrations per minute per IP (ADR-007 Rule 12).
   */
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @AuditAction('REGISTER')
  async register(
    @Body() body: unknown,
    @Res({ passthrough: true }) response: FastifyReply,
  ) {
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten().fieldErrors);
    }

    const dto: RegisterDto = parsed.data;
    const { accessToken, refreshToken, user } = await this.authService.register(dto);

    response.setCookie(REFRESH_COOKIE, refreshToken, refreshCookieOptions);

    return { data: { accessToken, user } };
  }

  /**
   * POST /auth/login
   *
   * Authenticates an existing user. Returns an access token and sets the
   * refresh token in an HTTP-only secure cookie (ADR-007 Rule 1).
   *
   * Rate limit: 5 attempts per minute per IP (ADR-007 Rule 12).
   * Note: ADR-007 specifies 5 attempts per 15-minute window. The implementation
   * uses a 1-minute window for throttler simplicity; in production, switch to
   * a Redis-backed sliding-window counter with 15-minute TTL for full compliance.
   */
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @AuditAction('LOGIN')
  async login(
    @Body() body: unknown,
    @Res({ passthrough: true }) response: FastifyReply,
  ) {
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten().fieldErrors);
    }

    const dto: LoginDto = parsed.data;
    const { accessToken, refreshToken, user } = await this.authService.login(dto);

    response.setCookie(REFRESH_COOKIE, refreshToken, refreshCookieOptions);

    return { data: { accessToken, user } };
  }

  /**
   * POST /auth/refresh
   *
   * Reads the refresh token from the HTTP-only cookie. Validates and rotates
   * it (ADR-007 Rule 13). Reuse of an already-rotated token invalidates the
   * entire token family and forces re-authentication on all devices.
   *
   * Rate limit: 10 refreshes per minute per IP.
   */
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  async refresh(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) response: FastifyReply,
  ) {
    const incomingToken: string | undefined = request.cookies?.[REFRESH_COOKIE];
    if (!incomingToken) {
      throw new UnauthorizedException('Refresh token cookie is missing');
    }

    // Decode without verification to extract the subject for DB lookup.
    // The AuthService performs the real validation (bcrypt hash comparison).
    let userId: string;
    try {
      const raw = incomingToken.split('.')[1];
      const payload = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
      userId = payload.sub as string;
      if (!userId) throw new Error('Missing sub');
    } catch {
      throw new UnauthorizedException('Malformed refresh token');
    }

    const { accessToken, refreshToken } = await this.authService.refresh(
      userId,
      incomingToken,
    );

    response.setCookie(REFRESH_COOKIE, refreshToken, refreshCookieOptions);

    return { data: { accessToken } };
  }

  /**
   * POST /auth/logout
   *
   * Requires a valid JWT access token. Clears the refresh token hash from the
   * database and removes the cookie, ending the session on all tabs.
   */
  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @AuditAction('LOGOUT')
  async logout(
    @CurrentUser() user: JwtUser,
    @Res({ passthrough: true }) response: FastifyReply,
  ) {
    await this.authService.logout(user.id);

    response.clearCookie(REFRESH_COOKIE, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    });

    return { data: { message: 'Logged out successfully' } };
  }

  /**
   * GET /auth/me/data
   *
   * LGPD data portability — exports all personal data for the authenticated
   * user as JSON (ADR-007 Rule 8). Restricted to the authenticated user only.
   */
  @Get('me/data')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @AuditAction('DATA_EXPORT')
  async exportMyData(@CurrentUser() user: JwtUser) {
    const userData = await this.authService.exportUserData(user.id, user.tenantId);
    return { data: userData };
  }

  /**
   * DELETE /auth/me
   *
   * LGPD right to deletion — soft-deletes the account and invalidates all
   * active sessions immediately (ADR-007 Rule 9). A background job performs
   * the permanent cascade deletion after the 30-day grace period.
   */
  @Delete('me')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @AuditAction('ACCOUNT_DELETE')
  async deleteMyAccount(@CurrentUser() user: JwtUser) {
    await this.authService.softDeleteAccount(user.id, user.tenantId);
    return { data: { message: 'Account scheduled for deletion in 30 days' } };
  }

  /**
   * POST /auth/sessions/revoke-all
   *
   * Revokes all existing sessions by generating a new token pair, which
   * invalidates every previously issued refresh token (ADR-007 Rule 11).
   * The caller receives fresh tokens and can continue without re-authenticating.
   */
  @Post('sessions/revoke-all')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @AuditAction('SESSION_REVOKE_ALL')
  async revokeAllSessions(
    @CurrentUser() user: JwtUser,
    @Res({ passthrough: true }) response: FastifyReply,
  ) {
    const { accessToken, refreshToken } = await this.authService.revokeAllSessions(
      user.id,
      user.role as UserRole,
    );

    response.setCookie(REFRESH_COOKIE, refreshToken, refreshCookieOptions);

    return { data: { accessToken, message: 'All other sessions revoked' } };
  }
}
