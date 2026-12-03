import { Injectable, Logger } from '@nestjs/common';
import { FeeType, MarketplaceType, OrderStatus, PaymentStatus } from '@prisma/client';
import { orderFinancials } from './order-financials';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { KpiResponse, MarketplaceKpi, TimelinePoint, TimelineResponse } from './types';

@Injectable()
export class KpiService {
  private readonly logger = new Logger(KpiService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  private async getReportingWindow(
    tenantId: string,
    period: string,
    activeStatuses: OrderStatus[],
  ): Promise<{ startDate: Date; endDate: Date; endDay: Date }> {
    const today = new Date();
    const endDay = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
    const endDate = new Date(endDay.getTime() + 86400000 - 1);
    const startDate = new Date(endDay.getTime() - Number(period) * 86400000);
    return { startDate, endDate, endDay };
  }

  /**
   * Compute KPIs for a tenant, serving from Redis cache when available.
   *
   * Cache key: kpi_cache:{tenantId}
   * TTL: 5 minutes (defined in RedisService.TTL_KPI_CACHE — ADR-004)
   *
   * KPIs computed server-side — never in the frontend (ADR-006).
   * All monetary values in centavos (ADR-006).
   *
   * Optimized: single Prisma query with all includes, margins and
   * reconciliation computed in-memory (was 3 round-trips).
   */
  async computeKpis(
    tenantId: string,
    period: string = '30',
    options?: { assistantRevision: bigint },
  ): Promise<KpiResponse> {
    const validPeriods = ['7', '30', '90'];
    const safePeriod = validPeriods.includes(period) ? period : '30';
    const cachePeriod = options
      ? `${safePeriod}:assistant:${options.assistantRevision}:${new Date().toISOString().slice(0, 10)}`
      : safePeriod;

    // 1. Cache check
    const cached = await this.redis.getKpiCache(tenantId, cachePeriod);
    if (cached) {
      this.logger.log({
        message: 'KPI cache hit',
        module: 'KpiService',
        tenantId,
        period: safePeriod,
      });
      return JSON.parse(cached) as KpiResponse;
    }

    this.logger.log({
      message: 'KPI cache miss — computing from DB',
      module: 'KpiService',
      tenantId,
      period: safePeriod,
    });

    // 2. Single query: fetch orders with all relations needed for
    //    revenue, margins, and reconciliation (replaces 3 separate round-trips)
    const activeStatuses: OrderStatus[] = [
      OrderStatus.PAID,
      OrderStatus.SHIPPED,
      OrderStatus.DELIVERED,
    ];

    const { startDate, endDate } = await this.getReportingWindow(
      tenantId,
      safePeriod,
      activeStatuses,
    );

    const orders = await this.prisma.order.findMany({
      where: {
        tenantId,
        deletedAt: null,
        status: { in: activeStatuses },
        createdAt: { gte: startDate, lte: endDate },
      },
      include: {
        items: true,
        fees: { where: { deletedAt: null } },
        payments: {
          where: { deletedAt: null, status: PaymentStatus.APPROVED },
          orderBy: { paidAt: 'desc' },
        },
      },
    });

    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    const financialAvailable = tenant?.isDemo ?? false;
    const summarize = (rows: typeof orders) => {
      const finances = rows.map(order => orderFinancials(order, financialAvailable));
      const totalRevenueCents = rows.reduce((n, o) => n + o.totalAmountCents, 0);
      const totalCommissionCents = finances.reduce((n, f) => n + f.financialBreakdown.marketplaceFeeCents, 0);
      const totalShippingCents = finances.reduce((n, f) => n + f.financialBreakdown.shippingCents, 0);
      const totalOtherFeesCents = finances.reduce((n, f) => n + f.financialBreakdown.otherFeesCents, 0);
      const totalProductCostCents = financialAvailable ? finances.reduce((n, f) => n + (f.financialBreakdown.productCostCents ?? 0), 0) : null;
      const netProfitCents = financialAvailable ? finances.reduce((n, f) => n + (f.netMarginCents ?? 0), 0) : null;
      const eligible = finances.filter(f => f.reconciliationStatus !== null);
      return {
        totalRevenueCents, orderVolume: rows.length,
        averageTicketCents: rows.length ? Math.round(totalRevenueCents / rows.length) : 0,
        averageMarginPercent: netProfitCents !== null && totalRevenueCents ? Math.round(netProfitCents / totalRevenueCents * 10000) : null,
        matchRate: eligible.length ? Math.round(eligible.filter(f => f.reconciliationStatus === 'MATCHED').length / eligible.length * 10000) / 100 : 0,
        totalCommissionCents, totalShippingCents, totalOtherFeesCents, totalProductCostCents, netProfitCents,
      };
    };
    const byMarketplace = [...new Set(orders.map(o => o.marketplace))].map(marketplace => ({ marketplace, ...summarize(orders.filter(o => o.marketplace === marketplace)) }));
    const response: KpiResponse = { ...summarize(orders), financialAvailable, byMarketplace, computedAt: new Date().toISOString() };
    // 6. Persist to Redis cache (TTL managed by RedisService — ADR-004)
    await this.redis.setKpiCache(tenantId, cachePeriod, JSON.stringify(response));

    this.logger.log({
      message: 'KPI computation complete and cached',
      module: 'KpiService',
      tenantId,
      period: safePeriod,
      orderVolume: response.orderVolume,
      totalRevenueCents: response.totalRevenueCents,
    });

    return response;
  }

  /**
   * Compute revenue timeline grouped by date and marketplace.
   *
   * Cache key: kpi_timeline:{tenantId}:{period}
   * TTL: 5 minutes (same as KPI cache — ADR-004).
   *
   * All monetary values in centavos (ADR-006).
   * KPIs computed server-side — never in the frontend (ADR-006).
   */
  async computeTimeline(tenantId: string, period: string = '30'): Promise<TimelineResponse> {
    const validPeriods = ['7', '30', '90'];
    const safePeriod = validPeriods.includes(period) ? period : '30';

    // 1. Cache check
    const cached = await this.redis.getTimelineCache(tenantId, safePeriod);
    if (cached) {
      this.logger.log({
        message: 'Timeline cache hit',
        module: 'KpiService',
        tenantId,
        period: safePeriod,
      });
      return JSON.parse(cached) as TimelineResponse;
    }

    this.logger.log({
      message: 'Timeline cache miss — computing from DB',
      module: 'KpiService',
      tenantId,
      period: safePeriod,
    });

    // 2. Build date range
    const activeStatuses: OrderStatus[] = [
      OrderStatus.PAID,
      OrderStatus.SHIPPED,
      OrderStatus.DELIVERED,
    ];

    const { startDate, endDate, endDay } = await this.getReportingWindow(
      tenantId,
      safePeriod,
      activeStatuses,
    );

    // 3. Query — select only the fields needed for the timeline
    const orders = await this.prisma.order.findMany({
      where: {
        tenantId,
        deletedAt: null,
        status: { in: activeStatuses },
        createdAt: { gte: startDate, lte: endDate },
      },
      select: {
        totalAmountCents: true,
        marketplace: true,
        createdAt: true,
      },
    });

    // 4. Aggregate by date → marketplace in-memory
    // Map<dateString, Map<marketplace, revenueCents>>
    const aggregated = new Map<string, Map<string, number>>();

    for (const order of orders) {
      const dateKey = order.createdAt.toISOString().split('T')[0];
      if (!aggregated.has(dateKey)) {
        aggregated.set(dateKey, new Map<string, number>());
      }
      const byMp = aggregated.get(dateKey)!;
      const mp = String(order.marketplace);
      byMp.set(mp, (byMp.get(mp) ?? 0) + order.totalAmountCents);
    }

    // 5. Generate a point for every date in the range (including days with no orders)
    const points: TimelinePoint[] = [];
    const cursor = new Date(startDate);

    while (cursor <= endDay) {
      const dateKey = cursor.toISOString().split('T')[0];
      const byMpMap = aggregated.get(dateKey);
      const byMarketplace = byMpMap
        ? Array.from(byMpMap.entries()).map(([marketplace, revenueCents]) => ({
            marketplace,
            revenueCents,
          }))
        : [];

      points.push({ date: dateKey, byMarketplace });
      cursor.setDate(cursor.getDate() + 1);
    }

    // Already in ASC order (cursor traversal is chronological)

    const response: TimelineResponse = {
      period: safePeriod,
      points,
      computedAt: new Date().toISOString(),
    };

    // 6. Persist to Redis cache (TTL managed by RedisService — ADR-004)
    await this.redis.setTimelineCache(tenantId, safePeriod, JSON.stringify(response));

    this.logger.log({
      message: 'Timeline computation complete and cached',
      module: 'KpiService',
      tenantId,
      period: safePeriod,
      pointCount: points.length,
    });

    return response;
  }

  /**
   * Invalidate the KPI cache for a tenant.
   * Called after a sync cycle completes (ADR-006: alerts dispatched only after sync).
   * Uses RedisService.invalidateKpiCache which issues a proper DEL command (ADR-004).
   */
  async invalidateCache(tenantId: string): Promise<void> {
    await this.redis.invalidateKpiCache(tenantId);

    this.logger.log({
      message: 'KPI cache invalidated',
      module: 'KpiService',
      tenantId,
    });
  }
}
