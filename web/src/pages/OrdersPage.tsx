import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, ChevronRight } from 'lucide-react';
import { useOrders, type Order, type Marketplace, type OrderStatus, type UseOrdersParams } from '@/hooks/useOrders';
import { STRINGS } from '@/lib/constants/strings';
import { Button } from '@/components/ui/button';
import { useTopbarStore } from '@/stores/topbar.store';
import { OrdersKpiBar } from '@/components/orders/OrdersKpiBar';
import OrdersFiltersBar from '@/components/orders/OrdersFiltersBar';
import { AttentionChips } from '@/components/orders/AttentionChips';
import { OrderMarginBadge } from '@/components/orders/OrderMarginBadge';
import { ReconciliationBadge } from '@/components/orders/ReconciliationBadge';
import { OrderDetailDrawer } from '@/components/orders/OrderDetailDrawer';
import { OrderCardMobile } from '@/components/orders/OrderCardMobile';
import { OrdersStatusSummary } from '@/components/orders/OrdersStatusSummary';

// Helpers

function formatCents(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// Status badge

const STATUS_CLASSES: Record<OrderStatus, string> = {
  PAID: 'bg-green-100 text-green-800',
  PENDING: 'bg-yellow-100 text-yellow-800',
  SHIPPED: 'bg-blue-100 text-blue-800',
  DELIVERED: 'bg-emerald-100 text-emerald-800',
  CANCELLED: 'bg-red-100 text-red-800',
  RETURNED: 'bg-muted text-muted-foreground',
};

function StatusBadge({ status }: { status: OrderStatus }) {
  const label = STRINGS.orders.status[status] ?? status;
  const classes = STATUS_CLASSES[status] ?? 'bg-muted text-muted-foreground';
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${classes}`}
      aria-label={label}
    >
      {label}
    </span>
  );
}

// Skeleton rows

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 8 }).map((_, i) => (
        <tr key={i} aria-hidden="true">
          {Array.from({ length: 8 }).map((__, j) => (
            <td key={j} className="px-4 py-3">
              <div className="h-4 w-full animate-pulse rounded bg-muted" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

// Error state

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      className="flex flex-col items-center gap-4 py-16 text-center"
      role="alert"
      aria-live="assertive"
    >
      <AlertCircle className="h-10 w-10 text-destructive" aria-hidden="true" />
      <div>
        <p className="text-sm font-semibold text-foreground">{STRINGS.orders.error.title}</p>
        <p className="mt-1 text-sm text-muted-foreground">{STRINGS.orders.error.description}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry}>
        {STRINGS.errors.retry}
      </Button>
    </div>
  );
}

// Main page

export default function OrdersPage({ demonstration = false }: { demonstration?: boolean }) {
  const S = STRINGS.orders;
  const [searchParams, setSearchParams] = useSearchParams();

  // All filter params come from URL (ADR-008)
  const marketplace = searchParams.get('marketplace') ?? '';
  const status = searchParams.get('status') ?? '';
  const search = searchParams.get('search') ?? '';
  const dateFrom = searchParams.get('dateFrom') ?? '';
  const dateTo = searchParams.get('dateTo') ?? '';
  const period = searchParams.get('period') ?? '30';
  const minAmountCents = searchParams.get('minAmount')
    ? Number(searchParams.get('minAmount'))
    : undefined;
  const maxAmountCents = searchParams.get('maxAmount')
    ? Number(searchParams.get('maxAmount'))
    : undefined;
  const cursor = searchParams.get('cursor') ?? undefined;
  const preset = searchParams.get('preset') ?? undefined;

  // Cursor history stack for back navigation (kept in local state — not URL)
  const [cursorStack, setCursorStack] = useState<string[]>([]);

  // Derive effective date range: explicit dateFrom/dateTo take priority over period
  const effectiveDateFrom = dateFrom || (() => {
    const d = new Date();
    d.setDate(d.getDate() - parseInt(period, 10));
    return d.toISOString().slice(0, 10);
  })();
  const effectiveDateTo = dateTo || new Date().toISOString().slice(0, 10);

  // Filter params shared between useOrders and OrdersKpiBar
  const filterParams: UseOrdersParams = {
    demonstration,
    marketplace: marketplace || undefined,
    status: status || undefined,
    search: search || undefined,
    dateFrom: effectiveDateFrom,
    dateTo: effectiveDateTo,
    minAmountCents,
    maxAmountCents,
    attentionPreset: (preset as UseOrdersParams['attentionPreset']) || undefined,
  };

  const { data, isLoading, isError, refetch } = useOrders({
    ...filterParams,
    cursor,
    limit: 20,
  });

  // Pagination handlers

  function handleStatusChange(nextStatus?: OrderStatus) {
    const next = new URLSearchParams(searchParams);
    if (nextStatus) next.set('status', nextStatus);
    else next.delete('status');
    next.delete('cursor');
    setCursorStack([]);
    setSearchParams(next);
  }

  function goNext() {
    if (!data?.meta.nextCursor) return;
    const next = new URLSearchParams(searchParams);
    if (cursor) setCursorStack((prev) => [...prev, cursor]);
    next.set('cursor', data.meta.nextCursor!);
    setSearchParams(next);
  }

  function goPrevious() {
    const prev = [...cursorStack];
    const previousCursor = prev.pop();
    setCursorStack(prev);
    const next = new URLSearchParams(searchParams);
    if (previousCursor) {
      next.set('cursor', previousCursor);
    } else {
      next.delete('cursor');
    }
    setSearchParams(next);
  }

  // Preset handler

  function handlePresetChange(p: string | undefined) {
    const next = new URLSearchParams(searchParams);
    if (p) {
      next.set('preset', p);
    } else {
      next.delete('preset');
    }
    next.delete('cursor');
    setSearchParams(next);
  }

  // Detail drawer state

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  function openDetail(order: Order) {
    setSelectedOrder(order);
    setDrawerOpen(true);
  }

  function closeDetail() {
    setDrawerOpen(false);
  }

  // Register export config in topbar

  const setExportConfig = useTopbarStore((s) => s.setExportConfig);

  useEffect(() => {
    if (!data?.data?.length) {
      setExportConfig(null);
      return;
    }
    setExportConfig({
      data: data.data.map((o) => ({
        externalId: o.externalId,
        marketplace: STRINGS.orders.marketplace[o.marketplace as Marketplace] ?? o.marketplace,
        status: STRINGS.orders.status[o.status] ?? o.status,
        totalAmount: formatCents(o.totalAmountCents),
        shippingCost: formatCents(o.shippingCostCents),
        margin: o.netMarginPercent !== null ? `${(o.netMarginPercent / 100).toFixed(2)}%` : '—',
        reconciliation: o.reconciliationStatus
          ? STRINGS.ordersReconciliation[o.reconciliationStatus]
          : '—',
        date: formatDate(o.createdAt),
      })),
      columns: [
        { key: 'externalId',    label: S.table.externalId },
        { key: 'marketplace',   label: S.table.marketplace },
        { key: 'status',        label: S.table.status },
        { key: 'totalAmount',   label: S.table.totalAmount },
        { key: 'shippingCost',  label: S.table.shippingCost },
        { key: 'margin',        label: S.table.margin },
        { key: 'reconciliation',label: S.table.reconciliation },
        { key: 'date',          label: S.table.date },
      ],
      filenameBase: 'pedidos-stockboard',
      title: S.pageTitle,
      merchantName: 'StockBoard',
    });
    return () => setExportConfig(null);
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Render

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      {demonstration && <p role="note" className="mb-6 rounded-xl border border-primary/30 bg-primary/10 p-4 text-sm">Demonstração — pedidos fictícios com datas atualizadas para a apresentação. Os filtros, totais e detalhes funcionam com dados de exemplo, sem acessar o banco.</p>}
      {/* Page header */}
      <div className="mb-6">
        <h1 className="font-manrope text-3xl font-bold tracking-tight text-foreground">{S.pageTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{S.pageSubtitle}</p>
      </div>

      {/* KPI bar — recalculates with active filters */}
      <OrdersKpiBar params={filterParams} />
      <OrdersStatusSummary params={filterParams} onSelect={handleStatusChange} />

      {/* Attention chips */}
      <AttentionChips
        params={filterParams}
        activePreset={preset}
        onPresetChange={handlePresetChange}
      />

      {/* Filters */}
      <div className="mb-1" role="search" aria-label={S.filters.label}>
        <OrdersFiltersBar />
      </div>

      {/* Error state */}
      {isError && <ErrorState onRetry={() => refetch()} />}

      {/* Table — desktop/tablet only */}
      {!isError && (
        <div className="hidden md:block overflow-x-auto rounded-xl bg-card shadow-ambient">
          <table className="min-w-full divide-y divide-border" aria-label={S.pageTitle}>
            <thead className="bg-muted/40">
              <tr>
                {[
                  S.table.externalId,
                  S.table.marketplace,
                  S.table.status,
                  S.table.totalAmount,
                  S.table.shippingCost,
                  S.table.margin,
                  S.table.reconciliation,
                  S.table.date,
                ].map((col) => (
                  <th
                    key={col}
                    scope="col"
                    className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <SkeletonRows />
              ) : data?.data.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-12 text-center text-sm text-muted-foreground"
                  >
                    {S.table.empty}
                  </td>
                </tr>
              ) : (
                data?.data.map((order) => (
                  <tr
                    key={order.id}
                    className="cursor-pointer hover:bg-muted/30 focus-within:bg-muted/30 transition-colors"
                    onClick={() => openDetail(order)}
                  >
                    <td className="px-4 py-3">
                      <button
                        className="flex items-center gap-1 text-sm font-medium text-primary hover:underline focus:outline-hidden focus:ring-2 focus:ring-ring rounded"
                        aria-label={`${S.detail.drawerTitle}: ${order.externalId}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          openDetail(order);
                        }}
                      >
                        {order.externalId}
                        <ChevronRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </button>
                    </td>
                    <td className="px-4 py-3 text-sm text-foreground">
                      {STRINGS.orders.marketplace[order.marketplace as Marketplace] ??
                        order.marketplace}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="px-4 py-3 text-sm tabular-nums text-foreground">
                      {formatCents(order.totalAmountCents)}
                    </td>
                    <td className="px-4 py-3 text-sm tabular-nums text-muted-foreground">
                      {formatCents(order.shippingCostCents)}
                    </td>
                    <td className="px-4 py-3">
                      <OrderMarginBadge
                        marginPercent={order.netMarginPercent}
                        marginCents={order.netMarginCents}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <ReconciliationBadge status={order.reconciliationStatus} />
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      {formatDate(order.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Mobile cards — visible only on small screens */}
      {!isError && (
        <div className="md:hidden flex flex-col gap-3">
          {isLoading
            ? Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" aria-hidden="true" />
              ))
            : data?.data.length === 0
              ? (
                <p className="text-sm text-muted-foreground text-center py-8">{S.table.empty}</p>
              )
              : data?.data.map((order) => (
                  <OrderCardMobile key={order.id} order={order} onOpen={openDetail} />
                ))
          }
        </div>
      )}

      {/* Pagination */}
      {!isError && (
        <div className="mt-4 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {isLoading ? '' : S.table.total(data?.meta.total ?? 0)}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={goPrevious}
              disabled={cursorStack.length === 0 || isLoading}
              aria-label={S.pagination.previous}
            >
              {S.pagination.previous}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={goNext}
              disabled={!data?.meta.nextCursor || isLoading}
              aria-label={S.pagination.next}
            >
              {S.pagination.next}
            </Button>
          </div>
        </div>
      )}

      {/* Order detail drawer */}
      <OrderDetailDrawer order={selectedOrder} open={drawerOpen} onClose={closeDetail} />
    </div>
  );
}
