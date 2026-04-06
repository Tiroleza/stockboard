import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export type ReconciliationStatus =
  | 'MATCHED'
  | 'UNMATCHED_SALE'
  | 'UNMATCHED_PAYMENT'
  | 'AMOUNT_MISMATCH';

export type Marketplace = 'MERCADO_LIVRE' | 'SHOPEE';

export interface ReconciliationItem {
  orderId: string | null;
  paymentId: string | null;
  status: ReconciliationStatus;
  orderAmountCents: number | null;
  paymentAmountCents: number | null;
  diffCents: number | null;
}

export interface ReconciliationSummary {
  totalOrders: number;
  matched: number;
  unmatchedSale: number;
  unmatchedPayment: number;
  amountMismatch: number;
  totalDivergentAmountCents: number;
}

export interface ReconciliationResponse {
  data: ReconciliationItem[];
  meta: {
    summary: ReconciliationSummary;
    requestId: string;
    timestamp: string;
  };
}

interface UseReconciliationParams {
  marketplace?: string;
  status?: string;
}

async function fetchReconciliation(
  params: UseReconciliationParams,
): Promise<ReconciliationResponse> {
  const searchParams: Record<string, string> = {};
  if (params.marketplace) searchParams.marketplace = params.marketplace;
  if (params.status) searchParams.status = params.status;

  const { data } = await api.get<ReconciliationResponse>('/reconciliation', {
    params: searchParams,
  });

  // Defensive: ensure data.data is always an array
  return {
    data: Array.isArray(data.data) ? data.data : [],
    meta: data.meta ?? { summary: { totalOrders: 0, matched: 0, unmatchedSale: 0, unmatchedPayment: 0, amountMismatch: 0, totalDivergentAmountCents: 0 }, requestId: '', timestamp: '' },
  };
}

export function useReconciliation(params: UseReconciliationParams = {}) {
  return useQuery({
    queryKey: ['reconciliation', { marketplace: params.marketplace, status: params.status }],
    queryFn: () => fetchReconciliation(params),
  });
}
