import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';

export interface ProductInput {
  name: string;
  sku: string;
  salePriceCents: number | null;
  purchaseCostCents: number;
  packagingCostCents: number;
  otherCostCents: number;
  notes: string | null;
}
export interface Product extends ProductInput {
  id: string;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  totalCostCents: number;
  referenceBalanceCents: number | null;
  listings: ProductListing[];
}
export interface MarketplaceStore { id: string; name: string; marketplace: 'MERCADO_LIVRE' | 'SHOPEE'; isDemo: boolean }
export interface ListingInput { storeId: string; externalId: string; title: string; priceCents: number; stock: number; status: 'ACTIVE' | 'PAUSED' | 'DRAFT' }
export interface ProductListing extends ListingInput { id: string; store: MarketplaceStore }
interface ProductsResponse {
  data: Product[];
  meta: { total: number; page: number; pageSize: number; activeCount: number; archivedCount: number; missingPriceCount: number };
}
export function useProducts(search: string, status: string, page: number, marketplace = '', storeId = '') {
  const tenantId = useAuthStore(state => state.user?.tenantId);
  return useQuery({
    queryKey: ['products', tenantId, search, status, page, marketplace, storeId],
    queryFn: async () => (await api.get<ProductsResponse>('/products', { params: { search, status, page, marketplace: marketplace || undefined, storeId: storeId || undefined } })).data,
  });
}
export function useProductStores() {
  const tenantId = useAuthStore(s => s.user?.tenantId);
  return useQuery({ queryKey: ['product-stores', tenantId], queryFn: async () => (await api.get<{ data: MarketplaceStore[] }>('/products/stores')).data.data });
}
export function useProduct(id: string) {
  return useQuery({ queryKey: ['products', 'detail', id], queryFn: async () => (await api.get<{ data: Product }>(`/products/${id}`)).data.data });
}
export function useSaveListing(productId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: ListingInput }) => id ? api.patch(`/products/${productId}/listings/${id}`, input) : api.post(`/products/${productId}/listings`, input),
    onSuccess: () => client.invalidateQueries({ queryKey: ['products'] }),
  });
}
export function useSaveProduct() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id?: string; input: ProductInput }) => {
      const response = id ? await api.patch(`/products/${id}`, input) : await api.post('/products', input);
      return response.data.data as Product;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['products'] }),
  });
}
export function useArchiveProduct() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, archived }: { id: string; archived: boolean }) => api.patch(`/products/${id}/archive`, { archived }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['products'] }),
  });
}
