import { Injectable, Logger } from '@nestjs/common';
import { FeeType, MarketplaceConnection, MarketplaceType, PaymentStatus } from '@prisma/client';

import { PrismaService } from '../../../prisma/prisma.service';
import {
  NormalizedFee,
  NormalizedFinancials,
  NormalizedPayment,
} from '../../interfaces/normalized-types';
import { MercadoLivreAuthService } from './mercadolivre.auth.service';

const ML_API_BASE = 'https://api.mercadolibre.com';
const MP_API_BASE = 'https://api.mercadopago.com';
const PAGE_LIMIT = 50;

/**
 * Maps a Mercado Pago payment status string to the internal PaymentStatus enum.
 * Unknown statuses fall back to PENDING so that a newly introduced MP status
 * does not break an entire sync cycle (ADR-005: never fabricate data).
 */
function mapPaymentStatus(mpStatus: string): PaymentStatus {
  const map: Record<string, PaymentStatus> = {
    approved: PaymentStatus.APPROVED,
    pending: PaymentStatus.PENDING,
    in_process: PaymentStatus.PENDING,
    rejected: PaymentStatus.REJECTED,
    refunded: PaymentStatus.REFUNDED,
  };
  return map[mpStatus] ?? PaymentStatus.PENDING;
}

/**
 * Maps a Mercado Livre billing_info fee type string to the internal FeeType enum.
 * All unrecognised types map to OTHER rather than being silently dropped.
 */
function mapFeeType(mlFeeType: string): FeeType {
  const normalized = mlFeeType.toLowerCase();
  if (
    normalized === 'mp_fee' ||
    normalized === 'mercadopago_fee' ||
    normalized === 'sale_fee'
  ) {
    return FeeType.COMMISSION;
  }
  if (normalized === 'shipping' || normalized === 'shipment') {
    return FeeType.SHIPPING;
  }
  return FeeType.OTHER;
}

@Injectable()
export class MercadoLivreFinancialsService {
  private readonly logger = new Logger(MercadoLivreFinancialsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: MercadoLivreAuthService,
  ) {}

  // ── Public ──────────────────────────────────────────────────────────────────

  async fetchFinancials(
    connection: MarketplaceConnection,
    since?: Date,
  ): Promise<NormalizedFinancials> {
    const token = await this.authService.getValidToken(connection);

    const rawPayments = await this.fetchAllPaymentPages(token, since);

    const normalizedPayments: NormalizedPayment[] = rawPayments.map((p: any) =>
      this.normalizePayment(p),
    );

    // Fetch billing_info for each unique order that appears in the payment list.
    // Fees are indexed by external order id so they can be correctly associated
    // with internal DB order ids during persistence.
    // Payments without an order id are still persisted; their fees are simply
    // absent — we never fabricate data (ADR-005 rule 5).
    const feesByExternalOrderId = await this.fetchFeesByOrder(
      token,
      rawPayments,
    );

    // Flatten fees for the normalised return value.
    const normalizedFees: NormalizedFee[] = Array.from(
      feesByExternalOrderId.values(),
    ).flat();

    await this.persistFinancials(
      normalizedPayments,
      feesByExternalOrderId,
      rawPayments,
      connection.tenantId,
    );

    return { payments: normalizedPayments, fees: normalizedFees };
  }

  // ── Private: normalization ───────────────────────────────────────────────

  private normalizePayment(mpPayment: any): NormalizedPayment {
    const paidAt =
      mpPayment.date_approved ? new Date(mpPayment.date_approved) : null;

    return {
      paymentId: String(mpPayment.id),
      externalId: String(mpPayment.id),
      // orderId is the ML order id linked to this MP payment. We store the
      // external id here; the internal DB id is resolved during persistence.
      // Callers must not treat this field as a DB primary key before persist().
      orderId: mpPayment.order?.id != null ? String(mpPayment.order.id) : '',
      amountCents: Math.round((mpPayment.transaction_amount ?? 0) * 100),
      status: mapPaymentStatus(mpPayment.status ?? ''),
      paidAt,
    };
  }

  private normalizeFee(mlFee: any): NormalizedFee {
    return {
      type: mapFeeType(mlFee.type ?? ''),
      // ML reports fees as negative values; we store absolute amounts.
      amountCents: Math.round(Math.abs(mlFee.amount ?? 0) * 100),
      description: mlFee.description ?? mlFee.type ?? '',
    };
  }

  // ── Private: fee fetching ────────────────────────────────────────────────

  /**
   * Fetches billing_info for each unique order id found in the raw payment list.
   * Returns a Map<externalOrderId, NormalizedFee[]> so callers can correlate
   * fees to orders without re-scanning the raw payment list.
   */
  private async fetchFeesByOrder(
    token: string,
    rawPayments: any[],
  ): Promise<Map<string, NormalizedFee[]>> {
    const result = new Map<string, NormalizedFee[]>();
    const seenOrderIds = new Set<string>();

    for (const rawPayment of rawPayments) {
      const externalOrderId =
        rawPayment.order?.id != null ? String(rawPayment.order.id) : null;

      if (!externalOrderId || seenOrderIds.has(externalOrderId)) continue;

      seenOrderIds.add(externalOrderId);
      const fees = await this.fetchFeesForOrder(token, externalOrderId);
      result.set(externalOrderId, fees);
    }

    return result;
  }

  /**
   * Fetches billing_info for a single ML order to extract itemised fee entries.
   * Returns an empty array when the endpoint is unavailable or returns a
   * non-OK status — callers must not fabricate fees in that case (ADR-005 rule 5).
   * Non-transient HTTP errors (400/401/403/404) are not retried (ADR-012 rule 2).
   */
  private async fetchFeesForOrder(
    token: string,
    externalOrderId: string,
  ): Promise<NormalizedFee[]> {
    const url = `${ML_API_BASE}/orders/${externalOrderId}/billing_info`;

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      this.logger.warn({
        message: 'ML billing_info fetch returned non-OK — fees skipped for order',
        module: 'MercadoLivreFinancialsService',
        marketplace: 'MERCADO_LIVRE',
        endpoint: url,
        httpStatus: response.status,
        externalOrderId,
      });
      return [];
    }

    const data: any = await response.json();

    // billing_info may expose fees under `sale_fees` or `items` depending on
    // the ML API version. We accept both and merge them.
    const rawFees: any[] = [
      ...(Array.isArray(data.sale_fees) ? data.sale_fees : []),
      ...(Array.isArray(data.items) ? data.items : []),
    ];

    return rawFees.map((f: any) => this.normalizeFee(f));
  }

  // ── Private: persistence ─────────────────────────────────────────────────

  /**
   * Persists payments and fees within individual transactions.
   *
   * The Payment model has no @@unique on (tenantId, marketplace, externalId) in
   * the current schema, so we use a findFirst + create/update pattern instead of
   * upsert, which is idempotent without requiring a schema migration.
   *
   * Fees are replaced per order on each sync (same pattern as OrderItem in the
   * orders service) to keep them in sync with ML billing_info.
   *
   * If a payment's linked order has not yet been synced, that payment and its
   * fees are skipped — we never fabricate missing relations (ADR-005 rule 5).
   */
  private async persistFinancials(
    payments: NormalizedPayment[],
    feesByExternalOrderId: Map<string, NormalizedFee[]>,
    rawPayments: any[],
    tenantId: string,
  ): Promise<void> {
    // Collect all external order ids we need to resolve to internal DB ids.
    const externalOrderIds = Array.from(feesByExternalOrderId.keys());
    for (const raw of rawPayments) {
      if (raw.order?.id != null) {
        const eid = String(raw.order.id);
        if (!externalOrderIds.includes(eid)) externalOrderIds.push(eid);
      }
    }

    const orderIdMap = await this.resolveOrderIds(tenantId, externalOrderIds);

    // ── Persist payments ───────────────────────────────────────────────────
    for (let i = 0; i < payments.length; i++) {
      const payment = payments[i];
      const raw = rawPayments[i];
      const externalOrderId =
        raw.order?.id != null ? String(raw.order.id) : null;
      const internalOrderId = externalOrderId
        ? (orderIdMap.get(externalOrderId) ?? null)
        : null;

      if (!internalOrderId) {
        // Order has not been synced yet — log and skip rather than violating
        // the FK constraint or fabricating a relation (ADR-005).
        this.logger.warn({
          message: 'Skipping payment persistence — linked order not found in DB',
          module: 'MercadoLivreFinancialsService',
          marketplace: 'MERCADO_LIVRE',
          externalPaymentId: payment.externalId,
          externalOrderId,
        });
        continue;
      }

      await (this.prisma as any).$transaction(async (tx: any) => {
        const existing = await tx.payment.findFirst({
          where: {
            tenantId,
            marketplace: MarketplaceType.MERCADO_LIVRE,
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
              marketplace: MarketplaceType.MERCADO_LIVRE,
              amountCents: payment.amountCents,
              status: payment.status as PaymentStatus,
              paidAt: payment.paidAt,
            },
          });
        }
      });
    }

    // ── Persist fees ───────────────────────────────────────────────────────
    for (const [externalOrderId, fees] of feesByExternalOrderId.entries()) {
      const internalOrderId = orderIdMap.get(externalOrderId);

      if (!internalOrderId) {
        // Order not yet in DB — skip fees for this order.
        this.logger.warn({
          message: 'Skipping fee persistence — linked order not found in DB',
          module: 'MercadoLivreFinancialsService',
          marketplace: 'MERCADO_LIVRE',
          externalOrderId,
        });
        continue;
      }

      if (fees.length === 0) continue;

      // Replace fees for this order on every sync to stay current with ML.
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

  /**
   * Resolves external ML order IDs to internal DB order IDs for a given tenant.
   * Only orders already present in the DB are returned — missing entries must be
   * handled by callers (fetch orders first, then financials).
   */
  private async resolveOrderIds(
    tenantId: string,
    externalOrderIds: string[],
  ): Promise<Map<string, string>> {
    if (externalOrderIds.length === 0) return new Map();

    const orders = await (this.prisma as any).order.findMany({
      where: {
        tenantId,
        marketplace: MarketplaceType.MERCADO_LIVRE,
        externalId: { in: externalOrderIds },
        deletedAt: null,
      },
      select: { id: true, externalId: true },
    });

    return new Map<string, string>(
      orders.map((o: { id: string; externalId: string }) => [o.externalId, o.id]),
    );
  }

  // ── Private: pagination ──────────────────────────────────────────────────

  private async fetchAllPaymentPages(
    token: string,
    since?: Date,
  ): Promise<any[]> {
    const results: any[] = [];
    let offset = 0;
    let hasMore = true;

    while (hasMore) {
      const url = this.buildPaymentSearchUrl(offset, since);
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const body = await response.text().catch(() => '');
        // ADR-012: log marketplace name, endpoint, HTTP status, for all errors.
        this.logger.error({
          message: 'Mercado Pago payments fetch failed',
          module: 'MercadoLivreFinancialsService',
          marketplace: 'MERCADO_LIVRE',
          endpoint: url,
          httpStatus: response.status,
          responseBody: body.slice(0, 1024),
        });
        throw new Error(
          `Mercado Pago payments API error: HTTP ${response.status}`,
        );
      }

      const data: any = await response.json();
      const page: any[] = data.results ?? [];
      results.push(...page);

      const paging = data.paging ?? {};
      const total: number = paging.total ?? page.length;
      offset += page.length;
      hasMore = page.length === PAGE_LIMIT && offset < total;
    }

    return results;
  }

  private buildPaymentSearchUrl(offset: number, since?: Date): string {
    const params = new URLSearchParams({
      limit: String(PAGE_LIMIT),
      offset: String(offset),
    });

    if (since) {
      // MP payments search supports date range filtering via `range` +
      // `begin_date` / `end_date` query parameters.
      params.set('range', 'date_created');
      params.set('begin_date', since.toISOString());
      params.set('end_date', new Date().toISOString());
    }

    return `${MP_API_BASE}/v1/payments/search?${params.toString()}`;
  }
}
