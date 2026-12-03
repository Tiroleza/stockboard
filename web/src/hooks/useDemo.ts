import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/auth.store';
import { api } from '@/lib/api';

export function useDemo() {
  const tenantId = useAuthStore(s => s.user?.tenantId);
  return useQuery({
    queryKey: ['demo-status', tenantId], enabled: Boolean(tenantId),
    queryFn: async () => (await api.get<{ data: { isDemo: boolean } }>('/demo/status')).data.data,
    staleTime: 60_000,
  });
}
