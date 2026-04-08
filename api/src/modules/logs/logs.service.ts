import { Injectable } from '@nestjs/common';
import { MarketplaceType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { CircuitBreakerService } from '../marketplace/circuit-breaker/circuit-breaker.service';

/**
 * Aggregates operational state from Redis sync snapshots, the circuit breaker,
 * recent audit logs, and marketplace connections into a single view for the
 * admin Logs page.
 *
 * ADR-011: structured observability — all relevant state surfaces through a
 * single endpoint instead of requiring access to raw infrastructure.
 */
@Injectable()
export class LogsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly circuitBreaker: CircuitBreakerService,
  ) {}

  async getOperationalStatus(tenantId: string) {
    const marketplaces = [MarketplaceType.MERCADO_LIVRE, MarketplaceType.SHOPEE];

    // 1. Per-marketplace sync state from Redis + circuit breaker state.
    const syncStates = await Promise.all(
      marketplaces.map(async (mp) => {
        const raw = await this.redis.getSyncState(tenantId, mp);
        const state = raw ? (JSON.parse(raw) as {
          lastSyncAt?: string | null;
          recordsSynced?: number;
          errors?: string[];
        }) : null;

        const cbState = this.circuitBreaker.getState(mp);

        return {
          marketplace: mp,
          circuitBreaker: cbState,
          lastSyncAt: state?.lastSyncAt ?? null,
          recordsSynced: state?.recordsSynced ?? 0,
          errors: state?.errors ?? [],
        };
      }),
    );

    // 2. Recent audit logs (last 50, ordered by most recent first).
    //    AuditLog fields: id, tenantId, userId, action, resource, resourceId,
    //    metadata, ip, createdAt  (ADR-007 schema — no separate `timestamp` column).
    const recentAuditLogs = await this.prisma.auditLog.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        action: true,
        userId: true,
        ip: true,
        createdAt: true,
        metadata: true,
        resource: true,
        resourceId: true,
      },
    });

    // 3. Active marketplace connections (soft-delete aware).
    const connections = await this.prisma.marketplaceConnection.findMany({
      where: { tenantId, deletedAt: null },
      select: {
        marketplace: true,
        lastSyncAt: true,
        createdAt: true,
      },
    });

    return {
      syncStates,
      recentAuditLogs,
      connections,
      serverUptime: process.uptime(),
      timestamp: new Date().toISOString(),
    };
  }
}
