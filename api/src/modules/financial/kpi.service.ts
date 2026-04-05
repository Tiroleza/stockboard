import { Injectable, Logger } from '@nestjs/common';
import { MarketplaceType, OrderStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { MarginService } from './margin.service';
import { ReconciliationService } from './reconciliation.service';
import { KpiResponse, MarketplaceKpi } from './types';
import { ReconciliationStatus } from './types';

@Injectable()
export class KpiService {
  private readonly logger = new Logger(KpiService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly marginService: MarginService,
    private readonly reconciliationService: ReconciliationService,
  ) {}

  /**
   * Compute KPIs for a tenant, serving from Redis cache when available.
   *
   * Cache key: kpi_cache:{tenantId}
   * TTL: 5 minutes (defined in RedisService.TTL_KPI_CACHE — ADR-004)
   *
   * KPIs computed server-side — never in the frontend (ADR-006).
   * All monetary values in centavos (ADR-006).
   */
  async computeKpis(tenantId: string): Promise<KpiResponse> {
    // 1. Cache check
    const cached = await this.redis.getKpiCache(tenantId);
    if (cached) {
      this.logger.log({
        message: 'KPI cache hit',
        module: 'KpiService',
        tenantId,
      });
      return JSON.parse(cached) as KpiResponse;
    }

    this.logger.log({
      message: 'KPI cache miss — computing from DB',
      module: 'KpiService',
      tenantId,
    });

    // 2. Fetch active orders (exclude CANCELLED and RETURNED)
    const activeStatuses: OrderStatus[] = [
      OrderStatus.PENDING,
      OrderStatus.PAID,
      OrderStatus.SHIPPED,
      OrderStatus.DELIVERED,
    ];

    const orders = await this.prisma.order.findMany({
      where: {
        tenantId,
        deletedAt: null,
        status: { in: activeStatuses },
      },
      select: {
        id: true,
        marketplace: true,
        totalAmountCents: true,
      },
    });

    const orderVolume = orders.length;
    const totalRevenueCents = orders.reduce((acc, o) => acc + o.totalAmountCents, 0);
    const averageTicketCents = orderVolume > 0 ? Math.round(totalRevenueCents / orderVolume) : 0;

    // 3. Margin computation — batch fetch for efficiency
    const orderIds = orders.map((o) => o.id);
    const marginResults = await this.marginService.calculateMarginBatch(orderIds);

    // Only orders with a non-null margin contribute to the average
    const marginsWithData = marginResults.filter((m) => m.netMarginPercent !== null);
    let averageMarginPercent: number | null = null;
    if (marginsWithData.length > 0) {
      const sumMargin = marginsWithData.reduce((acc, m) => acc + (m.netMarginPercent ?? 0), 0);
      // Integer division rounded — result is still 2-decimal-place integer (e.g. 2350 = 23.50%)
      averageMarginPercent = Math.round(sumMargin / marginsWithData.length);
    }

    // 4. Reconciliation match rate
    const reconciliationResults = await this.reconciliationService.reconcile(tenantId);
    const totalReconItems = reconciliationResults.length;
    const matchedCount = reconciliationResults.filter(
      (r) => r.status === ReconciliationStatus.MATCHED,
    ).length;
    const matchRate = totalReconItems > 0 ? Math.round((matchedCount / totalReconItems) * 10000) / 100 : 100;

    // 5. Per-marketplace breakdown
    const marketplaces = Object.values(MarketplaceType);
    const byMarketplace: MarketplaceKpi[] = [];

    for (const marketplace of marketplaces) {
      const mpOrders = orders.filter((o) => o.marketplace === marketplace);
      if (mpOrders.length === 0) continue;

      const mpOrderIds = mpOrders.map((o) => o.id);
      const mpRevenueCents = mpOrders.reduce((acc, o) => acc + o.totalAmountCents, 0);
      const mpOrderVolume = mpOrders.length;
      const mpAverageTicketCents =
        mpOrderVolume > 0 ? Math.round(mpRevenueCents / mpOrderVolume) : 0;

      // Margin for this marketplace's orders (already computed in bulk above)
      const mpMarginMap = new Map(marginResults.map((m) => [m.orderId, m]));
      const mpMarginsWithData = mpOrderIds
        .map((id) => mpMarginMap.get(id))
        .filter((m) => m !== undefined && m.netMarginPercent !== null);

      let mpAverageMarginPercent: number | null = null;
      if (mpMarginsWithData.length > 0) {
        const mpSumMargin = mpMarginsWithData.reduce(
          (acc, m) => acc + (m?.netMarginPercent ?? 0),
          0,
        );
        mpAverageMarginPercent = Math.round(mpSumMargin / mpMarginsWithData.length);
      }

      // Match rate for this marketplace
      const mpReconResults = reconciliationResults.filter((r) =>
        r.orderId !== null && mpOrderIds.includes(r.orderId),
      );
      const mpTotalRecon = mpReconResults.length;
      const mpMatched = mpReconResults.filter(
        (r) => r.status === ReconciliationStatus.MATCHED,
      ).length;
      const mpMatchRate =
        mpTotalRecon > 0 ? Math.round((mpMatched / mpTotalRecon) * 10000) / 100 : 100;

      byMarketplace.push({
        marketplace,
        totalRevenueCents: mpRevenueCents,
        orderVolume: mpOrderVolume,
        averageTicketCents: mpAverageTicketCents,
        averageMarginPercent: mpAverageMarginPercent,
        matchRate: mpMatchRate,
      });
    }

    const response: KpiResponse = {
      totalRevenueCents,
      averageTicketCents,
      orderVolume,
      averageMarginPercent,
      matchRate,
      byMarketplace,
      computedAt: new Date().toISOString(),
    };

    // 6. Persist to Redis cache (TTL managed by RedisService — ADR-004)
    await this.redis.setKpiCache(tenantId, JSON.stringify(response));

    this.logger.log({
      message: 'KPI computation complete and cached',
      module: 'KpiService',
      tenantId,
      orderVolume,
      totalRevenueCents,
    });

    return response;
  }

  /**
   * Invalidate the KPI cache for a tenant.
   * Called after a sync cycle completes (ADR-006: alerts dispatched only after sync).
   *
   * Implementation: overwrite with a 1-second TTL so the key expires immediately.
   * A dedicated `del` method can be added to RedisService in the wiring step.
   */
  async invalidateCache(tenantId: string): Promise<void> {
    // Use a 1-second TTL to effectively expire the key without modifying RedisService
    await this.redis.setWithTTL(`kpi_cache:${tenantId}`, '', 1);

    this.logger.log({
      message: 'KPI cache invalidated',
      module: 'KpiService',
      tenantId,
    });
  }
}
