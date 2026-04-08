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
  totalProductCostCents: number;
  netProfitCents: number;
}

export interface KpisData {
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

async function fetchKpis(): Promise<KpisData> {
  const response = await api.get<KpisResponse>('/kpis');
  return response.data.data;
}

export function useKpis() {
  const { data, isLoading, isError, refetch } = useQuery<KpisData>({
    queryKey: ['kpis'],
    queryFn: fetchKpis,
  });

  return { data, isLoading, isError, refetch };
}
