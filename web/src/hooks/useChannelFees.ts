import { useSearchParams } from 'react-router-dom';
import { useKpis } from './useKpis';
import { useConnections } from './useConnections';
import type { MarketplaceType } from '@/hooks/useConnections';

// Types

export type FeeType =
  | 'commission'
  | 'subsidizedShipping'
  | 'fixedFee'
  | 'advancePayment'
  | 'adjustment';

export type FeeSource = 'api' | 'manual' | 'unavailable';
export type FeeUnit = 'percent' | 'cents';

export interface ChannelFee {
  type: FeeType;
  /** Integer 2dp for percent (1250 = 12.50%), cents for 'cents' unit, null when unavailable */
  value: number | null;
  unit: FeeUnit;
  source: FeeSource;
}

export interface ChannelFeesData {
  marketplace: MarketplaceType;
  isConnected: boolean;
  lastSyncAt: string | null;
  fees: ChannelFee[];
}

// Derived from the same stored orders as the dashboard.
export function useChannelFees() {
  const [params] = useSearchParams();
  const kpis = useKpis(params.get('period') ?? '30');
  const connections = useConnections();
  const data: ChannelFeesData[] | undefined = kpis.data?.byMarketplace.map(mp => ({
    marketplace: mp.marketplace,
    isConnected: Boolean(connections.data?.some(c => c.marketplace === mp.marketplace)),
    lastSyncAt: connections.data?.find(c => c.marketplace === mp.marketplace)?.lastSyncAt ?? null,
    fees: [
      { type: 'commission', value: mp.totalRevenueCents ? Math.round(mp.totalCommissionCents / mp.totalRevenueCents * 10000) : null, unit: 'percent', source: 'api' },
      { type: 'subsidizedShipping', value: mp.orderVolume ? Math.round(mp.totalShippingCents / mp.orderVolume) : null, unit: 'cents', source: 'api' },
      { type: 'fixedFee', value: mp.orderVolume ? Math.round(mp.totalOtherFeesCents / mp.orderVolume) : null, unit: 'cents', source: 'api' },
      { type: 'advancePayment', value: null, unit: 'percent', source: 'unavailable' },
      { type: 'adjustment', value: null, unit: 'cents', source: 'unavailable' },
    ],
  }));
  return { data, isLoading: kpis.isLoading || connections.isLoading };
}
