import { useState } from 'react';
import { ChevronDown, RefreshCw, AlertTriangle, KeyRound, Pause, Play } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  CONNECTIONS_MOCK,
  MARKETPLACE_COLOR,
  MARKETPLACE_LABEL,
  formatDuration,
  formatRelative,
  formatTokenCountdown,
  type ConnectionMock,
} from './mockData';
import {
  BreakerDot,
  HealthBadge,
  IngestSparkline,
  MarketplaceLogo,
  RateLimitBar,
  StatBlock,
  SyncSparkBars,
} from './primitives';

function ConnectionDashboard({ conn }: { conn: ConnectionMock }) {
  const [errorsOpen, setErrorsOpen] = useState(conn.health !== 'HEALTHY');
  const [paused, setPaused] = useState(false);
  const color = MARKETPLACE_COLOR[conn.marketplace];

  return (
    <section className="rounded-2xl border border-border/50 bg-card p-5 shadow-ambient-sm">
      {/* Header */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <MarketplaceLogo marketplace={conn.marketplace} size={44} />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-manrope text-lg font-bold text-foreground">
                {MARKETPLACE_LABEL[conn.marketplace]}
              </h2>
              <HealthBadge state={conn.health} />
            </div>
            <div className="mt-0.5 flex items-center gap-3">
              <span className="text-[11px] text-muted-foreground">
                Conectado {formatRelative(conn.connectedSince)}
              </span>
              <BreakerDot state={conn.circuit} />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-input bg-background px-2.5 text-xs font-semibold text-muted-foreground hover:bg-muted transition-colors"
            aria-label={paused ? 'Retomar sincronização' : 'Pausar sincronização'}
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            {paused ? 'Retomar' : 'Pausar'}
          </button>
          <button
            type="button"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-2.5 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Sincronizar agora
          </button>
        </div>
      </header>

      {/* Sparkline 24h */}
      <div className="mt-5 rounded-xl border border-border/40 bg-muted/20 p-3">
        <div className="flex items-end justify-between">
          <div>
            <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              Últimas 24h
            </span>
            <div className="font-manrope text-xl font-bold tabular-nums text-foreground">
              {conn.healthScore}% ok
            </div>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> sucesso
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500" /> falha
            </span>
          </div>
        </div>
        <div className="mt-3">
          <SyncSparkBars attempts={conn.attempts24h} heightPx={40} />
        </div>
        <div className="mt-1 flex justify-between text-[10px] text-muted-foreground/80">
          <span>há 24h</span>
          <span>agora</span>
        </div>
      </div>

      {/* Stats grid */}
      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatBlock label="Última sync" value={formatRelative(conn.lastSyncAt)} hint={`${formatDuration(conn.avgSyncMs)} em média`} />
        <StatBlock label="Próxima sync" value={formatRelative(conn.nextSyncAt)} hint={`${conn.callsLastHour} calls na última hora`} />
        <div className="flex flex-col">
          <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Cota API</span>
          <span className="mt-0.5 font-manrope text-sm font-bold tabular-nums text-foreground">{conn.rateLimitBudget}%</span>
          <div className="mt-1">
            <RateLimitBar percent={conn.rateLimitBudget} />
          </div>
        </div>
        <StatBlock
          label="Token"
          value={<span className="inline-flex items-center gap-1.5"><KeyRound className="h-3.5 w-3.5 text-muted-foreground" />{formatTokenCountdown(conn.tokenExpiresAt)}</span>}
          hint="Renovação automática"
        />
      </div>

      {/* Ingestion mini-line */}
      <div className="mt-4 rounded-xl border border-border/40 bg-muted/10 p-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            Pedidos ingeridos · últimos 14 dias
          </span>
          <span className="text-[11px] font-semibold text-foreground tabular-nums">
            {conn.ingest14d.reduce((s, d) => s + d.orders, 0)} total
          </span>
        </div>
        <div className="mt-2">
          <IngestSparkline data={conn.ingest14d} color={color} heightPx={48} />
        </div>
      </div>

      {/* Recent errors expandable */}
      <div className="mt-4">
        <button
          type="button"
          onClick={() => setErrorsOpen((v) => !v)}
          className="flex w-full items-center justify-between gap-2 rounded-xl border border-border/40 bg-background px-3 py-2 text-xs font-semibold hover:bg-muted/40 transition-colors"
          aria-expanded={errorsOpen}
        >
          <span className="inline-flex items-center gap-2 text-foreground">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
            Atividade recente
            <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
              {conn.recentErrors.length}
            </span>
          </span>
          <ChevronDown className={cn('h-4 w-4 text-muted-foreground transition-transform', errorsOpen && 'rotate-180')} />
        </button>
        {errorsOpen && (
          <ul className="mt-2 space-y-1.5">
            {conn.recentErrors.length === 0 && (
              <li className="rounded-lg bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                Nada nas últimas 24h. Silêncio é bom aqui.
              </li>
            )}
            {conn.recentErrors.map((e, i) => (
              <li
                key={i}
                className="flex items-start gap-2 rounded-lg border border-border/30 bg-background px-3 py-2"
              >
                <span className="mt-0.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-foreground leading-snug">{e.message}</p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    <span className="font-mono">{e.code}</span> · {formatRelative(e.at)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export function VariantA() {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {CONNECTIONS_MOCK.map((conn) => (
        <ConnectionDashboard key={conn.marketplace} conn={conn} />
      ))}
    </div>
  );
}
