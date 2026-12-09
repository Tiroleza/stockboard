import { useEffect, useState } from 'react';
import { Archive, ArchiveRestore, ArrowRight, Boxes, CircleHelp, Package, Pencil, Plus, Search, Tag, X, Store } from 'lucide-react';
import { useProducts, useProductStores, useArchiveProduct, type Product } from '@/hooks/useProducts';
import { useAuthStore } from '@/stores/auth.store';
import { useToast } from '@/hooks/useToast';
import { useTopbarStore } from '@/stores/topbar.store';
import { ProductListings } from '@/components/products/ProductListings';
import { MarketplaceBadge } from '@/components/products/MarketplaceBadge';
import { marketplaceName } from '@/lib/marketplaces';
import { ProductForm } from '@/components/products/ProductForm';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatProductMoney as brl } from '@/lib/product-money';
import { cn } from '@/lib/utils';

const filters = [{ key: 'active', label: 'Ativos' }, { key: 'archived', label: 'Arquivados' }, { key: 'all', label: 'Todos' }];

function Balance({ product }: { product: Product }) {
  if (product.referenceBalanceCents === null) return <span className="text-sm text-muted-foreground">Sem referência</span>;
  return <span className={cn('inline-flex rounded-lg px-2.5 py-1 text-sm font-semibold tabular-nums', product.referenceBalanceCents < 0 ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary')}>{brl(product.referenceBalanceCents)}</span>;
}

export default function ProductsPage() {
  const owner = useAuthStore(state => state.user?.role === 'OWNER');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('active');
  const [page, setPage] = useState(1);
  const [marketplace, setMarketplace] = useState('');
  const [storeId, setStoreId] = useState('');
  const [listingProduct, setListingProduct] = useState<Product | null>(null);
  const stores = useProductStores();
  const [editor, setEditor] = useState<Product | null | undefined>();
  const products = useProducts(query, status, page, marketplace, storeId);
  const archive = useArchiveProduct();
  const { toast } = useToast();
  const setExportConfig = useTopbarStore(state => state.setExportConfig);
  const rows = products.data?.data ?? [];
  const meta = products.data?.meta;

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const rows = products.data?.data;
    setExportConfig(rows?.length ? {
      data: rows.flatMap(p => (p.listings?.length ? p.listings : [null]).map(l => ({ name: p.name, sku: p.sku, purchase: brl(p.purchaseCostCents), packaging: brl(p.packagingCostCents), other: brl(p.otherCostCents), total: brl(p.totalCostCents), price: p.salePriceCents === null ? 'Não informado' : brl(p.salePriceCents), balance: p.referenceBalanceCents === null ? 'Não informado' : brl(p.referenceBalanceCents), status: p.archivedAt ? 'Arquivado' : 'Ativo', marketplace: l ? marketplaceName(l.store.marketplace) : 'Sem vínculo', store: l?.store.name ?? '', listing: l?.externalId ?? '', listingPrice: l ? brl(l.priceCents) : '', stock: l?.stock ?? '', listingStatus: l?.status ?? '', source: l?.store.isDemo ? 'Simulado' : l ? 'Consulta' : 'Interno' }))),
      columns: [{ key: 'name', label: 'Produto' }, { key: 'sku', label: 'SKU' }, { key: 'purchase', label: 'Compra' }, { key: 'packaging', label: 'Embalagem' }, { key: 'other', label: 'Outros custos' }, { key: 'total', label: 'Custo unitário total' }, { key: 'price', label: 'Preço de referência' }, { key: 'balance', label: 'Saldo antes de taxas' }, { key: 'status', label: 'Status do cadastro' }, { key: 'marketplace', label: 'Marketplace' }, { key: 'store', label: 'Loja' }, { key: 'listing', label: 'Anúncio' }, { key: 'listingPrice', label: 'Preço do anúncio' }, { key: 'stock', label: 'Estoque' }, { key: 'listingStatus', label: 'Status do anúncio' }, { key: 'source', label: 'Origem' }],
      filenameBase: 'produtos-stockboard', title: 'Produtos e custos • Página atual', merchantName: 'StockBoard',
    } : null);
    return () => setExportConfig(null);
  }, [products.data, setExportConfig]);

  function filter(next: string) { setStatus(next); setPage(1); }
  async function toggleArchive(product: Product) {
    try {
      await archive.mutateAsync({ id: product.id, archived: !product.archivedAt });
      toast({ title: product.archivedAt ? 'Produto reativado' : 'Produto arquivado', description: 'O cadastro foi alterado; os anúncios e pedidos foram preservados.', variant: 'success' });
      setPage(1);
    } catch { /* The API interceptor displays the failure; the current list remains visible. */ }
  }

  function actions(product: Product) {
    return <div className="flex items-center justify-end gap-1">
      <Button size="icon" variant="ghost" className="h-9 w-9 rounded-xl text-primary" aria-label={`Anúncios de ${product.name}`} onClick={() => setListingProduct(product)}><Store className="h-4 w-4" /></Button>
      <Button size="icon" variant="ghost" className="h-9 w-9 rounded-xl" aria-label={`${owner ? 'Editar' : 'Ver'} ${product.name}`} onClick={() => setEditor(product)}><Pencil className="h-4 w-4" /></Button>
      {owner && <Button size="icon" variant="ghost" className="h-9 w-9 rounded-xl text-muted-foreground" disabled={archive.isPending} aria-label={`${product.archivedAt ? 'Reativar' : 'Arquivar'} ${product.name}`} onClick={() => void toggleArchive(product)}>{product.archivedAt ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}</Button>}
    </div>;
  }

  return <div className="mx-auto max-w-7xl space-y-6 p-1 sm:p-3 lg:p-5">
    <header className="flex flex-wrap items-end justify-between gap-5">
      <div><p className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-primary"><span className="h-1.5 w-1.5 rounded-full bg-primary" />Seu catálogo · Suas lojas</p><h1 className="font-manrope text-3xl font-bold tracking-tight sm:text-4xl">Produtos e custos</h1><p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">Cada produto, cada custo, no seu lugar. Organize o que você vende e conheça o custo de cada unidade.</p></div>
      {owner && <Button onClick={() => setEditor(null)} className="h-11 rounded-xl px-5 shadow-ambient-sm"><Plus className="h-4 w-4" />Novo produto</Button>}
    </header>

    <section aria-label="Resumo do catálogo" className="grid gap-3 sm:grid-cols-3">
      {[
        { label: 'Produtos ativos', value: meta?.activeCount, caption: 'No recorte de canais e lojas selecionado', icon: Boxes, accent: true },
        { label: 'Sem preço de referência', value: meta?.missingPriceCount, caption: 'Referência interna ainda não informada', icon: Tag, accent: false },
        { label: 'Produtos arquivados', value: meta?.archivedCount, caption: 'Guardados, com opção de reativar', icon: Archive, accent: false },
      ].map(({ label, value, caption, icon: Icon, accent }) => <div key={label} className={cn('flex items-start justify-between rounded-2xl border p-5 shadow-ambient-sm', accent ? 'border-primary/15 bg-primary text-primary-foreground' : 'border-border/40 bg-card')}><div><p className={cn('text-xs font-medium', accent ? 'text-primary-foreground/80' : 'text-muted-foreground')}>{label}</p><p className="mt-2 font-manrope text-3xl font-bold tabular-nums">{products.isError ? '—' : value ?? '…'}</p><p className={cn('mt-1 text-[11px]', accent ? 'text-primary-foreground/70' : 'text-muted-foreground')}>{caption}</p></div><span className={cn('rounded-xl p-2.5', accent ? 'bg-white/10' : 'bg-primary/5 text-primary')}><Icon className="h-4 w-4" /></span></div>)}
    </section>

    <section className="overflow-hidden rounded-2xl border border-border/40 bg-card shadow-ambient-sm" aria-label="Catálogo de produtos">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border/50 bg-muted/20 p-4 sm:px-5">
        <div><p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Marketplace</p><div role="group" aria-label="Filtrar por marketplace" className="flex flex-wrap gap-2">{[{ key: '', label: 'Todos os canais' }, { key: 'MERCADO_LIVRE', label: 'Mercado Livre' }, { key: 'SHOPEE', label: 'Shopee' }].map(c => <button key={c.key} aria-pressed={marketplace === c.key} onClick={() => { setMarketplace(c.key); setStoreId(''); setPage(1); }} className={cn('rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring', marketplace === c.key ? 'border-primary bg-primary text-primary-foreground' : 'border-border/60 bg-card text-muted-foreground hover:border-primary/30')}>{c.label}</button>)}</div></div>
        <div className="w-full sm:w-64"><label htmlFor="product-store-filter" className="mb-2 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Loja</label><select id="product-store-filter" value={storeId} onChange={e => { setStoreId(e.target.value); setPage(1); }} className="h-10 w-full rounded-xl border border-input bg-card px-3 text-xs"><option value="">Todas as lojas</option>{stores.data?.filter(store => !marketplace || store.marketplace === marketplace).map(store => <option key={store.id} value={store.id}>{marketplaceName(store.marketplace)} · {store.name}</option>)}</select></div>
        {stores.isError && <p role="alert" className="w-full text-xs text-destructive">Não foi possível carregar as lojas. <button className="underline" onClick={() => void stores.refetch()}>Tentar novamente</button></p>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/50 p-4 sm:px-5">
        <div className="flex rounded-xl bg-muted/60 p-1" aria-label="Filtrar produtos por status" role="group">{filters.map(f => <button key={f.key} onClick={() => filter(f.key)} aria-pressed={status === f.key} className={cn('rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring', status === f.key ? 'bg-card text-primary shadow-xs' : 'text-muted-foreground hover:text-foreground')}>{f.label}</button>)}</div>
        <div className="relative w-full sm:w-72"><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Buscar por nome ou SKU" placeholder="Buscar por nome ou SKU" maxLength={160} value={search} className="rounded-xl bg-background/50 pl-9 pr-9" onChange={e => { setSearch(e.target.value); setPage(1); }} />{search && <button aria-label="Limpar busca" className="absolute right-2 top-2 rounded-md p-1 text-muted-foreground" onClick={() => { setSearch(''); setPage(1); }}><X className="h-4 w-4" /></button>}</div>
      </div>

      {products.isLoading ? <div role="status" className="space-y-4 p-6"><span className="sr-only">Carregando produtos…</span>{[0, 1, 2, 3].map(i => <div key={i} className="h-14 animate-pulse rounded-xl bg-muted/60" />)}</div>
        : products.isError ? <div role="alert" className="p-10 text-center"><p className="mb-4 text-sm text-muted-foreground">Não foi possível carregar o catálogo.</p><Button variant="outline" onClick={() => void products.refetch()}>Tentar novamente</Button></div>
        : !rows.length ? <div className="flex flex-col items-center px-6 py-16 text-center"><div className="mb-5 rounded-2xl bg-primary/5 p-4 text-primary"><Package className="h-8 w-8" /></div><h2 className="font-manrope text-lg font-semibold">{query ? 'Nenhum produto encontrado' : status === 'archived' ? 'Nenhum produto arquivado' : 'Seu catálogo começa aqui'}</h2><p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">{query ? 'Experimente outro nome ou SKU e confira o filtro selecionado.' : status === 'archived' ? 'Os produtos que você arquivar ficam aqui e podem ser reativados.' : 'Cadastre o primeiro produto e reúna compra, embalagem e custos adicionais em uma única visão.'}</p>{owner && !query && status !== 'archived' && <Button className="mt-5 rounded-xl" onClick={() => setEditor(null)}><Plus />Cadastrar primeiro produto</Button>}{page > 1 && <Button variant="outline" className="mt-4" onClick={() => setPage(1)}>Voltar à primeira página</Button>}</div>
        : <>
          <div className="hidden overflow-x-auto md:block"><table className="w-full text-sm" aria-label="Produtos e custos"><thead className="border-b border-border/50 bg-muted/20 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"><tr><th className="px-5 py-4 text-left">Produto / SKU</th><th className="px-4 py-4 text-right">Custo por unidade</th><th className="px-4 py-4 text-left">Lojas e anúncios</th><th className="px-4 py-4 text-right">Saldo de referência</th><th className="px-4 py-4 text-right">Ações</th></tr></thead><tbody className="divide-y divide-border/40">{rows.map(p => <tr key={p.id} className="transition-colors hover:bg-primary/2.5"><td className="max-w-72 px-5 py-5"><div className="flex items-center gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/10 bg-primary/5 text-primary"><Package className="h-4 w-4" /></div><div className="min-w-0"><button className="text-left font-semibold leading-snug hover:text-primary hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring" onClick={() => setEditor(p)}>{p.name}</button><p className="mt-1 font-mono text-[11px] text-muted-foreground">{p.sku}</p>{p.archivedAt && <span className="mt-1 inline-block text-[10px] font-medium text-muted-foreground">Arquivado</span>}</div></div></td><td className="px-4 py-5 text-right"><p className="font-semibold tabular-nums">{brl(p.totalCostCents)}</p><p className="mt-1 text-[10px] text-muted-foreground">Compra + embalagem + extras</p></td><td className="min-w-52 px-4 py-5"><div className="space-y-2">{p.listings?.length ? p.listings.map(l => <button key={l.id} onClick={() => setListingProduct(p)} className="block w-full rounded-lg text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"><div className="flex flex-wrap items-center gap-2"><MarketplaceBadge marketplace={l.store.marketplace} /><span className="text-xs font-semibold tabular-nums">{brl(l.priceCents)}</span></div><p className="mt-1 text-[10px] text-muted-foreground">{l.store.name} · {l.stock} un.{l.store.isDemo ? ' · Simulado' : ''}</p></button>) : <span className="text-xs text-muted-foreground">Sem anúncio vinculado</span>}</div></td><td className="px-4 py-5 text-right"><Balance product={p} /></td><td className="px-4 py-5">{actions(p)}</td></tr>)}</tbody></table></div>
          <div className="divide-y divide-border/40 md:hidden">{rows.map(p => <article key={p.id} className="space-y-4 p-5"><div className="flex items-start justify-between gap-2"><div><h2 className="font-semibold">{p.name}</h2><p className="mt-1 font-mono text-xs text-muted-foreground">{p.sku}{p.archivedAt ? ' · Arquivado' : ''}</p></div>{actions(p)}</div><div className="space-y-2">{p.listings?.length ? p.listings.map(l => <button key={l.id} onClick={() => setListingProduct(p)} className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-border/40 bg-muted/20 p-3 text-left"><div><MarketplaceBadge marketplace={l.store.marketplace} /><p className="mt-1 text-[10px] text-muted-foreground">{l.store.name}{l.store.isDemo ? ' · Simulado' : ''}</p></div><div className="text-right"><p className="text-xs font-semibold">{brl(l.priceCents)}</p><p className="mt-1 text-[10px] text-muted-foreground">{l.stock} un.</p></div></button>) : <p className="text-xs text-muted-foreground">Sem anúncio vinculado</p>}</div><dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm"><div><dt className="mb-1 text-xs text-muted-foreground">Custo / unidade</dt><dd className="font-semibold tabular-nums">{brl(p.totalCostCents)}</dd></div><div><dt className="mb-1 text-xs text-muted-foreground">Preço de referência</dt><dd className="tabular-nums">{p.salePriceCents === null ? 'Não informado' : brl(p.salePriceCents)}</dd></div><div className="col-span-2"><dt className="mb-1 text-xs text-muted-foreground">Saldo antes de taxas</dt><dd><Balance product={p} /></dd></div></dl></article>)}</div>
        </>}
      {meta && <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border/50 px-5 py-4"><div><p className="text-xs text-muted-foreground">{meta.total} {meta.total === 1 ? 'produto encontrado' : 'produtos encontrados'}{meta.total > 0 ? ` · Página ${page} de ${Math.ceil(meta.total / meta.pageSize)}` : ''}</p><p className="mt-1 text-[10px] text-muted-foreground">A exportação inclui os produtos desta página.</p></div><div className="flex gap-2"><Button variant="outline" size="sm" disabled={page <= 1 || products.isFetching} onClick={() => setPage(p => p - 1)}>Anterior</Button><Button variant="outline" size="sm" disabled={page * meta.pageSize >= meta.total || products.isFetching} onClick={() => setPage(p => p + 1)}>Próxima</Button></div></footer>}
    </section>

    <aside className="flex flex-col gap-4 rounded-2xl border border-primary/10 bg-primary/[0.035] p-5 sm:flex-row sm:items-center sm:gap-5"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><CircleHelp className="h-5 w-5" /></div><div className="flex-1"><h2 className="text-sm font-semibold">Uma base de custos para decisões melhores</h2><p className="mt-1 text-xs leading-relaxed text-muted-foreground">Custo total = compra + embalagem + extras por unidade. O saldo de referência ainda não inclui comissões, frete e impostos. Cada anúncio mantém seu preço e estoque. Os custos do produto são compartilhados; os pedidos anteriores são preservados.</p></div><a href="/orders" className="inline-flex shrink-0 items-center gap-2 text-xs font-semibold text-primary hover:underline">Consultar pedidos<ArrowRight className="h-3.5 w-3.5" /></a></aside>
    {!owner && <p className="text-xs text-muted-foreground">Você pode consultar o catálogo. O proprietário gerencia os produtos e custos.</p>}
    {listingProduct && <ProductListings product={listingProduct} onClose={() => setListingProduct(null)} />}
    {editor !== undefined && <ProductForm key={editor?.id ?? 'new'} product={editor ?? undefined} readOnly={!owner} onClose={() => setEditor(undefined)} />}
  </div>;
}
