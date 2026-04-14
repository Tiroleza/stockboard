import { STRINGS } from '@/lib/constants/strings';
import type { Order } from '@/hooks/useOrders';

interface Props {
  breakdown: Order['financialBreakdown'];
  netMarginCents: number | null;
  netMarginPercent: number | null;
}

function formatCents(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

interface DecompositionRowProps {
  label: string;
  value: string;
  deducted?: boolean;
  muted?: boolean;
  colorClass?: string;
}

function DecompositionRow({ label, value, deducted = false, muted = false, colorClass }: DecompositionRowProps) {
  const valueClass = colorClass
    ? colorClass
    : muted
      ? 'text-muted-foreground'
      : 'text-foreground';

  return (
    <div className="flex items-center justify-between text-sm">
      <span className={muted ? 'text-muted-foreground' : 'text-foreground'}>{label}</span>
      <span className={`tabular-nums ${valueClass}`}>
        {deducted ? '−\u00a0' : ''}{value}
      </span>
    </div>
  );
}

export function OrderFinancialDecomposition({ breakdown, netMarginCents, netMarginPercent }: Props) {
  const S = STRINGS.ordersDecomposition;

  if (!breakdown) return null;

  const marginColor =
    netMarginCents === null
      ? 'text-muted-foreground'
      : netMarginCents >= 0
        ? 'text-green-700 dark:text-green-400'
        : 'text-red-600 dark:text-red-400';

  const marginLabel =
    netMarginCents === null
      ? '—'
      : `${formatCents(netMarginCents)}${netMarginPercent !== null ? ` (${(netMarginPercent / 100).toFixed(2)}%)` : ''}`;

  return (
    <div className="flex flex-col gap-2">
      <DecompositionRow
        label={S.grossRevenue}
        value={formatCents(breakdown.grossRevenueCents)}
      />
      <DecompositionRow
        label={S.marketplaceFee}
        value={formatCents(breakdown.marketplaceFeeCents)}
        deducted
        colorClass="text-red-600 dark:text-red-400"
      />
      <DecompositionRow
        label={S.shipping}
        value={formatCents(breakdown.shippingCents)}
        deducted
        muted
      />
      <DecompositionRow
        label={S.otherFees}
        value={formatCents(breakdown.otherFeesCents)}
        deducted
        muted
      />

      {breakdown.productCostCents === null ? (
        <div className="flex flex-col gap-1.5 rounded-md border border-yellow-300 bg-yellow-50 px-3 py-2 dark:border-yellow-700 dark:bg-yellow-950">
          <p className="text-xs font-medium text-yellow-800 dark:text-yellow-300">{S.costMissing}</p>
          <button
            disabled
            className="w-fit rounded px-2 py-0.5 text-xs text-muted-foreground underline-offset-2 opacity-50 cursor-not-allowed"
            aria-disabled="true"
          >
            {/* TODO(phase-3): open cost input flow */}
            {S.informCost}
          </button>
        </div>
      ) : (
        <DecompositionRow
          label={S.productCost}
          value={formatCents(breakdown.productCostCents)}
          deducted
          muted
        />
      )}

      <hr className="border-border" />

      <div className="flex items-center justify-between text-sm font-semibold">
        <span className="text-foreground">{S.netMargin}</span>
        <span className={`tabular-nums ${marginColor}`}>{marginLabel}</span>
      </div>
    </div>
  );
}
