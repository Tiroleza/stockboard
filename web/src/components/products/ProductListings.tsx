import { useState, type FormEvent } from 'react';
import { AxiosError } from 'axios';
import { Link } from 'react-router-dom';
import { Plus, Store, Pencil, ArrowLeft, Check } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle, SheetDescription, SheetHeader } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useProduct, useProductStores, useSaveListing, type Product, type ProductListing, type ListingInput, type MarketplaceStore } from '@/hooks/useProducts';
import { useAuthStore } from '@/stores/auth.store';
import { useToast } from '@/hooks/useToast';
import { formatProductMoney as brl, parseProductMoney } from '@/lib/product-money';
import { MarketplaceBadge } from './MarketplaceBadge';
import { marketplaceName, listingStatusName } from '@/lib/marketplaces';

function ListingForm({ product, listing, stores, onDone }: { product: Product; listing?: ProductListing; stores: MarketplaceStore[]; onDone: () => void }) {
  const save = useSaveListing(product.id);
  const { toast } = useToast();
  const [values, setValues] = useState({
    storeId: listing?.storeId ?? stores[0]?.id ?? '', externalId: listing?.externalId ?? '',
    title: listing?.title ?? product.name, price: ((listing?.priceCents ?? product.salePriceCents ?? 0) / 100).toFixed(2).replace('.', ','),
    stock: String(listing?.stock ?? 0), status: listing?.status ?? 'DRAFT',
  });
  const [error, setError] = useState('');
  const change = (field: keyof typeof values, value: string) => setValues(v => ({ ...v, [field]: value }));
  async function submit(event: FormEvent) {
    event.preventDefault(); setError('');
    const priceCents = parseProductMoney(values.price);
    if (priceCents === null || !/^\d{1,7}$/.test(values.stock) || Number(values.stock) > 1_000_000) { setError('Informe preço válido e estoque inteiro entre 0 e 1.000.000.'); return; }
    try {
      await save.mutateAsync({ id: listing?.id, input: { storeId: values.storeId, externalId: values.externalId.trim(), title: values.title.trim(), priceCents, stock: Number(values.stock), status: values.status as ListingInput['status'] } });
      toast({ title: 'Anúncio simulado salvo', description: 'A alteração foi salva somente no StockBoard.', variant: 'success' }); onDone();
    } catch (cause) {
      const message = cause instanceof AxiosError ? cause.response?.data?.error?.message : null;
      setError(typeof message === 'string' ? message : 'Não foi possível salvar o anúncio. Tente novamente.');
    }
  }
  return <form onSubmit={submit} className="mt-6 space-y-5">
    <Button type="button" variant="ghost" size="sm" onClick={onDone} disabled={save.isPending}><ArrowLeft />Voltar aos anúncios</Button>
    <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs leading-relaxed text-muted-foreground">Simulação local: preço, estoque e status serão salvos aqui. Nenhuma alteração será enviada ao Mercado Livre ou à Shopee.</div>
    <fieldset disabled={save.isPending} className="space-y-4">
      <div><label htmlFor="listing-store" className="mb-2 block text-sm font-medium">Loja</label><select id="listing-store" disabled={Boolean(listing)} value={values.storeId} onChange={e => change('storeId', e.target.value)} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm">{stores.map(s => <option key={s.id} value={s.id}>{marketplaceName(s.marketplace)} · {s.name}</option>)}</select></div>
      <div><label htmlFor="listing-id" className="mb-2 block text-sm font-medium">Identificador do anúncio simulado</label><Input id="listing-id" required maxLength={100} value={values.externalId} onChange={e => change('externalId', e.target.value)} placeholder="Ex.: SIM-FONE-001" /><p className="mt-1 text-xs text-muted-foreground">Único por loja. Não precisa ser igual ao SKU do produto.</p></div>
      <div><label htmlFor="listing-title" className="mb-2 block text-sm font-medium">Título nesta loja</label><Input id="listing-title" required minLength={2} maxLength={200} value={values.title} onChange={e => change('title', e.target.value)} /></div>
      <div className="grid grid-cols-2 gap-4"><div><label htmlFor="listing-price" className="mb-2 block text-sm font-medium">Preço do anúncio (R$)</label><Input id="listing-price" inputMode="decimal" required value={values.price} onChange={e => change('price', e.target.value)} /></div><div><label htmlFor="listing-stock" className="mb-2 block text-sm font-medium">Estoque</label><Input id="listing-stock" inputMode="numeric" required value={values.stock} onChange={e => change('stock', e.target.value)} /></div></div>
      <div><label htmlFor="listing-status" className="mb-2 block text-sm font-medium">Status do anúncio</label><select id="listing-status" value={values.status} onChange={e => change('status', e.target.value)} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm">{Object.entries(listingStatusName).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
    </fieldset>
    {error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
    <Button type="submit" className="w-full rounded-xl" disabled={save.isPending || !values.storeId}><Check />{save.isPending ? 'Salvando…' : 'Salvar anúncio simulado'}</Button>
  </form>;
}

export function ProductListings({ product, onClose }: { product: Product; onClose: () => void }) {
  const detail = useProduct(product.id);
  const stores = useProductStores();
  const owner = useAuthStore(s => s.user?.role === 'OWNER');
  const [editing, setEditing] = useState<ProductListing | null | undefined>();
  const current = detail.data ?? product;
  const demoStores = stores.data?.filter(s => s.isDemo) ?? [];
  return <Sheet open onOpenChange={open => { if (!open) onClose(); }}><SheetContent className="w-full overflow-y-auto sm:max-w-xl">
    <SheetHeader className="pr-6 text-left"><div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Store className="h-5 w-5" /></div><SheetTitle className="font-manrope text-2xl">Anúncios por loja</SheetTitle><SheetDescription>{product.name} · {product.sku}</SheetDescription></SheetHeader>
    {editing !== undefined ? <ListingForm key={editing?.id ?? 'new'} product={current} listing={editing ?? undefined} stores={demoStores} onDone={() => setEditing(undefined)} /> : <div className="mt-6 space-y-4">
      <div className="rounded-xl bg-primary/5 p-4 text-xs leading-relaxed text-muted-foreground">Os custos pertencem ao produto. Cada loja mantém seu próprio anúncio, com preço, estoque e status independentes.</div>
      {detail.isLoading && <p>Carregando anúncios…</p>}
      {detail.isError && <div role="alert"><p>Não foi possível consultar os anúncios.</p><Button variant="outline" onClick={() => void detail.refetch()}>Tentar novamente</Button></div>}
      {!detail.isLoading && !detail.isError && !current.listings?.length && <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">Este produto ainda não tem anúncios vinculados.</p>}
      {!detail.isError && current.listings?.map(l => <article key={l.id} className="rounded-2xl border border-border/50 bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><MarketplaceBadge marketplace={l.store.marketplace} /><span className="text-[10px] font-semibold text-muted-foreground">{l.store.isDemo ? 'SIMULADO' : 'CONSULTA'}</span></div>
        <h3 className="mt-3 text-sm font-semibold">{l.store.name}</h3><p className="mt-1 text-xs text-muted-foreground">{l.title}</p><p className="mt-1 font-mono text-[10px] text-muted-foreground">{l.externalId}</p>
        <dl className="mt-5 grid grid-cols-3 gap-3"><div><dt className="text-[10px] text-muted-foreground">Preço</dt><dd className="mt-1 text-lg font-bold tabular-nums">{brl(l.priceCents)}</dd></div><div><dt className="text-[10px] text-muted-foreground">Estoque</dt><dd className="mt-1 text-lg font-bold tabular-nums">{l.stock}</dd></div><div><dt className="text-[10px] text-muted-foreground">Status</dt><dd className="mt-2 text-xs font-semibold">{listingStatusName[l.status]}</dd></div></dl>
        {owner && l.store.isDemo && !current.archivedAt && <Button variant="outline" size="sm" className="mt-5 w-full rounded-xl" onClick={() => setEditing(l)}><Pencil />Editar anúncio simulado</Button>}
      </article>)}
      {stores.isError && <div role="alert"><p>Não foi possível consultar as lojas.</p><Button variant="outline" onClick={() => void stores.refetch()}>Tentar novamente</Button></div>}
      {owner && demoStores.length > 0 && !current.archivedAt && !detail.isError && <Button variant="outline" className="w-full rounded-xl border-dashed" onClick={() => setEditing(null)}><Plus />Vincular anúncio simulado</Button>}
      {owner && !stores.isLoading && !stores.isError && !demoStores.length && <p className="text-xs leading-relaxed text-muted-foreground">A edição de anúncios oficiais será habilitada após a integração de publicação. <Link to="/connections" className="underline">Ver conexões</Link></p>}
      {current.archivedAt && <p className="text-xs text-muted-foreground">Reative o produto para editar seus anúncios. Arquivar o cadastro não pausa anúncios nos marketplaces.</p>}
    </div>}
  </SheetContent></Sheet>;
}
