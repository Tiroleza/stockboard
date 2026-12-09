import { useState, type FormEvent } from 'react';
import { AxiosError } from 'axios';
import { ArrowDown, Package, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { type Product, useSaveProduct } from '@/hooks/useProducts';
import { useToast } from '@/hooks/useToast';
import { formatProductMoney as brl, parseProductMoney } from '@/lib/product-money';

const moneyText = (value: number | null | undefined) => value === null || value === undefined ? '' : (value / 100).toFixed(2).replace('.', ',');

export function ProductForm({ product, onClose, readOnly = false }: { product?: Product; onClose: () => void; readOnly?: boolean }) {
  const save = useSaveProduct();
  const { toast } = useToast();
  const [values, setValues] = useState({
    name: product?.name ?? '', sku: product?.sku ?? '', notes: product?.notes ?? '',
    price: moneyText(product?.salePriceCents), purchase: moneyText(product?.purchaseCostCents),
    packaging: moneyText(product?.packagingCostCents ?? 0), other: moneyText(product?.otherCostCents ?? 0),
  });
  const [error, setError] = useState('');
  const change = (key: keyof typeof values, value: string) => setValues(previous => ({ ...previous, [key]: value }));
  const price = values.price.trim() ? parseProductMoney(values.price) : null;
  const purchase = parseProductMoney(values.purchase);
  const packaging = parseProductMoney(values.packaging);
  const other = parseProductMoney(values.other);
  const total = purchase !== null && packaging !== null && other !== null ? purchase + packaging + other : null;
  const balance = price !== null && total !== null ? price - total : null;

  async function submit(event: FormEvent) {
    event.preventDefault(); setError('');
    if (purchase === null || packaging === null || other === null || (values.price.trim() && price === null)) {
      setError('Informe valores entre R$ 0,00 e R$ 1.000.000,00, com até duas casas decimais. Exemplo: 129,90.'); return;
    }
    if (values.name.trim().length < 2 || !values.sku.trim()) { setError('Preencha o nome do produto e o SKU.'); return; }
    try {
      await save.mutateAsync({ id: product?.id, input: {
        name: values.name.trim(), sku: values.sku.trim().toUpperCase(), notes: values.notes.trim() || null,
        salePriceCents: price, purchaseCostCents: purchase, packagingCostCents: packaging, otherCostCents: other,
      } });
      toast({ title: product ? 'Produto atualizado' : 'Produto cadastrado', variant: 'success' });
      onClose();
    } catch (cause) {
      const message = cause instanceof AxiosError ? cause.response?.data?.error?.message : null;
      setError(typeof message === 'string' ? message : 'Não foi possível salvar. Seus dados continuam aqui; tente novamente.');
    }
  }

  return <Sheet open onOpenChange={open => { if (!open && !save.isPending) onClose(); }}>
    <SheetContent className="w-full overflow-y-auto border-border/50 bg-background/95 sm:max-w-lg">
      <SheetHeader className="pr-7 text-left">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Package className="h-5 w-5" /></div>
        <SheetTitle className="font-manrope text-2xl">{readOnly ? 'Detalhes do produto' : product ? 'Editar produto' : 'Novo produto'}</SheetTitle>
        <SheetDescription>Organize o produto e saiba quanto custa cada unidade.</SheetDescription>
      </SheetHeader>
      <form onSubmit={submit} className="mt-7 space-y-6">
        <fieldset disabled={save.isPending || readOnly} className="space-y-5">
          <legend className="mb-4 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">01 · Identificação</legend>
          <div><label htmlFor="product-name" className="mb-2 block text-sm font-medium">Nome do produto *</label><Input id="product-name" required autoFocus minLength={2} maxLength={160} value={values.name} onChange={event => change('name', event.target.value)} placeholder="Ex.: Fone Bluetooth" /></div>
          <div><label htmlFor="product-sku" className="mb-2 block text-sm font-medium">SKU *</label><Input id="product-sku" required maxLength={64} className="font-mono uppercase" value={values.sku} onChange={event => change('sku', event.target.value)} placeholder="Ex.: FONE-BT-001" /><p className="mt-1.5 text-xs text-muted-foreground">Código único para identificar o produto na sua empresa.</p></div>
        </fieldset>
        <fieldset disabled={save.isPending || readOnly} className="space-y-4 border-t border-border/60 pt-5">
          <legend className="px-1 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">02 · Custos por unidade</legend>
          <p className="text-xs text-muted-foreground">Use vírgula ou ponto para os centavos, sem separador de milhar.</p>
          {([
            ['purchase', 'Custo de compra (R$) *', 'O valor pago por uma unidade.'],
            ['packaging', 'Embalagem (R$)', 'Caixa, etiqueta e proteção por unidade.'],
            ['other', 'Outros custos (R$)', 'Custos adicionais por unidade.'],
          ] as const).map(([key, label, help]) => <div key={key}><label htmlFor={`product-${key}`} className="mb-2 block text-sm font-medium">{label}</label><Input id={`product-${key}`} inputMode="decimal" required value={values[key]} onChange={event => change(key, event.target.value)} placeholder="0,00" /><p className="mt-1 text-xs text-muted-foreground">{help}</p></div>)}
          <div className="flex items-center justify-between rounded-xl bg-primary/10 p-4"><span className="text-sm font-semibold">Custo total por unidade</span><strong className="text-lg tabular-nums text-primary">{total === null ? '—' : brl(total)}</strong></div>
        </fieldset>
        <fieldset disabled={save.isPending || readOnly} className="space-y-4 border-t border-border/60 pt-5">
          <legend className="px-1 text-xs font-bold uppercase tracking-[0.15em] text-muted-foreground">03 · Referência de venda</legend>
          <div><label htmlFor="product-price" className="mb-2 block text-sm font-medium">Preço de referência (R$)</label><Input id="product-price" inputMode="decimal" value={values.price} onChange={event => change('price', event.target.value)} placeholder="Opcional" /><p className="mt-1.5 text-xs text-muted-foreground">Pode variar entre canais. Não publica nem altera anúncios.</p></div>
          {balance !== null && <div aria-live="polite" className={`rounded-xl border p-4 ${balance < 0 ? 'border-destructive/20 bg-destructive/5 text-destructive' : 'border-border/60 bg-card'}`}><p className="text-xs font-medium">Saldo antes das taxas de venda</p><p className="mt-1 text-2xl font-bold tabular-nums">{brl(balance)}</p><p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground"><ArrowDown className="mt-0.5 h-3 w-3 shrink-0" />{balance < 0 ? 'O custo já supera o preço. ' : ''}Ainda faltam comissões, frete, impostos e outros custos da venda.</p></div>}
          <div><label htmlFor="product-notes" className="mb-2 block text-sm font-medium">Observações</label><textarea id="product-notes" rows={3} maxLength={1000} value={values.notes} onChange={event => change('notes', event.target.value)} placeholder="Fornecedor, variação ou detalhes do custo…" className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-hidden focus:ring-2 focus:ring-ring" /></div>
        </fieldset>
        <p className="text-xs leading-relaxed text-muted-foreground">Alterações no catálogo não recalculam os custos dos pedidos já registrados.</p>
        {error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        <div className="sticky -bottom-6 flex justify-end gap-3 border-t border-border/60 bg-background/95 py-4 backdrop-blur-sm">
          <Button type="button" variant="outline" disabled={save.isPending} onClick={onClose}>{readOnly ? 'Fechar' : 'Cancelar'}</Button>
          {!readOnly && <Button type="submit" disabled={save.isPending}><Save className="h-4 w-4" />{save.isPending ? 'Salvando…' : 'Salvar produto'}</Button>}
        </div>
      </form>
    </SheetContent>
  </Sheet>;
}
