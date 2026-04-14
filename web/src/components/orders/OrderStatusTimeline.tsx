import { STRINGS } from '@/lib/constants/strings';
import type { Order, OrderStatus } from '@/hooks/useOrders';

interface Props {
  statusHistory: Order['statusHistory'];
}

export function OrderStatusTimeline({ statusHistory }: Props) {
  if (!statusHistory || statusHistory.length === 0) return null;

  return (
    <ol className="relative flex flex-col gap-4 pl-5">
      {statusHistory.map((event, index) => {
        const label =
          STRINGS.ordersTimeline[event.status as OrderStatus] ?? event.status;
        const timestamp = new Date(event.at).toLocaleString('pt-BR');
        const isLast = index === statusHistory.length - 1;

        return (
          <li key={`${event.status}-${event.at}`} className="relative flex flex-col gap-0.5">
            {/* Vertical connector line */}
            {!isLast && (
              <span
                className="absolute left-[-0.875rem] top-3 h-full w-px bg-border"
                aria-hidden="true"
              />
            )}
            {/* Dot */}
            <span
              className="absolute left-[-1.125rem] top-1 h-2 w-2 rounded-full bg-primary"
              aria-hidden="true"
            />
            <span className="text-sm font-medium text-foreground">{label}</span>
            <span className="text-xs text-muted-foreground">{timestamp}</span>
          </li>
        );
      })}
    </ol>
  );
}
