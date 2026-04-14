import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { STRINGS } from '@/lib/constants/strings';
import type { Order, Marketplace } from '@/hooks/useOrders';
import { OrderFinancialDecomposition } from './OrderFinancialDecomposition';
import { ReconciliationBadge } from './ReconciliationBadge';
import { OrderStatusTimeline } from './OrderStatusTimeline';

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

// ─── Sub-components ──────────────────────────────────────────────────────────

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

// ─── Props ───────────────────────────────────────────────────────────────────

interface Props {
  order: Order | null;
  open: boolean;
  onClose: () => void;
}

// ─── Component ───────────────────────────────────────────────────────────────

export function OrderDetailDrawer({ order, open, onClose }: Props) {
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
          <div className="mt-6 flex flex-col gap-6">
            {/* 1. Identificação */}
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

            {/* 2. Financeiro */}
            {order.financialBreakdown && (
              <section aria-label={S.sectionFinancial}>
                <h3 className="mb-3 text-sm font-semibold text-foreground">{S.sectionFinancial}</h3>
                <OrderFinancialDecomposition
                  breakdown={order.financialBreakdown}
                  netMarginCents={order.netMarginCents}
                  netMarginPercent={order.netMarginPercent}
                />
              </section>
            )}

            {/* 3. Conciliação */}
            {order.reconciliationStatus && (
              <section aria-label={S.sectionReconciliation}>
                <h3 className="mb-3 text-sm font-semibold text-foreground">{S.sectionReconciliation}</h3>
                <ReconciliationBadge status={order.reconciliationStatus} />
              </section>
            )}

            {/* 4. Histórico */}
            {order.statusHistory && order.statusHistory.length > 0 && (
              <section aria-label={S.sectionTimeline}>
                <h3 className="mb-3 text-sm font-semibold text-foreground">{S.sectionTimeline}</h3>
                <OrderStatusTimeline statusHistory={order.statusHistory} />
              </section>
            )}

            {/* 5. Itens */}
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

            {/* 6. Ações */}
            <div className="flex gap-2 pt-4 border-t border-border">
              <Button variant="outline" size="sm" disabled aria-disabled="true">
                {/* TODO(phase-3): link to marketplace */}
                {S.actionViewMarketplace}
              </Button>
              <Button variant="outline" size="sm" disabled aria-disabled="true">
                {/* TODO(phase-3): mark as reviewed */}
                {S.actionMarkReviewed}
              </Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
