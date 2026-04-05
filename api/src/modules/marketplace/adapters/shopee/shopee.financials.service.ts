import { Injectable, Logger } from '@nestjs/common';
import {
  FeeType,
  MarketplaceConnection,
  MarketplaceType,
  PaymentStatus,
} from '@prisma/client';

import { PrismaService } from '../../../prisma/prisma.service';
import {
  NormalizedFee,
  NormalizedFinancials,
  NormalizedPayment,
} from '../../interfaces/normalized-types';
import { ShopeeAuthService } from './shopee.auth.service';

const SHOPEE_API_BASE = 'https://partner.shopeemobile.com/api/v2';
const SHOPEE_PAYMENT_BASE = `${SHOPEE_API_BASE}/payment`;
const SHOPEE_ORDER_LIST_BASE = `${SHOPEE_API_BASE}/order`;

/**
 * Maps a Shopee escrow status to the internal PaymentStatus enum.
 * Unknown statuses fall back to PENDING so that a new Shopee status does not
 * break an entire sync cycle (ADR-005: never fabricate data).
 *
 * Shopee escrow order_income statuses from get_escrow_detail:
 * The response does not expose a single status field the same way ML does.
 * We derive the payment status from whether buyer_total_amount is populated
 * and the order status passed through. We treat the presence of escrow data
 * as APPROVED (escrow is released on COMPLETED orders).
 */
function mapEscrowPaymentStatus(orderStatus: string): PaymentStatus {
  const map: Record<string, PaymentStatus> = {
    COMPLETED: PaymentStatus.APPROVED,
    SHIPPED: PaymentStatus.PENDING,
    READY_TO_SHIP: PaymentStatus.PENDING,
    PROCESSED: PaymentStatus.PENDING,
    CANCELLED: PaymentStatus.REJECTED,
    IN_CANCEL: PaymentStatus.PENDING,
    TO_RETURN: PaymentStatus.REFUNDED,
    UNPAID: PaymentStatus.PENDING,
  };
  return map[orderStatus] ?? PaymentStatus.PENDING;
}

/**
 * Maps a Shopee escrow fee description to the internal FeeType enum.
 * Shopee exposes fees under `escrow_amount_breakdown` or `buyer_transaction_fee`.
 * All unrecognised types map to OTHER rather than being silently dropped.
 */
function mapShopeeEscrowFeeType(feeLabel: string): FeeType {
  const normalized = feeLabel.toLowerCase();
  if (
    normalized.includes('commission') ||
    normalized.includes('transaction_fee') ||
    normalized.includes('service_fee')
  ) {
    return FeeType.COMMISSION;
  }
  if (
    normalized.includes('shipping') ||
    normalized.includes('logistics')
  ) {
    return FeeType.SHIPPING;
  }
  return FeeType.OTHER;
}

@Injectable()
export class ShopeeFinancialsService {
  private readonly logger = new Logger(ShopeeFinancialsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: ShopeeAuthService,
  ) {}

  // ── Public ──────────────────────────────────────────────────────────────────

  async fetchFinancials(
    connection: MarketplaceConnection,
    since?: Date,
  ): Promise<NormalizedFinancials> {
    const token = await this.authService.getValidToken(connection);
    const shopId = Number((connection as any).externalAccountId ?? 0);

    // Fetch completed orders in the window — escrow details are only available
    // for COMPLETED orders (payment has been released by Shopee).
    const completedOrderSns = await this.fetchCompletedOrderSns(
      token,
      shopId,
      since,
    );

    if (completedOrderSns.length === 0) {
      return { payments: [], fees: [] };
    }

    const allPayments: NormalizedPayment[] = [];
    const allFees: NormalizedFee[] = [];
    const escrowByOrderSn = new Map<string, { payment: NormalizedPayment; fees: NormalizedFee[] }>();

    for (const orderSn of completedOrderSns) {
      const result = await this.fetchEscrowDetail(token, shopId, orderSn);
      if (!result) continue; // non-OK response or missing escrow — skip, never fabricate

      allPayments.push(result.payment);
      allFees.push(...result.fees);
      escrowByOrderSn.set(orderSn, result);
    }

    await this.persistFinancials(
      escrowByOrderSn,
      connection.tenantId,
    );

    return { payments: allPayments, fees: allFees };
  }

  // ── Private: Shopee API calls ────────────────────────────────────────────

  /**
   * Returns order_sn list for orders that reached COMPLETED status in the window.
   * Escrow is only released on COMPLETED orders — fetching escrow for other
   * statuses would return empty data, so we filter early.
   */
  private async fetchCompletedOrderSns(
    token: string,
    shopId: number,
    since?: Date,
  ): Promise<string[]> {
    const orderSnList: string[] = [];
    let cursor = '';
    let hasMore = true;

    const partnerId = this.authService.getPartnerId();
    const timeFrom = since
      ? Math.floor(since.getTime() / 1000)
      : Math.floor((Date.now() - 30 * 24 * 60 * 60 * 1000) / 1000); // default: 30 days back
    const timeTo = Math.floor(Date.now() / 1000);

    while (hasMore) {
      const path = '/api/v2/order/get_order_list';
      const timestamp = Math.floor(Date.now() / 1000);
      const sign = this.authService.generateSignature(path, timestamp);

      const params = new URLSearchParams({
        partner_id: String(partnerId),
        timestamp: String(timestamp),
        sign,
        access_token: token,
        shop_id: String(shopId),
        time_range_field: 'create_time',
        time_from: String(timeFrom),
        time_to: String(timeTo),
        page_size: '50',
        order_status: 'COMPLETED',
        response_optional_fields: 'order_status',
      });

      if (cursor) {
        params.set('cursor', cursor);
      }

      const url = `${SHOPEE_ORDER_LIST_BASE}/get_order_list?${params.toString()}`;
      const response = await fetch(url, {
        headers: { 'Content-Type': 'application/json' },
      });

      if (!response.ok) {
        const body = await response.text().catch(() => '');
        this.logger.error({
          message: 'Shopee completed orders list failed',
          module: 'ShopeeFinancialsService',
          marketplace: 'SHOPEE',
          endpoint: url,
          httpStatus: response.status,
          responseBody: body.slice(0, 1024),
        });
        throw new Error(`Shopee financials order list API error: HTTP ${response.status}`);
      }

      const data: any = await response.json();

      if (data.error && data.error !== '') {
        this.logger.error({
          message: 'Shopee completed orders list API error',
          module: 'ShopeeFinancialsService',
          marketplace: 'SHOPEE',
          shopeeError: data.error,
          shopeeMessage: data.message,
        });
        throw new Error(`Shopee financials order list error: ${data.error} — ${data.message}`);
      }

      const page: any[] = data.response?.order_list ?? [];
      orderSnList.push(...page.map((o: any) => o.order_sn));

      cursor = data.response?.next_cursor ?? '';
      hasMore = data.response?.more === true && cursor !== '';
    }

    return orderSnList;
  }

  /**
   * Fetch escrow detail for a single order.
   * Returns null when the endpoint returns a non-OK response or when escrow
   * data is not yet available — callers must not fabricate data in that case
   * (ADR-005 rule 5: never fabricate, return empty arrays for unavailable collections).
   */
  private async fetchEscrowDetail(
    token: string,
    shopId: number,
    orderSn: string,
  ): Promise<{ payment: NormalizedPayment; fees: NormalizedFee[] } | null> {
    const partnerId = this.authService.getPartnerId();
    const path = '/api/v2/payment/get_escrow_detail';
    const timestamp = Math.floor(Date.now() / 1000);
    const sign = this.authService.generateSignature(path, timestamp);

    const params = new URLSearchParams({
      partner_id: String(partnerId),
      timestamp: String(timestamp),
      sign,
      access_token: token,
      shop_id: String(shopId),
      order_sn: orderSn,
    });

    const url = `${SHOPEE_PAYMENT_BASE}/get_escrow_detail?${params.toString()}`;
    const response = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
    });

    if (!response.ok) {
      this.logger.warn({
        message: 'Shopee get_escrow_detail returned non-OK — escrow skipped for order',
        module: 'ShopeeFinancialsService',
        marketplace: 'SHOPEE',
        endpoint: url,
        httpStatus: response.status,
        orderSn,
      });
      return null;
    }

    const data: any = await response.json();

    if (data.error && data.error !== '') {
      this.logger.warn({
        message: 'Shopee get_escrow_detail returned API error — escrow skipped',
        module: 'ShopeeFinancialsService',
        marketplace: 'SHOPEE',
        shopeeError: data.error,
        shopeeMessage: data.message,
        orderSn,
      });
      return null;
    }

    const escrow = data.response?.order_income;
    if (!escrow) {
      // Escrow not released yet or not available — return null, never fabricate.
      return null;
    }

    const payment = this.normalizePayment(orderSn, escrow);
    const fees = this.normalizeFees(escrow);

    return { payment, fees };
  }

  // ── Private: normalization ───────────────────────────────────────────────

  private normalizePayment(orderSn: string, escrow: any): NormalizedPayment {
    // escrow_amount is the net amount settled to seller in smallest currency unit.
    // buyer_total_amount is gross amount paid by buyer.
    const amountCents = Math.round(escrow.escrow_amount ?? 0);

    return {
      paymentId: orderSn, // Shopee escrow is keyed to the order_sn
      externalId: orderSn,
      orderId: orderSn, // resolved to internal DB id during persistence
      amountCents,
      status: mapEscrowPaymentStatus(escrow.order_status ?? 'COMPLETED'),
      // Shopee does not provide an explicit payment_at in escrow_detail;
      // we cannot fabricate a timestamp — return null per ADR-005.
      paidAt: null,
    };
  }

  /**
   * Extract normalized fees from Shopee escrow breakdown.
   *
   * Shopee escrow exposes various fee fields directly on the order_income object
   * rather than as an array. We extract the known fee fields individually.
   * Fields not present in the API response are omitted — never fabricated.
   */
  private normalizeFees(escrow: any): NormalizedFee[] {
    const fees: NormalizedFee[] = [];

    // Commission / service fee
    if (escrow.commission_fee != null && escrow.commission_fee !== 0) {
      fees.push({
        type: FeeType.COMMISSION,
        amountCents: Math.round(Math.abs(escrow.commission_fee)),
        description: 'Shopee commission fee',
      });
    }

    // Service fee (charged separately from commission in some regions)
    if (escrow.service_fee != null && escrow.service_fee !== 0) {
      fees.push({
        type: FeeType.COMMISSION,
        amountCents: Math.round(Math.abs(escrow.service_fee)),
        description: 'Shopee service fee',
      });
    }

    // Shipping fee (amount borne by seller)
    if (escrow.actual_shipping_fee != null && escrow.actual_shipping_fee !== 0) {
      fees.push({
        type: FeeType.SHIPPING,
        amountCents: Math.round(Math.abs(escrow.actual_shipping_fee)),
        description: 'Shopee actual shipping fee',
      });
    }

    // Shipping fee discount (Shopee subsidizes shipping in some campaigns)
    if (escrow.shopee_shipping_rebate != null && escrow.shopee_shipping_rebate !== 0) {
      fees.push({
        type: FeeType.SHIPPING,
        amountCents: Math.round(Math.abs(escrow.shopee_shipping_rebate)),
        description: 'Shopee shipping rebate',
      });
    }

    // Transaction fee
    if (escrow.transaction_fee != null && escrow.transaction_fee !== 0) {
      fees.push({
        type: FeeType.OTHER,
        amountCents: Math.round(Math.abs(escrow.transaction_fee)),
        description: 'Shopee transaction fee',
      });
    }

    return fees;
  }

  // ── Private: persistence ─────────────────────────────────────────────────

  /**
   * Persists payments and fees within individual transactions, following the
   * exact same pattern as MercadoLivreFinancialsService.
   *
   * Fees are replaced per order on each sync to stay current with Shopee escrow.
   * Payments with no linked order in DB are skipped — never fabricate relations.
   */
  private async persistFinancials(
    escrowByOrderSn: Map<string, { payment: NormalizedPayment; fees: NormalizedFee[] }>,
    tenantId: string,
  ): Promise<void> {
    const externalOrderIds = Array.from(escrowByOrderSn.keys());
    const orderIdMap = await this.resolveOrderIds(tenantId, externalOrderIds);

    for (const [orderSn, { payment, fees }] of escrowByOrderSn.entries()) {
      const internalOrderId = orderIdMap.get(orderSn);

      if (!internalOrderId) {
        // Order has not been synced yet — skip rather than violating FK constraint
        // or fabricating a relation (ADR-005).
        this.logger.warn({
          message: 'Skipping escrow persistence — linked order not found in DB',
          module: 'ShopeeFinancialsService',
          marketplace: 'SHOPEE',
          externalOrderSn: orderSn,
        });
        continue;
      }

      // ── Persist payment ──────────────────────────────────────────────────
      await (this.prisma as any).$transaction(async (tx: any) => {
        const existing = await tx.payment.findFirst({
          where: {
            tenantId,
            marketplace: MarketplaceType.SHOPEE,
            externalId: payment.externalId,
          },
        });

        if (existing) {
          await tx.payment.update({
            where: { id: existing.id },
            data: {
              amountCents: payment.amountCents,
              status: payment.status as PaymentStatus,
              paidAt: payment.paidAt,
              updatedAt: new Date(),
            },
          });
        } else {
          await tx.payment.create({
            data: {
              tenantId,
              orderId: internalOrderId,
              externalId: payment.externalId,
              marketplace: MarketplaceType.SHOPEE,
              amountCents: payment.amountCents,
              status: payment.status as PaymentStatus,
              paidAt: payment.paidAt,
            },
          });
        }
      });

      // ── Persist fees ─────────────────────────────────────────────────────
      if (fees.length > 0) {
        await (this.prisma as any).$transaction(async (tx: any) => {
          await tx.fee.deleteMany({ where: { orderId: internalOrderId } });
          await tx.fee.createMany({
            data: fees.map((fee) => ({
              tenantId,
              orderId: internalOrderId,
              type: fee.type as FeeType,
              amountCents: fee.amountCents,
              description: fee.description,
            })),
          });
        });
      }
    }
  }

  /**
   * Resolves external Shopee order_sn values to internal DB order IDs for a
   * given tenant. Missing entries must be handled by callers.
   */
  private async resolveOrderIds(
    tenantId: string,
    externalOrderIds: string[],
  ): Promise<Map<string, string>> {
    if (externalOrderIds.length === 0) return new Map();

    const orders = await (this.prisma as any).order.findMany({
      where: {
        tenantId,
        marketplace: MarketplaceType.SHOPEE,
        externalId: { in: externalOrderIds },
        deletedAt: null,
      },
      select: { id: true, externalId: true },
    });

    return new Map<string, string>(
      orders.map((o: { id: string; externalId: string }) => [o.externalId, o.id]),
    );
  }
}
