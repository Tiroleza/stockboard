import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface TimelinePoint {
  date: string;
  byMarketplace: Array<{ marketplace: string; revenueCents: number }>;
}

export function useKpiTimeline(period: string = '30') {
  return useQuery({
    queryKey: ['kpi-timeline', period],
    queryFn: async () => {
      const res = await api.get(`/kpis/timeline?period=${period}`);
      return res.data.data.points as TimelinePoint[];
    },
    staleTime: 60_000,
  });
}
