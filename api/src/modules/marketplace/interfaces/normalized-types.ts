import { MarketplaceType } from '@prisma/client';

/**
 * A single line item within a normalized order.
 * All monetary values are in centavos (integer).
 */
export interface NormalizedOrderItem {
  externalId: string;
  title: string;
  quantity: number;
  unitPriceCents: number;
  feeCents: number;
}

/**
 * A normalized order record returned by any MarketplaceAdapter.
 * All monetary values are in centavos (integer).
 * Fields not provided by the marketplace API must be null — never the string "NOT_AVAILABLE".
 */
export interface NormalizedOrder {
  orderId: string;
  externalId: string;
  marketplace: MarketplaceType;
  tenantId: string;
  status: string;
  items: NormalizedOrderItem[];
  totalAmountCents: number;
  shippingCostCents: number;
  createdAt: Date;
}

/**
 * A normalized payment record associated with an order.
 * All monetary values are in centavos (integer).
 */
export interface NormalizedPayment {
  paymentId: string;
  externalId: string;
  orderId: string;
  amountCents: number;
  status: string;
  paidAt: Date | null;
}

/**
 * A normalized marketplace fee entry.
 * All monetary values are in centavos (integer).
 */
export interface NormalizedFee {
  type: 'COMMISSION' | 'SHIPPING' | 'OTHER';
  amountCents: number;
  description: string;
}

/**
 * Aggregated financials for a sync window, as returned by fetchFinancials().
 */
export interface NormalizedFinancials {
  payments: NormalizedPayment[];
  fees: NormalizedFee[];
}

/**
 * Represents the outcome of a single sync cycle for one marketplace connection.
 * Used by ADR-011 observability requirements (last sync tracking, error reporting).
 */
export interface SyncState {
  marketplaceId: string;
  lastSyncAt: Date | null;
  recordsSynced: number;
  errors: string[];
}
