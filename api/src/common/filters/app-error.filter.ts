import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  Logger,
} from '@nestjs/common';
import { FastifyReply } from 'fastify';
import { randomUUID } from 'crypto';
import { AppError } from '../errors/app-error';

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
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<FastifyReply>();
    const requestId = randomUUID();
    const timestamp = new Date().toISOString();

    if (exception instanceof AppError) {
      // Operational errors: surface code + message; include details only when
      // the caller supplied them explicitly (they are trusted to be safe).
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
}
