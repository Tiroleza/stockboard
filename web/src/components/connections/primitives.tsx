import { Line, LineChart, ResponsiveContainer, YAxis } from 'recharts';
import { cn } from '@/lib/utils';
import {
  CIRCUIT_LABEL,
  HEALTH_CLASSES,
  HEALTH_LABEL,
  MARKETPLACE_COLOR,
  MARKETPLACE_LABEL,
  type CircuitState,
  type HealthState,
  type MarketplaceKey,
  type SyncAttempt,
} from './mockData';

// ─── Marketplace logo (reused from MarketplaceToggle) ───────────────────────

function MercadoLivreGlyph({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={className} style={style} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2Zm0 18.5c-4.69 0-8.5-3.81-8.5-8.5S7.31 3.5 12 3.5s8.5 3.81 8.5 8.5-3.81 8.5-8.5 8.5Z"
        fill="currentColor"
      />
      <path
        d="M8.5 14.5c0-1.1.6-2.1 1.5-2.6-.3-.3-.5-.7-.5-1.2 0-.9.7-1.7 1.6-1.7.4 0 .7.1.9.4.3-.2.6-.4.9-.4.9 0 1.6.8 1.6 1.7 0 .5-.2.9-.5 1.2.9.5 1.5 1.5 1.5 2.6"
        stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" fill="none"
      />
    </svg>
  );
}

function ShopeeGlyph({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={className} style={style} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 2.25c-1.97 0-3.57 1.46-3.57 3.27h1.2c0-1.14 1.06-2.07 2.37-2.07s2.37.93 2.37 2.07h1.2c0-1.81-1.6-3.27-3.57-3.27Z" fill="currentColor" />
      <path d="M19.5 6.75h-15A1.5 1.5 0 0 0 3 8.25l1.2 10.5A2.25 2.25 0 0 0 6.44 21h11.12a2.25 2.25 0 0 0 2.24-1.95L21 8.55a1.5 1.5 0 0 0-1.5-1.8Zm-3.32 6.05c-.37 2.47-2.24 4.2-4.18 4.2s-3.81-1.73-4.18-4.2a.6.6 0 0 1 .5-.68.6.6 0 0 1 .68.5c.28 1.87 1.64 3.18 3 3.18s2.72-1.31 3-3.18a.6.6 0 0 1 .68-.5.6.6 0 0 1 .5.68Z" fill="currentColor" />
    </svg>
  );
}

export function MarketplaceLogo({
  marketplace,
  size = 28,
}: {
  marketplace: MarketplaceKey;
  size?: number;
}) {
  const color = MARKETPLACE_COLOR[marketplace];
  const Glyph = marketplace === 'MERCADO_LIVRE' ? MercadoLivreGlyph : ShopeeGlyph;
  return (
    <div
      className="flex items-center justify-center rounded-xl"
      style={{ width: size, height: size, backgroundColor: `${color}18` }}
      aria-label={MARKETPLACE_LABEL[marketplace]}
    >
      <Glyph className="h-[60%] w-[60%]" style={{ color }} />
    </div>
  );
}

// ─── Health badge (Saudável / Instável / Fora do ar) ────────────────────────

export function HealthBadge({
  state,
  size = 'md',
  pulse = true,
}: {
  state: HealthState;
  size?: 'sm' | 'md' | 'lg';
  pulse?: boolean;
}) {
  const c = HEALTH_CLASSES[state];
  const dotSize = size === 'sm' ? 'h-1.5 w-1.5' : size === 'lg' ? 'h-2.5 w-2.5' : 'h-2 w-2';
  const textSize = size === 'sm' ? 'text-[10px]' : size === 'lg' ? 'text-sm' : 'text-xs';
  const pad = size === 'sm' ? 'px-1.5 py-0.5' : size === 'lg' ? 'px-3 py-1' : 'px-2 py-0.5';
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full font-semibold', c.bg, c.text, pad, textSize)}>
      <span className="relative inline-flex">
        <span className={cn('inline-block rounded-full', dotSize, c.dot)} />
        {pulse && state !== 'DOWN' && (
          <span
            aria-hidden="true"
            className={cn('absolute inset-0 rounded-full opacity-60 animate-ping', dotSize, c.dot)}
          />
        )}
      </span>
      {HEALTH_LABEL[state]}
    </span>
  );
}

// ─── Sparkline — 24h sync attempts ──────────────────────────────────────────
// Drawn as mini bars so you can read ok/fail at a glance, not as line.

export function SyncSparkBars({
  attempts,
  heightPx = 32,
}: {
  attempts: SyncAttempt[];
  heightPx?: number;
}) {
  return (
    <div
      className="flex items-end gap-[2px]"
      style={{ height: heightPx }}
      role="img"
      aria-label={`Histórico de sincronização nas últimas 24 horas: ${attempts.filter((a) => a.ok).length} sucessos, ${attempts.filter((a) => !a.ok).length} falhas`}
    >
      {attempts.map((a, i) => (
        <div
          key={i}
          className={cn(
            'w-[3px] flex-1 rounded-sm',
            a.ok ? 'bg-emerald-400/80' : 'bg-rose-400/85',
          )}
          style={{
            height: `${Math.max(10, (a.durationMs / 6000) * 100)}%`,
            minHeight: 3,
          }}
          title={`${a.minutesAgo}min atrás — ${a.ok ? 'ok' : 'falhou'} — ${(a.durationMs / 1000).toFixed(1)}s`}
        />
      ))}
    </div>
  );
}

// ─── Ingestion line (14d orders) ────────────────────────────────────────────

export function IngestSparkline({
  data,
  color,
  heightPx = 52,
}: {
  data: { date: string; orders: number }[];
  color: string;
  heightPx?: number;
}) {
  return (
    <div style={{ height: heightPx }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 4, bottom: 4, left: 0, right: 0 }}>
          <YAxis hide domain={[0, 'dataMax + 4']} />
          <Line
            type="monotone"
            dataKey="orders"
            stroke={color}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// ─── Circuit breaker indicator ──────────────────────────────────────────────

export function BreakerDot({ state }: { state: CircuitState }) {
  const color =
    state === 'CLOSED' ? 'bg-emerald-500'
    : state === 'HALF_OPEN' ? 'bg-amber-500'
    : 'bg-rose-500';
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
      <span className={cn('inline-block h-1.5 w-1.5 rounded-full', color)} aria-hidden="true" />
      {CIRCUIT_LABEL[state]}
    </span>
  );
}

// ─── Rate limit bar ─────────────────────────────────────────────────────────

export function RateLimitBar({ percent }: { percent: number }) {
  const tone =
    percent >= 60 ? 'bg-emerald-500'
    : percent >= 25 ? 'bg-amber-500'
    : 'bg-rose-500';
  return (
    <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
      <div
        className={cn('h-full rounded-full transition-all', tone)}
        style={{ width: `${Math.max(3, Math.min(100, percent))}%` }}
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      />
    </div>
  );
}

// ─── Stat block (reused label/value/hint pattern) ───────────────────────────

export function StatBlock({
  label,
  value,
  hint,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col">
      <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      <span className="mt-0.5 font-manrope text-sm font-bold text-foreground tabular-nums">{value}</span>
      {hint && <span className="mt-0.5 text-[11px] text-muted-foreground">{hint}</span>}
    </div>
  );
}
