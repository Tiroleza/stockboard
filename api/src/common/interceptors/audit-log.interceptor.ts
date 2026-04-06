import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, tap } from 'rxjs';
import { AuditAction as PrismaAuditAction } from '@prisma/client';
import { PrismaService } from '../../modules/prisma/prisma.service';

/**
 * Metadata key used by @AuditAction() decorator to tag a handler
 * with the action string that should appear in the audit log.
 */
export const AUDIT_ACTION_KEY = 'audit_action';

/**
 * Marks a controller handler for audit logging.
 * The value must match an AuditAction enum value in the Prisma schema.
 *
 * @example
 *   @AuditAction('LOGIN')
 *   async login(...) {}
 */
export const AuditAction = (action: string) =>
  Reflect.metadata(AUDIT_ACTION_KEY, action);

/**
 * AuditLogInterceptor — records critical user actions to the immutable
 * AuditLog table (ADR-007 Rules 6 and 7).
 *
 * Required fields per ADR-007 Rule 7:
 *   - userId      — from the authenticated JWT payload
 *   - tenantId    — from the authenticated JWT payload
 *   - action      — from the @AuditAction() decorator on the handler
 *   - resource    — the request URL (affected resource)
 *   - ip          — the client IP address
 *   - timestamp   — implicitly set by the database default
 *
 * Design decisions:
 *   - The log entry is written AFTER the handler succeeds (tap after response),
 *     so failed requests are not logged as successful actions. Failed login
 *     attempts should be caught in a separate error filter or in-service logging.
 *   - Audit log write failures are swallowed and never propagate to the caller —
 *     the audit trail must not break the application request flow.
 *   - The interceptor is a no-op if the handler has no @AuditAction() decorator,
 *     so it is safe to register globally without logging every request.
 */
@Injectable()
export class AuditLogInterceptor implements NestInterceptor {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const action = this.reflector.get<string | undefined>(
      AUDIT_ACTION_KEY,
      context.getHandler(),
    );

    // No audit action declared on this handler — pass through without logging.
    if (!action) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<{
      user?: { id?: string; tenantId?: string };
      url: string;
      ip: string;
      method: string;
      headers: Record<string, string | string[] | undefined>;
    }>();

    return next.handle().pipe(
      tap(async () => {
        try {
          const ip =
            (request.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim() ??
            request.ip ??
            'unknown';

          await this.prisma.auditLog.create({
            data: {
              tenantId: request.user?.tenantId ?? 'system',
              userId: request.user?.id ?? null,
              // Cast: the decorator value must be a valid AuditAction enum member.
              // Invalid values will cause a Prisma runtime error caught below.
              action: action as PrismaAuditAction,
              resource: request.url,
              ip,
              metadata: {
                method: request.method,
                userAgent: request.headers['user-agent'] ?? null,
              },
            },
          });
        } catch {
          // Audit log failures must never break the request (ADR-007 Rule 7).
          // In production, wire this catch to a structured logger so failures
          // are observable without affecting the response.
        }
      }),
    );
  }
}
