import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useReconciliation, type ReconciliationStatus } from '@/hooks/useReconciliation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useTopbarStore } from '@/stores/topbar.store';
import { STRINGS } from '@/lib/constants/strings';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatBRL(cents: number | null): string {
  if (cents === null) return STRINGS.reconciliation.nullValue;
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function truncateId(id: string | null): string {
  if (!id) return STRINGS.reconciliation.nullValue;
  return id.length > 8 ? `${id.slice(0, 8)}…` : id;
}

// ---------------------------------------------------------------------------
// Status badge
// ---------------------------------------------------------------------------

const STATUS_BADGE_CLASSES: Record<ReconciliationStatus, string> = {
  MATCHED: 'bg-green-100 text-green-800',
  UNMATCHED_SALE: 'bg-yellow-100 text-yellow-800',
  UNMATCHED_PAYMENT: 'bg-orange-100 text-orange-800',
  AMOUNT_MISMATCH: 'bg-red-100 text-red-800',
};

function StatusBadge({ status }: { status: ReconciliationStatus }) {
  const label = STRINGS.reconciliation.statusLabels[status];
  const cls = STATUS_BADGE_CLASSES[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}
    >
      {label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Skeleton primitives
// ---------------------------------------------------------------------------

function SkeletonBlock({ className }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded bg-muted ${className ?? ''}`}
      aria-hidden="true"
    />
  );
}

function SummaryCardSkeleton() {
  return (
    <Card>
      <CardHeader className="pb-2">
        <SkeletonBlock className="h-4 w-32" />
      </CardHeader>
      <CardContent>
        <SkeletonBlock className="h-8 w-20" />
        <SkeletonBlock className="mt-1 h-3 w-24" />
      </CardContent>
    </Card>
  );
}

function TableSkeleton() {
  return (
    <div className="space-y-2" aria-label={STRINGS.reconciliation.loadingLabel}>
      {Array.from({ length: 6 }).map((_, i) => (
        <SkeletonBlock key={i} className="h-10 w-full" />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Summary cards
// ---------------------------------------------------------------------------

interface SummaryCardProps {
  title: string;
  value: string;
  accent?: string;
  subtitle?: string;
}

function SummaryCard({ title, value, accent, subtitle }: SummaryCardProps) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className={`font-manrope text-2xl font-bold tabular-nums ${accent ?? 'text-foreground'}`}>{value}</p>
        {subtitle && <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

export default function ReconciliationPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const marketplace = searchParams.get('marketplace') ?? '';
  const status = searchParams.get('status') ?? '';

  function handleMarketplaceChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const next = new URLSearchParams(searchParams);
    if (e.target.value) {
      next.set('marketplace', e.target.value);
    } else {
      next.delete('marketplace');
    }
    setSearchParams(next, { replace: true });
  }

  function handleStatusChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const next = new URLSearchParams(searchParams);
    if (e.target.value) {
      next.set('status', e.target.value);
    } else {
      next.delete('status');
    }
    setSearchParams(next, { replace: true });
  }

  const { data, isLoading, isError, refetch } = useReconciliation({
    marketplace: marketplace || undefined,
    status: status || undefined,
  });

  const summary = data?.meta.summary;
  const items = data?.data ?? [];

  const setExportConfig = useTopbarStore((s) => s.setExportConfig);

  useEffect(() => {
    if (!items.length) {
      setExportConfig(null);
      return;
    }
    setExportConfig({
      data: items.map((item) => ({
        orderId: item.orderId ?? STRINGS.reconciliation.nullValue,
        paymentId: item.paymentId ?? STRINGS.reconciliation.nullValue,
        status: STRINGS.reconciliation.statusLabels[item.status],
        orderAmount: formatBRL(item.orderAmountCents),
        paymentAmount: formatBRL(item.paymentAmountCents),
        diff: item.diffCents !== null ? formatBRL(item.diffCents) : STRINGS.reconciliation.nullValue,
      })),
      columns: STRINGS.reconciliation.table.columns.map((col) => ({
        key: col.key,
        label: col.label,
      })),
      filenameBase: 'reconciliacao-stockboard',
      title: STRINGS.reconciliation.title,
      merchantName: 'StockBoard',
      marketplace: marketplace || undefined,
    });
    return () => setExportConfig(null);
  }, [items, marketplace]); // eslint-disable-line react-hooks/exhaustive-deps

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  return (
    <div className="p-4 md:p-6 space-y-6">
      {/* Page header */}
      <div>
        <h1 className="font-manrope text-3xl font-bold tracking-tight text-foreground">
          {STRINGS.reconciliation.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {STRINGS.reconciliation.subtitle}
        </p>
      </div>

      {/* Summary cards */}
      <section aria-label={STRINGS.reconciliation.summaryLabel}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {isLoading ? (
            <>
              <SummaryCardSkeleton />
              <SummaryCardSkeleton />
              <SummaryCardSkeleton />
              <SummaryCardSkeleton />
              <SummaryCardSkeleton />
            </>
          ) : (
            <>
              <SummaryCard
                title={STRINGS.reconciliation.statusLabels.MATCHED}
                value={String(summary?.matched ?? 0)}
                accent="text-green-700"
                subtitle={STRINGS.reconciliation.cards.matchedSubtitle}
              />
              <SummaryCard
                title={STRINGS.reconciliation.statusLabels.UNMATCHED_SALE}
                value={String(summary?.unmatchedSale ?? 0)}
                accent="text-yellow-700"
                subtitle={STRINGS.reconciliation.cards.unmatchedSaleSubtitle}
              />
              <SummaryCard
                title={STRINGS.reconciliation.statusLabels.UNMATCHED_PAYMENT}
                value={String(summary?.unmatchedPayment ?? 0)}
                accent="text-orange-700"
                subtitle={STRINGS.reconciliation.cards.unmatchedPaymentSubtitle}
              />
              <SummaryCard
                title={STRINGS.reconciliation.statusLabels.AMOUNT_MISMATCH}
                value={String(summary?.amountMismatch ?? 0)}
                accent="text-red-700"
                subtitle={STRINGS.reconciliation.cards.amountMismatchSubtitle}
              />
              <SummaryCard
                title={STRINGS.reconciliation.cards.totalDivergent}
                value={formatBRL(summary?.totalDivergentAmountCents ?? 0)}
                accent="text-destructive"
                subtitle={STRINGS.reconciliation.cards.totalDivergentSubtitle}
              />
            </>
          )}
        </div>
      </section>

      {/* Filters */}
      <section
        aria-label={STRINGS.reconciliation.filtersLabel}
        className="flex flex-col gap-3 sm:flex-row sm:items-center"
      >
        <div className="flex flex-col gap-1">
          <label
            htmlFor="filter-marketplace"
            className="text-xs font-medium text-muted-foreground"
          >
            {STRINGS.reconciliation.filters.marketplaceLabel}
          </label>
          <select
            id="filter-marketplace"
            value={marketplace}
            onChange={handleMarketplaceChange}
            className="rounded-lg border border-border/40 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="">{STRINGS.reconciliation.filters.allMarketplaces}</option>
            <option value="MERCADO_LIVRE">
              {STRINGS.reconciliation.filters.mercadoLivre}
            </option>
            <option value="SHOPEE">{STRINGS.reconciliation.filters.shopee}</option>
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor="filter-status"
            className="text-xs font-medium text-muted-foreground"
          >
            {STRINGS.reconciliation.filters.statusLabel}
          </label>
          <select
            id="filter-status"
            value={status}
            onChange={handleStatusChange}
            className="rounded-lg border border-border/40 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="">{STRINGS.reconciliation.filters.allStatuses}</option>
            <option value="MATCHED">{STRINGS.reconciliation.filters.matched}</option>
            <option value="UNMATCHED_SALE">
              {STRINGS.reconciliation.filters.unmatchedSale}
            </option>
            <option value="UNMATCHED_PAYMENT">
              {STRINGS.reconciliation.filters.unmatchedPayment}
            </option>
            <option value="AMOUNT_MISMATCH">
              {STRINGS.reconciliation.filters.amountMismatch}
            </option>
          </select>
        </div>
      </section>

      {/* Table area */}
      <section aria-label={STRINGS.reconciliation.tableLabel}>
        {isLoading ? (
          <TableSkeleton />
        ) : isError ? (
          <div
            role="alert"
            className="flex flex-col items-center gap-4 rounded-lg border border-destructive/30 bg-destructive/5 p-8 text-center"
          >
            <p className="text-sm font-medium text-destructive">
              {STRINGS.reconciliation.error.title}
            </p>
            <p className="text-sm text-muted-foreground">
              {STRINGS.reconciliation.error.description}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
            >
              {STRINGS.errors.retry}
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl bg-card p-8 text-center shadow-ambient">
            <p className="text-sm text-muted-foreground">
              {STRINGS.reconciliation.empty}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl bg-card shadow-ambient">
            <table className="w-full min-w-[700px] text-sm">
              <thead className="bg-muted/50">
                <tr>
                  {STRINGS.reconciliation.table.columns.map((col) => (
                    <th
                      key={col.key}
                      scope="col"
                      className="whitespace-nowrap px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground"
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-card">
                {items.map((item, idx) => (
                  <tr
                    key={idx}
                    className="transition-colors hover:bg-muted/40"
                  >
                    <td
                      className="whitespace-nowrap px-4 py-3 font-mono text-xs text-foreground"
                      title={item.orderId ?? undefined}
                    >
                      {truncateId(item.orderId)}
                    </td>
                    <td
                      className="whitespace-nowrap px-4 py-3 font-mono text-xs text-foreground"
                      title={item.paymentId ?? undefined}
                    >
                      {truncateId(item.paymentId)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-foreground">
                      {formatBRL(item.orderAmountCents)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-foreground">
                      {formatBRL(item.paymentAmountCents)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                      {item.diffCents !== null ? (
                        <span className="font-medium text-destructive">
                          {formatBRL(item.diffCents)}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">
                          {STRINGS.reconciliation.nullValue}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
