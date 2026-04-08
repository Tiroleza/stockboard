import { MarketplaceType } from '@prisma/client';

// ─── Reconciliation ────────────────────────────────────────────────────────────

export enum ReconciliationStatus {
  MATCHED = 'MATCHED',
  UNMATCHED_SALE = 'UNMATCHED_SALE',
  UNMATCHED_PAYMENT = 'UNMATCHED_PAYMENT',
  AMOUNT_MISMATCH = 'AMOUNT_MISMATCH',
}

export interface ReconciliationResult {
  /** Internal order ID — always present for MATCHED, UNMATCHED_SALE, AMOUNT_MISMATCH */
  orderId: string | null;
  /** Internal payment ID — present when a payment record exists */
  paymentId: string | null;
  status: ReconciliationStatus;
  /** Order total in centavos — null for UNMATCHED_PAYMENT */
  orderAmountCents: number | null;
  /** Payment amount in centavos — null for UNMATCHED_SALE */
  paymentAmountCents: number | null;
  /** Absolute difference in centavos — non-null only for AMOUNT_MISMATCH */
  diffCents: number | null;
}

export interface ReconciliationSummary {
  totalOrders: number;
  matched: number;
  unmatchedSale: number;
  unmatchedPayment: number;
  amountMismatch: number;
  /** Sum of absolute diffCents for all AMOUNT_MISMATCH records — centavos */
  totalDivergentAmountCents: number;
}

// ─── Margin ────────────────────────────────────────────────────────────────────

export interface MarginResult {
  orderId: string;
  /** Order total including all items — centavos */
  revenueCents: number;
  /** Sum of all Fee records for this order — centavos */
  totalFeesCents: number;
  /** Shipping cost from Order record — centavos */
  shippingCostCents: number;
  /**
   * Merchant-provided product cost — centavos.
   * null means the merchant has not entered cost data yet (never estimated).
   */
  productCostCents: number | null;
  /**
   * Net margin = revenue - fees - shipping - productCost
   * null when productCostCents is null (incomplete data).
   */
  netMarginCents: number | null;
  /**
   * Net margin as percentage of revenue — two decimal places integer representation
   * e.g. 2350 = 23.50 %.  null when netMarginCents is null.
   */
  netMarginPercent: number | null;
  /** Source IDs for auditability */
  sourceIds: {
    orderId: string;
    paymentIds: string[];
    feeIds: string[];
  };
}

// ─── KPI ───────────────────────────────────────────────────────────────────────

export interface MarketplaceKpi {
  marketplace: MarketplaceType;
  totalRevenueCents: number;
  orderVolume: number;
  averageTicketCents: number;
  averageMarginPercent: number | null;
  matchRate: number;
  totalCommissionCents: number;
  totalShippingCents: number;
  totalOtherFeesCents: number;
  totalProductCostCents: number;
  netProfitCents: number;
}

export interface KpiResponse {
  /** Sum of non-cancelled/non-returned order amounts — centavos */
  totalRevenueCents: number;
  /** Average ticket value — centavos */
  averageTicketCents: number;
  /** Count of active (non-cancelled/non-returned) orders */
  orderVolume: number;
  /**
   * Average net margin percent across orders where product cost is available.
   * Null when no cost data exists yet for any order.
   * Represented as integer: 2350 = 23.50 %
   */
  averageMarginPercent: number | null;
  /** Percentage of orders with MATCHED reconciliation status (0–100) */
  matchRate: number;
  totalCommissionCents: number;
  totalShippingCents: number;
  totalOtherFeesCents: number;
  totalProductCostCents: number;
  netProfitCents: number;
  /** Per-marketplace breakdown */
  byMarketplace: MarketplaceKpi[];
  /** ISO-8601 UTC timestamp of cache computation */
  computedAt: string;
}

// ─── Timeline ──────────────────────────────────────────────────────────────────

export interface TimelinePoint {
  /** ISO date string — e.g. "2026-04-01" */
  date: string;
  /** Revenue in centavos per marketplace */
  byMarketplace: Array<{
    marketplace: string;
    revenueCents: number;
  }>;
}

export interface TimelineResponse {
  period: string;
  points: TimelinePoint[];
  computedAt: string;
}
