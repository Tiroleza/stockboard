import { Injectable, Logger } from '@nestjs/common';
import { FeeType, MarketplaceType, OrderStatus, PaymentStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { KpiResponse, MarketplaceKpi } from './types';

@Injectable()
export class KpiService {
  private readonly logger = new Logger(KpiService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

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
  async computeKpis(tenantId: string, period: string = '30'): Promise<KpiResponse> {
    const validPeriods = ['7', '30', '90'];
    const safePeriod = validPeriods.includes(period) ? period : '30';

    // 1. Cache check
    const cached = await this.redis.getKpiCache(tenantId, safePeriod);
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
      OrderStatus.PENDING,
      OrderStatus.PAID,
      OrderStatus.SHIPPED,
      OrderStatus.DELIVERED,
    ];

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - Number(safePeriod));
    startDate.setHours(0, 0, 0, 0);

    const orders = await this.prisma.order.findMany({
      where: {
        tenantId,
        deletedAt: null,
        status: { in: activeStatuses },
        createdAt: { gte: startDate },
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

    // 3. Compute aggregates in-memory
    const orderVolume = orders.length;
    const totalRevenueCents = orders.reduce((acc, o) => acc + o.totalAmountCents, 0);
    const averageTicketCents = orderVolume > 0 ? Math.round(totalRevenueCents / orderVolume) : 0;

    // 4. Margin computation in-memory (same logic as MarginService)
    let marginSum = 0;
    let marginCount = 0;

    // Per-marketplace accumulators
    const mpData = new Map<MarketplaceType, {
      revenueCents: number;
      orderVolume: number;
      marginSum: number;
      marginCount: number;
      matched: number;
      total: number;
      commissionCents: number;
      shippingCents: number;
      otherFeesCents: number;
      productCostCents: number;
    }>();

    let globalCommissionCents = 0;
    let globalShippingCents = 0;
    let globalOtherFeesCents = 0;
    let globalProductCostCents = 0;

    for (const order of orders) {
      // ── Margin ──
      const revenueCents = order.totalAmountCents;
      const shippingCostCents = order.shippingCostCents;

      let totalFeesCents = 0;
      let orderCommissionCents = 0;
      let orderShippingCents = 0;
      let orderOtherFeesCents = 0;
      for (const fee of order.fees) {
        if (fee.type === FeeType.COMMISSION) {
          orderCommissionCents += fee.amountCents;
          totalFeesCents += fee.amountCents;
        } else if (fee.type === FeeType.SHIPPING) {
          orderShippingCents += fee.amountCents;
        } else if (fee.type === FeeType.OTHER) {
          orderOtherFeesCents += fee.amountCents;
          totalFeesCents += fee.amountCents;
        }
      }

      const totalItemFeeCents = order.items.reduce(
        (acc, item) => acc + item.feeCents * item.quantity,
        0,
      );
      const productCostCents =
        order.items.length > 0 && totalItemFeeCents > 0 ? totalItemFeeCents : null;

      globalCommissionCents += orderCommissionCents;
      globalShippingCents += orderShippingCents;
      globalOtherFeesCents += orderOtherFeesCents;
      globalProductCostCents += totalItemFeeCents;

      let netMarginPercent: number | null = null;
      if (productCostCents !== null) {
        const netMarginCents = revenueCents - totalFeesCents - shippingCostCents - productCostCents;
        if (revenueCents !== 0) {
          netMarginPercent = Math.round((netMarginCents / revenueCents) * 10000);
        }
      }

      if (netMarginPercent !== null) {
        marginSum += netMarginPercent;
        marginCount++;
      }

      // ── Reconciliation (in-memory) ──
      const approvedPayments = order.payments;
      let isMatched = false;
      if (approvedPayments.length > 0) {
        isMatched = approvedPayments[0].amountCents === order.totalAmountCents;
      }

      // ── Per-marketplace accumulation ──
      let mp = mpData.get(order.marketplace);
      if (!mp) {
        mp = { revenueCents: 0, orderVolume: 0, marginSum: 0, marginCount: 0, matched: 0, total: 0, commissionCents: 0, shippingCents: 0, otherFeesCents: 0, productCostCents: 0 };
        mpData.set(order.marketplace, mp);
      }
      mp.revenueCents += order.totalAmountCents;
      mp.orderVolume++;
      mp.total++;
      mp.commissionCents += orderCommissionCents;
      mp.shippingCents += orderShippingCents;
      mp.otherFeesCents += orderOtherFeesCents;
      mp.productCostCents += totalItemFeeCents;
      if (isMatched) mp.matched++;
      if (netMarginPercent !== null) {
        mp.marginSum += netMarginPercent;
        mp.marginCount++;
      }
    }

    const averageMarginPercent = marginCount > 0 ? Math.round(marginSum / marginCount) : null;

    // Global match rate
    const totalReconItems = orders.length;
    let globalMatched = 0;
    for (const mp of mpData.values()) {
      globalMatched += mp.matched;
    }
    const matchRate = totalReconItems > 0
      ? Math.round((globalMatched / totalReconItems) * 10000) / 100
      : 100;

    // 5. Per-marketplace breakdown
    const byMarketplace: MarketplaceKpi[] = [];
    for (const [marketplace, mp] of mpData) {
      const mpAverageTicketCents = mp.orderVolume > 0 ? Math.round(mp.revenueCents / mp.orderVolume) : 0;
      const mpAverageMarginPercent = mp.marginCount > 0 ? Math.round(mp.marginSum / mp.marginCount) : null;
      const mpMatchRate = mp.total > 0 ? Math.round((mp.matched / mp.total) * 10000) / 100 : 100;

      const mpNetProfitCents = mp.revenueCents - mp.commissionCents - mp.shippingCents - mp.otherFeesCents - mp.productCostCents;

      byMarketplace.push({
        marketplace,
        totalRevenueCents: mp.revenueCents,
        orderVolume: mp.orderVolume,
        averageTicketCents: mpAverageTicketCents,
        averageMarginPercent: mpAverageMarginPercent,
        matchRate: mpMatchRate,
        totalCommissionCents: mp.commissionCents,
        totalShippingCents: mp.shippingCents,
        totalOtherFeesCents: mp.otherFeesCents,
        totalProductCostCents: mp.productCostCents,
        netProfitCents: mpNetProfitCents,
      });
    }

    const globalNetProfitCents = totalRevenueCents - globalCommissionCents - globalShippingCents - globalOtherFeesCents - globalProductCostCents;

    const response: KpiResponse = {
      totalRevenueCents,
      averageTicketCents,
      orderVolume,
      averageMarginPercent,
      matchRate,
      totalCommissionCents: globalCommissionCents,
      totalShippingCents: globalShippingCents,
      totalOtherFeesCents: globalOtherFeesCents,
      totalProductCostCents: globalProductCostCents,
      netProfitCents: globalNetProfitCents,
      byMarketplace,
      computedAt: new Date().toISOString(),
    };

    // 6. Persist to Redis cache (TTL managed by RedisService — ADR-004)
    await this.redis.setKpiCache(tenantId, safePeriod, JSON.stringify(response));

    this.logger.log({
      message: 'KPI computation complete and cached',
      module: 'KpiService',
      tenantId,
      period: safePeriod,
      orderVolume,
      totalRevenueCents,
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
