import { Injectable, Logger } from '@nestjs/common';
import { MarketplaceType, OrderStatus, PaymentStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  ReconciliationResult,
  ReconciliationStatus,
  ReconciliationSummary,
} from './types';

export interface ReconcileOptions {
  marketplace?: MarketplaceType;
  since?: Date;
}

@Injectable()
export class ReconciliationService {
  private readonly logger = new Logger(ReconciliationService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Match orders with payments for a given tenant.
   *
   * Each order produces EXACTLY one of the four canonical statuses (ADR-006):
   *   MATCHED           — order + payment exist, amounts agree
   *   UNMATCHED_SALE    — order exists, no approved payment found
   *   AMOUNT_MISMATCH   — order + payment exist, amounts differ
   *
   * In addition, orphan payments (no corresponding order) produce:
   *   UNMATCHED_PAYMENT — payment exists, no corresponding order
   *
   * All amount comparisons use integer centavos — ADR-006.
   */
  async reconcile(
    tenantId: string,
    options: ReconcileOptions = {},
  ): Promise<ReconciliationResult[]> {
    const { marketplace, since } = options;

    // Fetch all non-deleted, non-cancelled, non-returned orders for the tenant
    const orders = await this.prisma.order.findMany({
      where: {
        tenantId,
        deletedAt: null,
        status: { in: [OrderStatus.PAID, OrderStatus.SHIPPED, OrderStatus.DELIVERED] },
        ...(marketplace ? { marketplace } : {}),
        ...(since ? { createdAt: { gte: since } } : {}),
      },
      include: {
        payments: {
          where: {
            deletedAt: null,
            status: PaymentStatus.APPROVED,
          },
          orderBy: { paidAt: 'desc' },
        },
      },
    });

    // Fetch all approved payments that might be orphans (no order link or
    // order was soft-deleted / not in the filtered set above).
    // We collect the order IDs we already processed to detect orphans.
    const processedOrderIds = new Set(orders.map((o) => o.id));

    const results: ReconciliationResult[] = [];

    for (const order of orders) {
      const approvedPayments = order.payments; // already filtered to APPROVED

      if (approvedPayments.length === 0) {
        // Order exists but no approved payment
        results.push({
          orderId: order.id,
          paymentId: null,
          status: ReconciliationStatus.UNMATCHED_SALE,
          orderAmountCents: order.totalAmountCents,
          paymentAmountCents: null,
          diffCents: null,
        });
        continue;
      }

      // Use the most recent approved payment (first after ordering by paidAt desc)
      const payment = approvedPayments[0];
      const orderAmount: number = order.totalAmountCents;
      const paymentAmount: number = approvedPayments.reduce((sum, p) => sum + p.amountCents, 0);

      if (orderAmount === paymentAmount) {
        results.push({
          orderId: order.id,
          paymentId: payment.id,
          status: ReconciliationStatus.MATCHED,
          orderAmountCents: orderAmount,
          paymentAmountCents: paymentAmount,
          diffCents: null,
        });
      } else {
        // Integer subtraction — no floating point (ADR-006)
        const diffCents = Math.abs(orderAmount - paymentAmount);
        results.push({
          orderId: order.id,
          paymentId: payment.id,
          status: ReconciliationStatus.AMOUNT_MISMATCH,
          orderAmountCents: orderAmount,
          paymentAmountCents: paymentAmount,
          diffCents,
        });
      }
    }

    // Detect UNMATCHED_PAYMENT — approved payments whose order is not in our set
    // (soft-deleted orders, cancelled orders filtered out, or truly orphan payments)
    const orphanPayments = await this.prisma.payment.findMany({
      where: {
        tenantId,
        deletedAt: null,
        status: PaymentStatus.APPROVED,
        orderId: { notIn: Array.from(processedOrderIds) },
        ...(marketplace ? { marketplace } : {}),
        ...(since ? { createdAt: { gte: since } } : {}),
      },
    });

    for (const payment of orphanPayments) {
      results.push({
        orderId: null,
        paymentId: payment.id,
        status: ReconciliationStatus.UNMATCHED_PAYMENT,
        orderAmountCents: null,
        paymentAmountCents: payment.amountCents,
        diffCents: null,
      });
    }

    this.logger.log({
      message: 'Reconciliation complete',
      module: 'ReconciliationService',
      tenantId,
      marketplace: marketplace ?? 'ALL',
      total: results.length,
      matched: results.filter((r) => r.status === ReconciliationStatus.MATCHED).length,
      unmatchedSale: results.filter((r) => r.status === ReconciliationStatus.UNMATCHED_SALE).length,
      unmatchedPayment: results.filter((r) => r.status === ReconciliationStatus.UNMATCHED_PAYMENT).length,
      amountMismatch: results.filter((r) => r.status === ReconciliationStatus.AMOUNT_MISMATCH).length,
    });

    return results;
  }

  /**
   * Aggregate statistics from a reconciliation run.
   * Re-runs reconcile internally — callers should cache the result if needed.
   */
  async getReconciliationSummary(
    tenantId: string,
    options: ReconcileOptions = {},
  ): Promise<ReconciliationSummary> {
    const results = await this.reconcile(tenantId, options);

    let matched = 0;
    let unmatchedSale = 0;
    let unmatchedPayment = 0;
    let amountMismatch = 0;
    let totalDivergentAmountCents = 0;

    for (const r of results) {
      switch (r.status) {
        case ReconciliationStatus.MATCHED:
          matched++;
          break;
        case ReconciliationStatus.UNMATCHED_SALE:
          unmatchedSale++;
          break;
        case ReconciliationStatus.UNMATCHED_PAYMENT:
          unmatchedPayment++;
          break;
        case ReconciliationStatus.AMOUNT_MISMATCH:
          amountMismatch++;
          // diffCents is always set for AMOUNT_MISMATCH
          totalDivergentAmountCents += r.diffCents ?? 0;
          break;
      }
    }

    return {
      totalOrders: results.length,
      matched,
      unmatchedSale,
      unmatchedPayment,
      amountMismatch,
      totalDivergentAmountCents,
    };
  }
}
