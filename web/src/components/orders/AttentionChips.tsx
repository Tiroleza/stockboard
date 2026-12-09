import { useOrdersKpis, type UseOrdersParams } from '@/hooks/useOrders';
import { STRINGS } from '@/lib/constants/strings';

type AttentionKey = keyof typeof STRINGS.ordersAttention;

const ATTENTION_KEYS: AttentionKey[] = [
  'divergences',
  'negativeMargin',
  'stalePending',
  'cancelledLast7d',
  'returnedThisMonth',
];

interface AttentionChipsProps {
  params: UseOrdersParams;
  activePreset: string | undefined;
  onPresetChange: (p: string | undefined) => void;
}

export function AttentionChips({
  params,
  activePreset,
  onPresetChange,
}: AttentionChipsProps) {
  const { data, isLoading } = useOrdersKpis(params);

  return (
    <div
      role="group"
      aria-label="Filtros de atenção"
      className="flex flex-wrap gap-2 mb-4"
    >
      {isLoading
        ? Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              aria-hidden="true"
              className="h-7 w-24 animate-pulse rounded-full bg-muted"
            />
          ))
        : ATTENTION_KEYS.map((key) => {
            const count = data?.data.attention[key] ?? 0;
            const isActive = activePreset === key;

            return (
              <button
                key={key}
                type="button"
                onClick={() => onPresetChange(isActive ? undefined : key)}
                className={[
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors focus:outline-hidden focus:ring-2 focus:ring-ring',
                  isActive
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-muted/80',
                  count === 0 ? 'opacity-50' : '',
                ].join(' ')}
                aria-pressed={isActive}
                aria-label={`${STRINGS.ordersAttention[key]}: ${count}`}
              >
                {STRINGS.ordersAttention[key]}
                <span className="tabular-nums">{count}</span>
              </button>
            );
          })}
    </div>
  );
}
