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
}

async function fetchOrders(params: UseOrdersParams): Promise<OrdersResponse> {
  const query: Record<string, string> = {};
  if (params.marketplace) query.marketplace = params.marketplace;
  if (params.status) query.status = params.status;
  if (params.cursor) query.cursor = params.cursor;
  if (params.limit) query.limit = String(params.limit);

  const { data } = await api.get<OrdersResponse>('/orders', { params: query });
  return data;
}

export function useOrders(params: UseOrdersParams = {}) {
  return useQuery({
    queryKey: ['orders', { marketplace: params.marketplace, status: params.status, cursor: params.cursor }],
    queryFn: () => fetchOrders(params),
    staleTime: 30_000,
  });
}
