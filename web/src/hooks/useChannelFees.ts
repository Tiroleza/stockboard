import { useQuery } from '@tanstack/react-query';
import type { MarketplaceType } from '@/hooks/useConnections';

// ─── Types ────────────────────────────────────────────────────────────────────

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

// ─── Mock data ────────────────────────────────────────────────────────────────

const MOCK_CHANNEL_FEES: ChannelFeesData[] = [
  {
    marketplace: 'MERCADO_LIVRE',
    isConnected: true,
    lastSyncAt: '2026-04-12T08:00:00Z',
    fees: [
      { type: 'commission',         value: 1250, unit: 'percent', source: 'api'         },
      { type: 'subsidizedShipping', value: 1200, unit: 'cents',   source: 'api'         },
      { type: 'fixedFee',           value: null, unit: 'cents',   source: 'unavailable' },
      { type: 'advancePayment',     value:  349, unit: 'percent', source: 'manual'      },
      { type: 'adjustment',         value: null, unit: 'cents',   source: 'unavailable' },
    ],
  },
  {
    marketplace: 'SHOPEE',
    isConnected: true,
    lastSyncAt: '2026-04-12T08:15:00Z',
    fees: [
      { type: 'commission',         value: 1800, unit: 'percent', source: 'api'         },
      { type: 'subsidizedShipping', value: null, unit: 'cents',   source: 'unavailable' },
      { type: 'fixedFee',           value:  200, unit: 'cents',   source: 'manual'      },
      { type: 'advancePayment',     value: null, unit: 'percent', source: 'unavailable' },
      { type: 'adjustment',         value: null, unit: 'cents',   source: 'unavailable' },
    ],
  },
];

// ─── Hook ─────────────────────────────────────────────────────────────────────

async function fetchChannelFees(): Promise<ChannelFeesData[]> {
  // TODO(phase-3): replace with real API call to GET /api/v1/channels/fees
  await new Promise((r) => setTimeout(r, 350));
  return MOCK_CHANNEL_FEES;
}

export function useChannelFees() {
  return useQuery<ChannelFeesData[]>({
    queryKey: ['channel-fees'],
    queryFn: fetchChannelFees,
    staleTime: 60_000,
  });
}
