import { useState } from 'react';
import { ChevronRight, RefreshCw, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  CONNECTIONS_MOCK,
  MARKETPLACE_COLOR,
  MARKETPLACE_LABEL,
  formatDuration,
  formatRelative,
  formatTokenCountdown,
  type ConnectionMock,
  type HealthState,
} from './mockData';
import {
  HealthBadge,
  IngestSparkline,
  MarketplaceLogo,
  RateLimitBar,
  StatBlock,
  SyncSparkBars,
} from './primitives';

// ─── Overall state resolver (worst-of) ──────────────────────────────────────

function worstOf(conns: ConnectionMock[]): HealthState {
  if (conns.some((c) => c.health === 'DOWN')) return 'DOWN';
  if (conns.some((c) => c.health === 'DEGRADED')) return 'DEGRADED';
  return 'HEALTHY';
}

function statePhrase(state: HealthState): string {
  if (state === 'HEALTHY') return 'Tudo sincronizando normalmente';
  if (state === 'DEGRADED') return 'Um dos canais está instável';
  return 'Sincronização interrompida';
}

// ─── Hero ───────────────────────────────────────────────────────────────────

function PulseHero({ state }: { state: HealthState }) {
  const ring =
    state === 'HEALTHY' ? 'ring-emerald-500/40'
    : state === 'DEGRADED' ? 'ring-amber-500/40'
    : 'ring-rose-500/40';

  const core =
    state === 'HEALTHY' ? 'bg-emerald-500'
    : state === 'DEGRADED' ? 'bg-amber-500'
    : 'bg-rose-500';

  return (
    <section className="rounded-2xl border border-border/50 bg-card p-6 shadow-ambient-sm">
      <div className="flex items-center gap-5">
        {/* Pulse indicator */}
        <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
          <span className={cn('absolute inset-0 rounded-full ring-8', ring)} />
          {state !== 'DOWN' && (
            <span className={cn('absolute inset-0 rounded-full opacity-40 animate-ping', core)} />
          )}
          <span className={cn('relative h-5 w-5 rounded-full', core)} />
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
            Status geral
          </p>
          <h2 className="mt-1 font-manrope text-2xl font-bold leading-tight text-foreground sm:text-3xl">
            {statePhrase(state)}
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Atualizado há poucos minutos · 2 canais conectados
          </p>
        </div>
      </div>
    </section>
  );
}

// ─── Enxuto card + expand ───────────────────────────────────────────────────

function CompactCard({ conn }: { conn: ConnectionMock }) {
  const [open, setOpen] = useState(false);
  const color = MARKETPLACE_COLOR[conn.marketplace];

  return (
    <section className="overflow-hidden rounded-2xl border border-border/50 bg-card shadow-ambient-sm">
      {/* Collapsed row */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full px-5 py-4 text-left transition-colors hover:bg-muted/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex items-center gap-4">
          <MarketplaceLogo marketplace={conn.marketplace} size={40} />

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="font-manrope text-base font-bold text-foreground">
                {MARKETPLACE_LABEL[conn.marketplace]}
              </h3>
              <HealthBadge state={conn.health} size="sm" />
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Última sync {formatRelative(conn.lastSyncAt)} · próxima {formatRelative(conn.nextSyncAt)}
            </p>
          </div>

          {/* Mini sparkline inline */}
          <div className="hidden sm:block w-40">
            <SyncSparkBars attempts={conn.attempts24h.slice(-24)} heightPx={28} />
          </div>

          <ChevronRight
            className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-90')}
            aria-hidden="true"
          />
        </div>
      </button>

      {/* Expanded details */}
      {open && (
        <div className="border-t border-border/40 bg-muted/10 px-5 py-4">
          {/* Stats row */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <StatBlock
              label="Últimas 24h"
              value={`${conn.healthScore}% ok`}
              hint={`${formatDuration(conn.avgSyncMs)} médio`}
            />
            <StatBlock
              label="Chamadas/h"
              value={conn.callsLastHour}
              hint={
                <span className="inline-flex items-center gap-1.5">
                  <span>{conn.rateLimitBudget}% restante</span>
                </span>
              }
            />
            <div className="flex flex-col">
              <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                Cota
              </span>
              <div className="mt-1.5">
                <RateLimitBar percent={conn.rateLimitBudget} />
              </div>
            </div>
            <StatBlock
              label="Token"
              value={formatTokenCountdown(conn.tokenExpiresAt)}
              hint="Renovação automática"
            />
          </div>

          {/* Ingestion mini-line */}
          <div className="mt-4 rounded-xl border border-border/30 bg-background/60 p-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                Pedidos · 14 dias
              </span>
              <span className="text-[11px] font-semibold text-foreground tabular-nums">
                {conn.ingest14d.reduce((s, d) => s + d.orders, 0)}
              </span>
            </div>
            <div className="mt-2">
              <IngestSparkline data={conn.ingest14d} color={color} heightPx={42} />
            </div>
          </div>

          {/* Actions + errors */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Sincronizar agora
            </button>
            <button
              type="button"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-input bg-background px-2.5 text-xs font-semibold text-muted-foreground hover:bg-muted transition-colors"
            >
              Reconectar token
            </button>
            {conn.recentErrors.length > 0 && (
              <span className="ml-auto inline-flex items-center gap-1.5 text-[11px] text-amber-700">
                <AlertTriangle className="h-3.5 w-3.5" />
                {conn.recentErrors[0].message.slice(0, 48)}
                {conn.recentErrors[0].message.length > 48 && '…'}
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export function VariantC() {
  const overall = worstOf(CONNECTIONS_MOCK);
  return (
    <div className="flex flex-col gap-4">
      <PulseHero state={overall} />

      <div className="flex flex-col gap-3">
        {CONNECTIONS_MOCK.map((conn) => (
          <CompactCard key={conn.marketplace} conn={conn} />
        ))}
      </div>
    </div>
  );
}
