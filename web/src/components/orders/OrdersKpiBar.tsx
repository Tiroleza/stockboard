import type { ReactNode } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { useOrdersKpis, type UseOrdersParams } from '@/hooks/useOrders';
import { STRINGS } from '@/lib/constants/strings';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatPercent(int2dp: number): string {
  return `${(int2dp / 100).toFixed(1).replace('.', ',')}%`;
}

// ---------------------------------------------------------------------------
// Skeletons matching card heights
// ---------------------------------------------------------------------------

function SkeletonOuter({ className }: { className?: string }) {
  return (
    <Card className={className}>
      <CardContent className="p-5 flex flex-col items-center justify-between h-full">
        <div className="h-3 w-16 animate-pulse rounded bg-muted" />
        <div className="mt-2 h-10 w-28 animate-pulse rounded bg-muted" />
        <div className="mt-2 h-2.5 w-20 animate-pulse rounded bg-muted" />
      </CardContent>
    </Card>
  );
}

function SkeletonInner({ className }: { className?: string }) {
  return (
    <Card className={className}>
      <CardContent className="p-5 flex flex-col items-center justify-between h-full">
        <div className="h-3 w-14 animate-pulse rounded bg-muted" />
        <div className="mt-2 h-10 w-28 animate-pulse rounded bg-muted" />
        <div className="mt-1.5 h-2.5 w-16 animate-pulse rounded bg-muted" />
      </CardContent>
    </Card>
  );
}

function SkeletonCenter({ className }: { className?: string }) {
  return (
    <Card className={className}>
      <CardContent className="p-5 flex flex-col items-center justify-center h-full">
        <div className="h-3.5 w-20 animate-pulse rounded bg-muted" />
        <div className="mt-3 h-12 w-40 animate-pulse rounded bg-muted" />
        <div className="mt-2 h-2.5 w-28 animate-pulse rounded bg-muted" />
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Card heights — staircase: outer(140) < inner(152) < center(168)
// ---------------------------------------------------------------------------

const H_OUTER = 'h-[140px]';
const H_INNER = 'h-[152px]';
const H_CENTER = 'h-[168px]';

interface KpiCardProps {
  label: string;
  description: string;
  value: ReactNode;
  secondary?: ReactNode;
  className?: string;
  center?: boolean;
}

function KpiCard({ label, description, value, secondary, className, center }: KpiCardProps) {
  return (
    <Card className={className}>
      <CardContent className={`flex flex-col items-center justify-between text-center h-full ${center ? 'p-5' : 'p-5'}`}>
        <p className={`font-semibold uppercase tracking-wider text-muted-foreground ${center ? 'text-xs' : 'text-[11px]'}`}>
          {label}
        </p>
        <div>
          <p className={`font-manrope font-extrabold tabular-nums tracking-tight ${center ? 'text-[2.25rem] md:text-[2.5rem]' : 'text-[1.85rem] md:text-[2rem]'}`}>
            {value}
          </p>
          {secondary != null && (
            <p className="text-[11px] text-muted-foreground tabular-nums mt-0.5">{secondary}</p>
          )}
        </div>
        <p className={`text-muted-foreground/70 leading-tight ${center ? 'text-[11px]' : 'text-[10px]'}`}>
          {description}
        </p>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Props & Component
// ---------------------------------------------------------------------------

export interface OrdersKpiBarProps {
  params: UseOrdersParams;
}

export function OrdersKpiBar({ params }: OrdersKpiBarProps) {
  const S = STRINGS.ordersKpiBar;
  const { data, isLoading } = useOrdersKpis(params);

  if (isLoading || !data) {
    return (
      <section aria-label="KPIs de pedidos" className="mb-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 sm:[grid-template-columns:1fr_1fr_1.4fr_1fr_1fr] items-end">
          <SkeletonOuter className={H_OUTER} />
          <SkeletonInner className={H_INNER} />
          <SkeletonCenter className={`${H_CENTER} col-span-2 sm:col-span-1`} />
          <SkeletonInner className={H_INNER} />
          <SkeletonOuter className={H_OUTER} />
        </div>
      </section>
    );
  }

  const kpis = data.data;

  // Order count — primary color (meaningful volume)
  const orderCountValue = (
    <span className="text-primary">{kpis.orderCount.toLocaleString('pt-BR')}</span>
  );

  // Average ticket — blue tone
  const ticketValue = (
    <span className="text-blue-700 dark:text-blue-400">{formatBRL(kpis.averageTicketCents)}</span>
  );

  // Revenue — primary green (hero)
  const revenueValue = (
    <span className="text-primary">{formatBRL(kpis.grossRevenueCents)}</span>
  );

  // Margin — green positive, red negative
  let marginValue: ReactNode;
  if (kpis.averageMarginPercent === null) {
    marginValue = <span className="text-muted-foreground">{S.marginIncomplete}</span>;
  } else if (kpis.averageMarginPercent < 0) {
    marginValue = <span className="text-red-600 dark:text-red-400">{formatPercent(kpis.averageMarginPercent)}</span>;
  } else {
    marginValue = <span className="text-green-700 dark:text-green-400">{formatPercent(kpis.averageMarginPercent)}</span>;
  }
  const marginSecondary = kpis.netProfitCents !== null ? formatBRL(kpis.netProfitCents) : undefined;

  // Cancellation rate — yellow warning above 5%, green when low
  let cancellationValue: ReactNode;
  if (kpis.cancellationRate > 500) {
    cancellationValue = <span className="text-yellow-600 dark:text-yellow-400">{formatPercent(kpis.cancellationRate)}</span>;
  } else if (kpis.cancellationRate > 0) {
    cancellationValue = <span className="text-orange-600 dark:text-orange-400">{formatPercent(kpis.cancellationRate)}</span>;
  } else {
    cancellationValue = <span className="text-green-700 dark:text-green-400">{formatPercent(kpis.cancellationRate)}</span>;
  }

  return (
    <section aria-label="KPIs de pedidos" className="mb-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 sm:[grid-template-columns:1fr_1fr_1.4fr_1fr_1fr] items-end">
        <KpiCard
          className={H_OUTER}
          label={S.orderCount}
          description={S.orderCountDesc}
          value={orderCountValue}
        />
        <KpiCard
          className={H_INNER}
          label={S.averageTicket}
          description={S.averageTicketDesc}
          value={ticketValue}
        />
        <KpiCard
          className={`${H_CENTER} col-span-2 sm:col-span-1`}
          label={S.grossRevenue}
          description={S.grossRevenueDesc}
          value={revenueValue}
          center
        />
        <KpiCard
          className={H_INNER}
          label={S.netMargin}
          description={S.netMarginDesc}
          value={marginValue}
          secondary={marginSecondary}
        />
        <KpiCard
          className={H_OUTER}
          label={S.cancellationRate}
          description={S.cancellationRateDesc}
          value={cancellationValue}
        />
      </div>
    </section>
  );
}
