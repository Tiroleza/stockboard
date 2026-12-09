import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  CASE_TYPE_ACCENT,
  CASE_TYPE_ICON,
  CASE_TYPE_LABEL,
  MARKETPLACE_LABEL,
  type PendenciaCase,
  type SlaVariant,
} from './mockData';

const SLA_VARIANT_CLASSES: Record<SlaVariant, string> = {
  info: 'bg-muted text-muted-foreground',
  warning: 'bg-amber-100 text-amber-800',
  danger: 'bg-rose-100 text-rose-800',
};

const MARKETPLACE_COLOR: Record<PendenciaCase['marketplace'], string> = {
  MERCADO_LIVRE: 'text-[#e6b800]',
  SHOPEE: 'text-[#ee4d2d]',
};

interface CaseCardProps {
  data: PendenciaCase;
  /** When true, show a colored bar on the left indicating type (used in Layout C). */
  showTypeBar?: boolean;
  /** When true, show a small type tag at top (used in layouts where no tab/section separates types). */
  showTypeTag?: boolean;
}

export function CaseCard({ data, showTypeBar = false, showTypeTag = false }: CaseCardProps) {
  const Icon = CASE_TYPE_ICON[data.type];
  const accent = CASE_TYPE_ACCENT[data.type];

  return (
    <article
      className={cn(
        'relative flex items-start gap-3 rounded-2xl border border-border/50 bg-card p-4 shadow-ambient-sm transition-all hover:shadow-ambient',
        showTypeBar && 'pl-5',
      )}
    >
      {showTypeBar && (
        <span
          aria-hidden="true"
          className={cn('absolute left-0 top-3 bottom-3 w-1 rounded-full', accent.bar)}
        />
      )}

      <div
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
          accent.bg,
          accent.fg,
        )}
        aria-hidden="true"
      >
        <Icon className="h-4 w-4" strokeWidth={2.25} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          {showTypeTag && (
            <span
              className={cn(
                'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                accent.bg,
                accent.fg,
              )}
            >
              {CASE_TYPE_LABEL[data.type]}
            </span>
          )}
          <span className={cn('text-[11px] font-bold uppercase tracking-wider', MARKETPLACE_COLOR[data.marketplace])}>
            {MARKETPLACE_LABEL[data.marketplace]}
          </span>
          <span
            className={cn(
              'ml-auto inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold',
              SLA_VARIANT_CLASSES[data.slaVariant],
            )}
          >
            {data.slaLabel}
          </span>
        </div>

        <h3 className="mt-1 font-manrope text-base font-bold leading-tight text-foreground">
          {data.title}
        </h3>
        <p className="mt-0.5 text-sm text-muted-foreground leading-snug">
          {data.context}
        </p>

        <Link
          to={`/orders?search=${encodeURIComponent(data.orderExternalId ?? '')}&period=90`}
          className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded"
        >
          {data.action}
          <ArrowRight className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
