import { Activity, AlertOctagon, KeyRound, PauseCircle, PlayCircle, CheckCircle2, Download, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  CONNECTIONS_MOCK,
  MARKETPLACE_LABEL,
  TIMELINE_EVENTS,
  formatRelative,
  type ConnectionMock,
  type TimelineEvent,
  type TimelineEventKind,
} from './mockData';
import {
  BreakerDot,
  HealthBadge,
  MarketplaceLogo,
  StatBlock,
  SyncSparkBars,
} from './primitives';

// ─── Event glyph by kind ────────────────────────────────────────────────────

const EVENT_ICON: Record<TimelineEventKind, { icon: React.ComponentType<{ className?: string }>; tone: string }> = {
  SYNC_OK:       { icon: CheckCircle2, tone: 'text-emerald-600' },
  SYNC_FAIL:     { icon: AlertOctagon, tone: 'text-rose-600' },
  TOKEN_REFRESH: { icon: KeyRound,     tone: 'text-muted-foreground' },
  BREAKER_OPEN:  { icon: PauseCircle,  tone: 'text-amber-600' },
  BREAKER_RESET: { icon: PlayCircle,   tone: 'text-amber-600' },
  INGESTED:      { icon: Download,     tone: 'text-primary' },
};

// ─── Side card (compact status per marketplace) ─────────────────────────────

function SideCard({ conn }: { conn: ConnectionMock }) {
  return (
    <section className="rounded-2xl border border-border/50 bg-card p-4 shadow-ambient-sm">
      <header className="flex items-center gap-3">
        <MarketplaceLogo marketplace={conn.marketplace} size={36} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-manrope text-sm font-bold text-foreground">
            {MARKETPLACE_LABEL[conn.marketplace]}
          </h2>
          <div className="mt-0.5">
            <HealthBadge state={conn.health} size="sm" />
          </div>
        </div>
      </header>

      <div className="mt-3">
        <SyncSparkBars attempts={conn.attempts24h} heightPx={28} />
        <div className="mt-1 flex justify-between text-[10px] text-muted-foreground/80">
          <span>24h</span>
          <span className="tabular-nums">{conn.healthScore}% ok</span>
          <span>agora</span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 border-t border-border/40 pt-3">
        <StatBlock label="Última" value={formatRelative(conn.lastSyncAt)} />
        <StatBlock label="Próxima" value={formatRelative(conn.nextSyncAt)} />
      </div>

      <div className="mt-3 flex items-center justify-between text-[11px]">
        <BreakerDot state={conn.circuit} />
        <button
          type="button"
          className="inline-flex items-center gap-1 text-primary font-semibold hover:underline"
        >
          <RefreshCw className="h-3 w-3" />
          Sincronizar
        </button>
      </div>
    </section>
  );
}

// ─── Timeline (central feed) ────────────────────────────────────────────────

function TimelineRow({ e }: { e: TimelineEvent }) {
  const { icon: Icon, tone } = EVENT_ICON[e.kind];
  return (
    <li className="relative flex gap-3 pb-5 last:pb-0">
      {/* Connector line */}
      <span
        aria-hidden="true"
        className="absolute left-[11px] top-6 bottom-0 w-px bg-border/60"
      />
      <span
        className={cn(
          'relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-background border border-border/60',
          tone,
        )}
      >
        <Icon className="h-3.5 w-3.5" />
      </span>

      <div className="min-w-0 flex-1 pt-0.5">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span
            className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider"
            style={{ color: e.marketplace === 'MERCADO_LIVRE' ? '#b48d00' : '#c1391a' }}
          >
            {MARKETPLACE_LABEL[e.marketplace]}
          </span>
          <h3 className="font-manrope text-sm font-semibold text-foreground">
            {e.title}
          </h3>
          <span className="ml-auto text-[11px] text-muted-foreground tabular-nums">
            {formatRelative(e.at)}
          </span>
        </div>
        {e.detail && (
          <p className="mt-0.5 text-xs text-muted-foreground leading-snug">{e.detail}</p>
        )}
      </div>
    </li>
  );
}

// ─── Variant shell ──────────────────────────────────────────────────────────

export function VariantB() {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_minmax(0,360px)]">
      {/* Timeline */}
      <section className="rounded-2xl border border-border/50 bg-card p-5 shadow-ambient-sm">
        <header className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" />
            <h2 className="font-manrope text-base font-bold text-foreground">Atividade</h2>
          </div>
          <span className="text-[11px] text-muted-foreground">
            Últimas 12 horas
          </span>
        </header>

        <ul>
          {TIMELINE_EVENTS.map((e) => (
            <TimelineRow key={e.id} e={e} />
          ))}
        </ul>
      </section>

      {/* Side cards */}
      <div className="flex flex-col gap-4">
        {CONNECTIONS_MOCK.map((conn) => (
          <SideCard key={conn.marketplace} conn={conn} />
        ))}
      </div>
    </div>
  );
}
