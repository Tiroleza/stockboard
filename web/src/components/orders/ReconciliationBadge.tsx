import { STRINGS } from '@/lib/constants/strings';

type ReconciliationStatus = 'MATCHED' | 'UNMATCHED_SALE' | 'UNMATCHED_PAYMENT' | 'AMOUNT_MISMATCH' | null;

interface Props {
  status: ReconciliationStatus;
  diffCents?: number | null; // shown when AMOUNT_MISMATCH
}

function formatCents(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

const STATUS_CLASSES: Record<string, string> = {
  MATCHED: 'bg-green-100 text-green-700',
  UNMATCHED_SALE: 'bg-orange-100 text-orange-700',
  UNMATCHED_PAYMENT: 'bg-blue-100 text-blue-700',
  AMOUNT_MISMATCH: 'bg-red-100 text-red-700',
};

export function ReconciliationBadge({ status, diffCents }: Props) {
  const S = STRINGS.ordersReconciliation;

  if (!status) {
    return (
      <span className="text-xs text-muted-foreground">{S.none}</span>
    );
  }

  const label = S[status];
  const colorClass = STATUS_CLASSES[status] ?? 'bg-muted text-muted-foreground';
  const tooltip = status === 'AMOUNT_MISMATCH' && diffCents != null
    ? `${label} — ${formatCents(Math.abs(diffCents))}`
    : label;

  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${colorClass}`}
      title={tooltip}
    >
      {label}
    </span>
  );
}
