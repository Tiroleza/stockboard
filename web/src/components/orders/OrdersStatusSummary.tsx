import { useOrderStatusSummary, type OrderStatus, type UseOrdersParams } from '@/hooks/useOrders';
import { STRINGS } from '@/lib/constants/strings';
import { Button } from '@/components/ui/button';

export function OrdersStatusSummary({ params, onSelect }: { params: UseOrdersParams; onSelect: (status?: OrderStatus) => void }) {
  const { data, isLoading, isError } = useOrderStatusSummary(params);
  return (
    <section aria-label="Resumo por status" className="mb-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">Resumo por status</h2>
          <p className="text-xs text-muted-foreground">Respeita os demais filtros. Clique em um status para ver os pedidos. Valores incluem cancelamentos e devoluções.</p>
        </div>
        {params.status && <Button variant="ghost" size="sm" onClick={() => onSelect()}>Todos os status</Button>}
      </div>
      {isError ? <p role="alert" className="text-sm text-muted-foreground">Não foi possível carregar o resumo de pedidos.</p>
        : isLoading ? <p role="status" className="text-sm text-muted-foreground">Carregando resumo…</p>
        : <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {data?.map(({ status, count, amountCents }) => (
            <button key={status} type="button" aria-pressed={params.status === status} onClick={() => onSelect(params.status === status ? undefined : status)}
              className={`rounded-xl border p-4 text-left transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring ${params.status === status ? 'border-primary bg-primary/10' : 'border-border bg-card hover:bg-muted/50'}`}>
              <span className="block text-sm font-medium">{STRINGS.orders.status[status]}</span>
              <span className="mt-2 block text-2xl font-bold tabular-nums">{count}</span>
              <span className="text-xs text-muted-foreground">{(amountCents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
            </button>
          ))}
        </div>}
    </section>
  );
}
