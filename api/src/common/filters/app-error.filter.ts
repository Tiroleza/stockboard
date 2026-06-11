import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction } from '@prisma/client';
import { randomUUID } from 'crypto';
import { AppError } from '../errors/app-error';
import { PrismaService } from '../../modules/prisma/prisma.service';

/**
 * Global exception filter (ADR-012, ADR-014).
 *
 * Catches every exception thrown anywhere in the request lifecycle and
 * converts it to the standardised error envelope:
 *
 *   { error: { code, message, details? }, meta: { requestId, timestamp } }
 *
 * Rules enforced:
 * - AppError subclasses → use their own statusCode/code; never leak details
 *   that contain internal info unless the details object was explicitly
 *   constructed to be client-safe.
 * - HttpException (NestJS built-ins, class-validator) → normalise to envelope.
 * - Unknown errors → 500 with generic message; full error logged server-side.
 *   Stack traces are NEVER forwarded to the client (ADR-014).
 *
 * ADR-007 Rule 6: failed login attempts (POST /auth/login → 401) are written
 * to the immutable AuditLog table before the error response is sent.
 * The write is fire-and-forget; failures are swallowed so audit errors never
 * affect the client response.
 */
@Injectable()
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  constructor(private readonly prisma: PrismaService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<FastifyReply>();
    const request = ctx.getRequest<FastifyRequest>();
    const requestId = randomUUID();
    const timestamp = new Date().toISOString();

    if (exception instanceof AppError) {
      // Operational errors: surface code + message; include details only when
      // the caller supplied them explicitly (they are trusted to be safe).
      this.maybeLogFailedLogin(request, exception.statusCode);
      response.status(exception.statusCode).send({
        error: {
          code: exception.code,
          message: exception.message,
          ...(exception.details !== undefined && { details: exception.details }),
        },
        meta: { requestId, timestamp },
      });
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const exResponse = exception.getResponse();

      // class-validator produces { message: string[] } objects; flatten them.
      let message: string;
      if (typeof exResponse === 'string') {
        message = exResponse;
      } else {
        const raw = (exResponse as Record<string, unknown>).message;
        message = Array.isArray(raw)
          ? (raw as string[]).join(', ')
          : String(raw ?? exception.message);
      }

      this.maybeLogFailedLogin(request, status);
      response.status(status).send({
        error: {
          code: `HTTP_${status}`,
          message,
        },
        meta: { requestId, timestamp },
      });
      return;
    }

    // Truly unexpected — log with full context; never expose to client.
    this.logger.error(
      {
        requestId,
        error: exception instanceof Error ? exception.message : String(exception),
        stack: exception instanceof Error ? exception.stack : undefined,
      },
      'Unhandled exception',
    );

    response.status(500).send({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred',
      },
      meta: { requestId, timestamp },
    });
  }

  /**
   * Writes a failed-login audit entry when a POST to /auth/login returns 401.
   *
   * Scoped only to login failures — not every 401 in the system — to avoid
   * polluting the audit log with unrelated authorization failures (ADR-007 Rule 6).
   *
   * The write is intentionally not awaited: if the DB is unavailable the
   * client still receives the correct error response and the unhandled
   * rejection is logged by Node's default handler.
   */
  private maybeLogFailedLogin(request: FastifyRequest, status: number): void {
    if (status !== 401 || !request.url.includes('/auth/login')) {
      return;
    }

    const ip =
      (request.headers['x-forwarded-for'] as string | undefined)
        ?.split(',')[0]
        ?.trim() ??
      (request.ip ?? 'unknown');

    const email = this.getLoginEmail(request.body);

    this.prisma.user
      .findUnique({
        where: { email: email ?? '' },
        select: { id: true, tenantId: true },
      })
      .then((user) => {
        if (!user) return null;

        return this.prisma.auditLog.create({
          data: {
            tenantId: user.tenantId,
            userId: user.id,
            action: AuditAction.LOGIN,
            resource: request.url,
            ip,
            metadata: {
              success: false,
              method: 'POST',
              userAgent: (request.headers['user-agent'] as string | undefined) ?? null,
            },
          },
        });
      })
      .catch((err: unknown) => {
        // Audit log failures must never surface to the client (ADR-007 Rule 7).
        this.logger.warn(
          {
            error: err instanceof Error ? err.message : String(err),
          },
          'Failed to write failed-login audit log entry',
        );
      });
  }

  private getLoginEmail(body: unknown): string | null {
    if (!body || typeof body !== 'object' || !('email' in body)) {
      return null;
    }

    const email = (body as { email?: unknown }).email;
    return typeof email === 'string' && email.length > 0 ? email : null;
  }
}
