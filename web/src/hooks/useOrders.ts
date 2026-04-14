import { useQuery } from '@tanstack/react-query';
// TODO(phase-3): remove mock short-circuit and call real API
import { mockOrdersResponse } from '@/lib/mocks/orders';

export type Marketplace = 'MERCADO_LIVRE' | 'SHOPEE';
export type OrderStatus =
  | 'PENDING'
  | 'PAID'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'RETURNED';

export interface OrderItem {
  id: string;
  title: string;
  quantity: number;
  unitPriceCents: number;
}

export interface Order {
  id: string;
  externalId: string;
  marketplace: Marketplace;
  status: OrderStatus;
  totalAmountCents: number;
  shippingCostCents: number;
  createdAt: string;
  updatedAt: string;
  items?: OrderItem[];
  netMarginCents: number | null;
  netMarginPercent: number | null; // integer 2dp (2350 = 23.50%)
  reconciliationStatus: 'MATCHED' | 'UNMATCHED_SALE' | 'AMOUNT_MISMATCH' | null;
  statusHistory?: { status: OrderStatus; at: string }[];
  financialBreakdown?: {
    grossRevenueCents: number;
    marketplaceFeeCents: number;
    shippingCents: number;
    otherFeesCents: number;
    productCostCents: number | null;
  };
}

export interface OrdersMeta {
  nextCursor: string | null;
  total: number;
  requestId: string;
}

export interface OrdersResponse {
  data: Order[];
  meta: OrdersMeta;
}

export interface UseOrdersParams {
  marketplace?: string;
  status?: string;
  cursor?: string;
  limit?: number;
  dateFrom?: string;       // YYYY-MM-DD
  dateTo?: string;         // YYYY-MM-DD
  search?: string;
  minAmountCents?: number;
  maxAmountCents?: number;
  reconciliation?: 'MATCHED' | 'UNMATCHED_SALE' | 'AMOUNT_MISMATCH';
  attentionPreset?: 'divergences' | 'negativeMargin' | 'stalePending' | 'cancelledLast7d' | 'returnedThisMonth';
}

export interface OrdersKpis {
  orderCount: number;
  grossRevenueCents: number;
  averageTicketCents: number;
  totalShippingCostCents: number;
  netProfitCents: number | null;
  averageMarginPercent: number | null;
  cancellationRate: number;
  reconciliation: {
    matched: number;
    unmatchedSale: number;
    amountMismatch: number;
    divergentAmountCents: number;
  };
  attention: {
    negativeMargin: number;
    stalePending: number;
    cancelledLast7d: number;
    returnedThisMonth: number;
    divergences: number;
  };
}

export interface OrdersKpisResponse {
  data: OrdersKpis;
  meta: { requestId: string; computedAt: string };
}

async function fetchOrders(params: UseOrdersParams): Promise<OrdersResponse> {
  // TODO(phase-3): replace with real API call
  await new Promise((r) => setTimeout(r, 400)); // simulate latency
  return mockOrdersResponse(params);
}

export function useOrders(params: UseOrdersParams = {}) {
  return useQuery({
    queryKey: ['orders', params],
    queryFn: () => fetchOrders(params),
    staleTime: 30_000,
  });
}

// TODO(phase-3): remove mock short-circuit and call real API
export function useOrdersKpis(params: UseOrdersParams = {}) {
  return useQuery({
    queryKey: ['orders-kpis', params],
    queryFn: async () => {
      // TODO(phase-3): replace with real API call to GET /api/v1/orders/kpis
      await new Promise((r) => setTimeout(r, 300));
      const { mockOrdersKpis } = await import('@/lib/mocks/orders');
      return mockOrdersKpis(params);
    },
    staleTime: 30_000,
  });
}
