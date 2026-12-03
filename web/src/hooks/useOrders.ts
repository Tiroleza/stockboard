import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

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
  divergentAmountCents?: number;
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
  demonstration?: boolean;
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

function buildOrdersParams(params: UseOrdersParams): Record<string, string | number> {
  const query: Record<string, string | number> = {};
  if (params.marketplace) query.marketplace = params.marketplace;
  if (params.status) query.status = params.status;
  if (params.cursor) query.cursor = params.cursor;
  if (params.limit) query.limit = params.limit;
  if (params.dateFrom) query.dateFrom = params.dateFrom;
  if (params.dateTo) query.dateTo = params.dateTo;
  if (params.search) query.search = params.search;
  if (params.minAmountCents !== undefined) query.minAmountCents = params.minAmountCents;
  if (params.maxAmountCents !== undefined) query.maxAmountCents = params.maxAmountCents;
  if (params.reconciliation) query.reconciliation = params.reconciliation;
  if (params.attentionPreset) query.attentionPreset = params.attentionPreset;
  return query;
}

function normalizeOrder(order: Order): Order {
  return {
    ...order,
    items: order.items ?? [],
    netMarginCents: order.netMarginCents ?? null,
    netMarginPercent: order.netMarginPercent ?? null,
    reconciliationStatus: order.reconciliationStatus ?? null,
  };
}

async function fetchOrders(params: UseOrdersParams): Promise<OrdersResponse> {
  if (params.demonstration) {
    const { mockOrdersResponse } = await import('@/lib/mocks/orders');
    return mockOrdersResponse(params);
  }
  const { data } = await api.get<OrdersResponse>('/orders', {
    params: buildOrdersParams(params),
  });

  return {
    ...data,
    data: data.data.map(normalizeOrder),
  };
}

export function useOrders(params: UseOrdersParams = {}) {
  return useQuery({
    queryKey: ['orders', params],
    queryFn: () => fetchOrders(params),
    staleTime: 30_000,
  });
}

export async function fetchOrdersForKpis(params: UseOrdersParams, requireComplete = false): Promise<Order[]> {
  const orders: Order[] = [];
  let cursor: string | undefined;
  let page = 0;

  do {
    const response = await fetchOrders({ ...params, cursor, limit: 100 });
    orders.push(...response.data);
    cursor = response.meta.nextCursor ?? undefined;
    page += 1;
  } while (cursor && page < 20);

  if (cursor && requireComplete) throw new Error('Refine os filtros para obter um resumo completo.');

  return orders;
}

function computeOrdersKpis(orders: Order[]): OrdersKpis {
  const orderCount = orders.length;
  const activeOrders = orders.filter(o => ['PAID', 'SHIPPED', 'DELIVERED'].includes(o.status));
  const grossRevenueCents = activeOrders.reduce((sum, order) => sum + order.totalAmountCents, 0);
  const totalShippingCostCents = orders.reduce(
    (sum, order) => sum + order.shippingCostCents,
    0,
  );
  const marginOrders = orders.filter((order) => order.netMarginCents !== null);
  const netProfitCents = marginOrders.length
    ? marginOrders.reduce((sum, order) => sum + (order.netMarginCents ?? 0), 0)
    : null;
  const averageMarginPercent =
    marginOrders.length && grossRevenueCents > 0 && netProfitCents !== null
      ? Math.round((netProfitCents / grossRevenueCents) * 10000)
      : null;
  const cancelled = orders.filter((order) => order.status === 'CANCELLED').length;
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  return {
    orderCount,
    grossRevenueCents,
    averageTicketCents: activeOrders.length ? Math.round(grossRevenueCents / activeOrders.length) : 0,
    totalShippingCostCents,
    netProfitCents,
    averageMarginPercent,
    cancellationRate: orderCount ? Math.round((cancelled / orderCount) * 10000) : 0,
    reconciliation: {
      matched: orders.filter((order) => order.reconciliationStatus === 'MATCHED').length,
      unmatchedSale: orders.filter((order) => order.reconciliationStatus === 'UNMATCHED_SALE').length,
      amountMismatch: orders.filter((order) => order.reconciliationStatus === 'AMOUNT_MISMATCH').length,
      divergentAmountCents: orders.reduce((sum, o) => sum + (o.divergentAmountCents ?? 0), 0),
    },
    attention: {
      negativeMargin: orders.filter((order) => (order.netMarginCents ?? 0) < 0).length,
      stalePending: orders.filter(
        (order) => order.status === 'PENDING' && new Date(order.createdAt) <= sevenDaysAgo,
      ).length,
      cancelledLast7d: orders.filter(
        (order) => order.status === 'CANCELLED' && new Date(order.createdAt) >= sevenDaysAgo,
      ).length,
      returnedThisMonth: orders.filter(
        (order) => order.status === 'RETURNED' && new Date(order.createdAt) >= monthStart,
      ).length,
      divergences: orders.filter(
        (order) => order.reconciliationStatus && order.reconciliationStatus !== 'MATCHED',
      ).length,
    },
  };
}

export function useOrdersKpis(params: UseOrdersParams = {}) {
  return useQuery({
    queryKey: ['orders-kpis', params],
    queryFn: async () => {
      const orders = await fetchOrdersForKpis(params, true);
      return {
        data: computeOrdersKpis(orders),
        meta: {
          requestId: crypto.randomUUID(),
          computedAt: new Date().toISOString(),
        },
      };
    },
    staleTime: 30_000,
  });
}

export function useOrderStatusSummary(params: UseOrdersParams) {
  const summaryParams = { ...params, status: undefined, cursor: undefined };
  return useQuery({
    queryKey: ['orders-status-summary', summaryParams],
    queryFn: async () => {
      const orders = await fetchOrdersForKpis(summaryParams, true);
      const statuses: OrderStatus[] = ['PENDING', 'PAID', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED'];
      return statuses.map((status) => {
        const matching = orders.filter((order) => order.status === status);
        return { status, count: matching.length, amountCents: matching.reduce((sum, order) => sum + order.totalAmountCents, 0) };
      });
    },
    staleTime: 30_000,
  });
}
