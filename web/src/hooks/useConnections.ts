import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export type MarketplaceType = 'MERCADO_LIVRE' | 'SHOPEE';

export interface MarketplaceConnection {
  id: string;
  isDemo: boolean;
  accountName: string | null;
  externalAccountId: string | null;
  syncStatus: string;
  requiresReconnect: boolean;
  lastAttemptAt: string | null;
  lastSyncError: string | null;
  recordsSynced: number;
  marketplace: MarketplaceType;
  lastSyncAt: string | null;
  createdAt: string;
}

interface ConnectionsResponse {
  data: MarketplaceConnection[];
  meta: { requestId: string };
}

async function fetchConnections(): Promise<MarketplaceConnection[]> {
  const response = await api.get<ConnectionsResponse>('/marketplace/connections');
  return response.data.data;
}

export function useConnections() {
  const { data, isLoading, isError, refetch } = useQuery<MarketplaceConnection[]>({
    queryKey: ['marketplace-connections'],
    queryFn: fetchConnections,
  });

  return { data, isLoading, isError, refetch };
}
