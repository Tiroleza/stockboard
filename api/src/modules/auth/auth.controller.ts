import {
  Controller,
  Post,
  Body,
  Req,
  Res,
  UseGuards,
  HttpCode,
  HttpStatus,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { FastifyRequest, FastifyReply } from 'fastify';
import { AuthService } from './auth.service';
import { registerSchema, RegisterDto } from './dto/register.dto';
import { loginSchema, LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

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

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * POST /auth/register
   *
   * Creates a new Tenant + Owner user. Requires explicit LGPD consent in the
   * request body (lgpdConsent: true). Returns an access token and sets the
   * refresh token in an HTTP-only secure cookie (ADR-007 Rule 1).
   */
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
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
   */
  @Post('login')
  @HttpCode(HttpStatus.OK)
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
   */
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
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
  async logout(
    @CurrentUser() user: { id: string },
    @Res({ passthrough: true }) response: FastifyReply,
  ) {
    await this.authService.logout(user.id);

    response.clearCookie(REFRESH_COOKIE, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    });

    return { message: 'Logged out successfully' };
  }
}
