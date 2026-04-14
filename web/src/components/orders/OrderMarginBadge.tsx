import { STRINGS } from '@/lib/constants/strings';

interface Props {
  marginPercent: number | null;
  marginCents: number | null;
}

function formatCents(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function OrderMarginBadge({ marginPercent, marginCents }: Props) {
  const S = STRINGS.ordersMargin;

  if (marginPercent === null || marginCents === null) {
    return (
      <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium bg-muted text-muted-foreground" title={S.incomplete}>
        {S.incomplete}
      </span>
    );
  }

  // marginPercent is stored as integer 2dp (e.g. 2350 = 23.50%)
  const pct = (marginPercent / 100).toFixed(2);
  const isNegative = marginCents < 0;
  const colorClass = isNegative
    ? 'bg-red-100 text-red-700'
    : 'bg-green-100 text-green-700';

  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium tabular-nums ${colorClass}`}
      title={`${S.tooltipLabel}: ${formatCents(marginCents)}`}
    >
      {isNegative ? '' : '+'}{pct}%
    </span>
  );
}
