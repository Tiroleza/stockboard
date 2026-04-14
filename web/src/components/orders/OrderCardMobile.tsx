import { STRINGS } from '@/lib/constants/strings';
import type { Order, Marketplace, OrderStatus } from '@/hooks/useOrders';
import { OrderMarginBadge } from './OrderMarginBadge';
import { ReconciliationBadge } from './ReconciliationBadge';

// ─── Helpers ────────────────────────────────────────────────────────────────

function formatCents(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

// ─── Status badge (local) ────────────────────────────────────────────────────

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

// ─── Props ───────────────────────────────────────────────────────────────────

interface Props {
  order: Order;
  onOpen: (order: Order) => void;
}

// ─── Component ───────────────────────────────────────────────────────────────

export function OrderCardMobile({ order, onOpen }: Props) {
  const marketplaceLabel =
    STRINGS.orders.marketplace[order.marketplace as Marketplace] ?? order.marketplace;

  return (
    <button
      type="button"
      className="w-full cursor-pointer rounded-xl border border-border bg-card p-4 text-left hover:bg-muted/30 focus:outline-none focus:ring-2 focus:ring-ring transition-colors"
      onClick={() => onOpen(order)}
      aria-label={`${STRINGS.orders.detail.drawerTitle}: ${order.externalId}`}
    >
      {/* Line 1: external ID + status badge */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-foreground truncate">{order.externalId}</span>
        <StatusBadge status={order.status} />
      </div>

      {/* Line 2: marketplace + date */}
      <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
        <span>{marketplaceLabel}</span>
        <span aria-hidden="true">&middot;</span>
        <span>{formatDate(order.createdAt)}</span>
      </div>

      {/* Line 3: total amount + margin badge */}
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-sm tabular-nums text-foreground">
          {formatCents(order.totalAmountCents)}
        </span>
        <OrderMarginBadge
          marginPercent={order.netMarginPercent}
          marginCents={order.netMarginCents}
        />
      </div>

      {/* Line 4: reconciliation badge */}
      <div className="mt-2">
        <ReconciliationBadge status={order.reconciliationStatus} />
      </div>
    </button>
  );
}
