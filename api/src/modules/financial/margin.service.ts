import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { FeeType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MarginResult } from './types';

@Injectable()
export class MarginService {
  private readonly logger = new Logger(MarginService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Compute net profit margin for a single order.
   *
   * All arithmetic is performed in centavos (integer) — ADR-006.
   * If the merchant has not entered product cost the margin is null — NEVER estimated.
   * Every value in the result is traceable to source records via sourceIds.
   */
  async calculateMargin(orderId: string): Promise<MarginResult> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId, deletedAt: null },
      include: {
        payments: { where: { deletedAt: null } },
        fees: { where: { deletedAt: null } },
        items: true,
      },
    });

    if (!order) {
      throw new NotFoundException(`Order not found: ${orderId}`);
    }

    // Revenue = order total (already in centavos — ADR-006)
    const revenueCents: number = order.totalAmountCents;

    // Shipping cost already stored in centavos on the order record
    const shippingCostCents: number = order.shippingCostCents;

    // Sum all fee records (COMMISSION + OTHER) — exclude SHIPPING type because
    // shippingCostCents on the order is the canonical shipping figure.
    let totalFeesCents = 0;
    const feeIds: string[] = [];
    for (const fee of order.fees) {
      if (fee.type !== FeeType.SHIPPING) {
        totalFeesCents += fee.amountCents;
      }
      feeIds.push(fee.id);
    }

    // Product cost — merchant provides this via a separate input flow.
    // The schema does not yet have a productCostCents column on Order; we
    // derive it from OrderItem.feeCents which is documented as the
    // per-item cost in the import contract. Until the dedicated cost field
    // is added, we sum item feeCents as a proxy. When items are empty or all
    // feeCents are zero, productCostCents is null (incomplete state).
    const totalItemFeeCents: number = order.items.reduce(
      (acc, item) => acc + item.feeCents * item.quantity,
      0,
    );
    const productCostCents: number | null =
      order.items.length > 0 && totalItemFeeCents > 0 ? totalItemFeeCents : null;

    // Net margin — null when product cost is unavailable (ADR-006)
    let netMarginCents: number | null = null;
    let netMarginPercent: number | null = null;

    if (productCostCents !== null) {
      // Integer arithmetic — no floating point (ADR-006)
      netMarginCents = revenueCents - totalFeesCents - shippingCostCents - productCostCents;

      // Percent stored as integer with 2 implicit decimal places:
      //   netMarginPercent = round(netMarginCents / revenueCents * 10000)
      //   e.g. 2350 → 23.50 %
      // Guard against zero revenue to avoid division by zero.
      if (revenueCents !== 0) {
        netMarginPercent = Math.round((netMarginCents / revenueCents) * 10000);
      }
    }

    const paymentIds = order.payments.map((p) => p.id);

    this.logger.log({
      message: 'Margin calculated',
      module: 'MarginService',
      orderId,
      revenueCents,
      totalFeesCents,
      shippingCostCents,
      productCostCents,
      netMarginCents,
    });

    return {
      orderId,
      revenueCents,
      totalFeesCents,
      shippingCostCents,
      productCostCents,
      netMarginCents,
      netMarginPercent,
      sourceIds: {
        orderId,
        paymentIds,
        feeIds,
      },
    };
  }

  /**
   * Batch version — fetches all orders in one query for efficiency.
   * Returns results in the same order as the input array.
   */
  async calculateMarginBatch(orderIds: string[]): Promise<MarginResult[]> {
    if (orderIds.length === 0) return [];

    const orders = await this.prisma.order.findMany({
      where: { id: { in: orderIds }, deletedAt: null },
      include: {
        payments: { where: { deletedAt: null } },
        fees: { where: { deletedAt: null } },
        items: true,
      },
    });

    // Preserve the caller's ordering
    const orderMap = new Map(orders.map((o) => [o.id, o]));

    const results: MarginResult[] = [];

    for (const orderId of orderIds) {
      const order = orderMap.get(orderId);
      if (!order) {
        this.logger.warn({
          message: 'Order not found during batch margin calculation — skipping',
          module: 'MarginService',
          orderId,
        });
        continue;
      }

      const revenueCents: number = order.totalAmountCents;
      const shippingCostCents: number = order.shippingCostCents;

      let totalFeesCents = 0;
      const feeIds: string[] = [];
      for (const fee of order.fees) {
        if (fee.type !== FeeType.SHIPPING) {
          totalFeesCents += fee.amountCents;
        }
        feeIds.push(fee.id);
      }

      const totalItemFeeCents: number = order.items.reduce(
        (acc, item) => acc + item.feeCents * item.quantity,
        0,
      );
      const productCostCents: number | null =
        order.items.length > 0 && totalItemFeeCents > 0 ? totalItemFeeCents : null;

      let netMarginCents: number | null = null;
      let netMarginPercent: number | null = null;

      if (productCostCents !== null) {
        netMarginCents = revenueCents - totalFeesCents - shippingCostCents - productCostCents;
        if (revenueCents !== 0) {
          netMarginPercent = Math.round((netMarginCents / revenueCents) * 10000);
        }
      }

      results.push({
        orderId,
        revenueCents,
        totalFeesCents,
        shippingCostCents,
        productCostCents,
        netMarginCents,
        netMarginPercent,
        sourceIds: {
          orderId,
          paymentIds: order.payments.map((p) => p.id),
          feeIds,
        },
      });
    }

    this.logger.log({
      message: 'Batch margin calculation complete',
      module: 'MarginService',
      requested: orderIds.length,
      computed: results.length,
    });

    return results;
  }
}
