import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, ChevronRight } from 'lucide-react';
import { useOrders, type Order, type Marketplace, type OrderStatus } from '@/hooks/useOrders';
import { STRINGS } from '@/lib/constants/strings';
import { Button } from '@/components/ui/button';
import { ExportButtons } from '@/components/ExportButtons';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';

// ─── Helpers ────────────────────────────────────────────────────────────────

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

// ─── Status badge ────────────────────────────────────────────────────────────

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

// ─── Skeleton rows ───────────────────────────────────────────────────────────

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 8 }).map((_, i) => (
        <tr key={i} aria-hidden="true">
          {Array.from({ length: 6 }).map((__, j) => (
            <td key={j} className="px-4 py-3">
              <div className="h-4 w-full animate-pulse rounded bg-muted" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

// ─── Error state ─────────────────────────────────────────────────────────────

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

// ─── Detail drawer ───────────────────────────────────────────────────────────

interface DetailField {
  label: string;
  value: string;
}

function DetailRow({ label, value }: DetailField) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <span className="text-sm text-foreground">{value}</span>
    </div>
  );
}

function OrderDetailDrawer({
  order,
  open,
  onClose,
}: {
  order: Order | null;
  open: boolean;
  onClose: () => void;
}) {
  const S = STRINGS.orders.detail;

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="right" className="w-[min(90vw,28rem)] overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{S.drawerTitle}</SheetTitle>
          {order && (
            <SheetDescription>
              {STRINGS.orders.marketplace[order.marketplace as Marketplace] ?? order.marketplace}
            </SheetDescription>
          )}
        </SheetHeader>

        {order && (
          <div className="mt-6 flex flex-col gap-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <DetailRow label={S.id} value={order.id} />
              <DetailRow label={S.externalId} value={order.externalId} />
              <DetailRow
                label={S.marketplace}
                value={
                  STRINGS.orders.marketplace[order.marketplace as Marketplace] ?? order.marketplace
                }
              />
              <DetailRow
                label={S.status}
                value={STRINGS.orders.status[order.status] ?? order.status}
              />
              <DetailRow label={S.totalAmount} value={formatCents(order.totalAmountCents)} />
              <DetailRow label={S.shippingCost} value={formatCents(order.shippingCostCents)} />
              <DetailRow label={S.createdAt} value={formatDate(order.createdAt)} />
              <DetailRow label={S.updatedAt} value={formatDate(order.updatedAt)} />
            </div>

            {order.items && order.items.length > 0 && (
              <section aria-label={S.items}>
                <h3 className="mb-3 text-sm font-semibold text-foreground">{S.items}</h3>
                <div className="flex flex-col gap-2">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-md border border-border bg-muted/40 p-3"
                    >
                      <p className="text-sm font-medium text-foreground">{item.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {S.itemQuantity} {item.quantity} &middot; {S.itemUnitPrice}{' '}
                        {formatCents(item.unitPriceCents)}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

// ─── Filter select ───────────────────────────────────────────────────────────

interface NativeSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
}

function NativeSelect({ label, id, ...props }: NativeSelectProps) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        {label}
      </label>
      <select
        id={id}
        {...props}
        className="h-9 rounded-lg border border-border/40 bg-background px-3 py-1 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {props.children}
      </select>
    </div>
  );
}

// ─── Main page ───────────────────────────────────────────────────────────────

const MARKETPLACES: { value: string; label: string }[] = [
  { value: '', label: STRINGS.orders.filters.allMarketplaces },
  { value: 'MERCADO_LIVRE', label: STRINGS.orders.marketplace.MERCADO_LIVRE },
  { value: 'SHOPEE', label: STRINGS.orders.marketplace.SHOPEE },
];

const STATUSES: { value: string; label: string }[] = [
  { value: '', label: STRINGS.orders.filters.allStatuses },
  { value: 'PENDING', label: STRINGS.orders.status.PENDING },
  { value: 'PAID', label: STRINGS.orders.status.PAID },
  { value: 'SHIPPED', label: STRINGS.orders.status.SHIPPED },
  { value: 'DELIVERED', label: STRINGS.orders.status.DELIVERED },
  { value: 'CANCELLED', label: STRINGS.orders.status.CANCELLED },
  { value: 'RETURNED', label: STRINGS.orders.status.RETURNED },
];

export default function OrdersPage() {
  const S = STRINGS.orders;
  const [searchParams, setSearchParams] = useSearchParams();

  // Filters come from URL params (ADR-008)
  const marketplace = searchParams.get('marketplace') ?? '';
  const status = searchParams.get('status') ?? '';
  const cursor = searchParams.get('cursor') ?? undefined;

  // Cursor history stack so we can go back (kept in local state — not URL)
  const [cursorStack, setCursorStack] = useState<string[]>([]);

  const { data, isLoading, isError, refetch } = useOrders({
    marketplace: marketplace || undefined,
    status: status || undefined,
    cursor,
    limit: 20,
  });

  // ── Filter handlers ──────────────────────────────────────────────────────

  function setFilter(key: 'marketplace' | 'status', value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    // Reset cursor whenever filters change
    next.delete('cursor');
    setCursorStack([]);
    setSearchParams(next);
  }

  // ── Pagination handlers ──────────────────────────────────────────────────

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

  // ── Detail drawer state ──────────────────────────────────────────────────

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  function openDetail(order: Order) {
    setSelectedOrder(order);
    setDrawerOpen(true);
  }

  function closeDetail() {
    setDrawerOpen(false);
  }

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      {/* Page header */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-manrope text-3xl font-bold tracking-tight text-foreground">{S.pageTitle}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{S.pageSubtitle}</p>
        </div>
        {data?.data && data.data.length > 0 && (
          <ExportButtons
            data={data.data.map((o) => ({
              externalId: o.externalId,
              marketplace:
                STRINGS.orders.marketplace[o.marketplace as Marketplace] ?? o.marketplace,
              status: STRINGS.orders.status[o.status] ?? o.status,
              totalAmount: formatCents(o.totalAmountCents),
              shippingCost: formatCents(o.shippingCostCents),
              date: formatDate(o.createdAt),
            }))}
            columns={[
              { key: 'externalId', label: S.table.externalId },
              { key: 'marketplace', label: S.table.marketplace },
              { key: 'status', label: S.table.status },
              { key: 'totalAmount', label: S.table.totalAmount },
              { key: 'shippingCost', label: S.table.shippingCost },
              { key: 'date', label: S.table.date },
            ]}
            filenameBase="pedidos-stockboard"
            title={S.pageTitle}
            merchantName="StockBoard"
          />
        )}
      </div>

      {/* Filters */}
      <div
        className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end"
        role="search"
        aria-label={S.filters.label}
      >
        <NativeSelect
          id="filter-marketplace"
          label={S.filters.marketplace}
          value={marketplace}
          onChange={(e) => setFilter('marketplace', e.target.value)}
        >
          {MARKETPLACES.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </NativeSelect>

        <NativeSelect
          id="filter-status"
          label={S.filters.status}
          value={status}
          onChange={(e) => setFilter('status', e.target.value)}
        >
          {STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </NativeSelect>
      </div>

      {/* Error state */}
      {isError && <ErrorState onRetry={() => refetch()} />}

      {/* Table — responsive via overflow-x-auto on mobile */}
      {!isError && (
        <div className="overflow-x-auto rounded-xl bg-card shadow-ambient">
          <table className="min-w-full divide-y divide-border" aria-label={S.pageTitle}>
            <thead className="bg-muted/40">
              <tr>
                {[
                  S.table.externalId,
                  S.table.marketplace,
                  S.table.status,
                  S.table.totalAmount,
                  S.table.shippingCost,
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
                    colSpan={6}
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
                        className="flex items-center gap-1 text-sm font-medium text-primary hover:underline focus:outline-none focus:ring-2 focus:ring-ring rounded"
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
