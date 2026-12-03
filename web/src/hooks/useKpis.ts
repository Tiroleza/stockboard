import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface MarketplaceKpi {
  marketplace: 'MERCADO_LIVRE' | 'SHOPEE';
  totalRevenueCents: number;
  orderVolume: number;
  averageTicketCents: number;
  averageMarginPercent: number | null;
  matchRate: number;
  totalCommissionCents: number;
  totalShippingCents: number;
  totalOtherFeesCents: number;
  totalProductCostCents: number | null;
  netProfitCents: number | null;
}

export interface KpisData {
  financialAvailable?: boolean;
  totalRevenueCents: number;
  averageTicketCents: number;
  orderVolume: number;
  averageMarginPercent: number | null;
  matchRate: number;
  byMarketplace: MarketplaceKpi[];
  computedAt: string;
}

interface KpisResponse {
  data: KpisData;
  meta: { requestId: string; timestamp: string };
}

async function fetchKpis(period: string): Promise<KpisData> {
  const response = await api.get<KpisResponse>(`/kpis?period=${period}`);
  return response.data.data;
}

export function useKpis(period: string = '30') {
  const { data, isLoading, isError, refetch } = useQuery<KpisData>({
    queryKey: ['kpis', period],
    queryFn: () => fetchKpis(period),
  });

  return { data, isLoading, isError, refetch };
}
