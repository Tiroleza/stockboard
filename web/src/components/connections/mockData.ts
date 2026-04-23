// Shared mock data powering all 3 connection-page design variants.
// All numbers are plausible but invented — used only to populate UI for review.

export type MarketplaceKey = 'MERCADO_LIVRE' | 'SHOPEE';

export type HealthState = 'HEALTHY' | 'DEGRADED' | 'DOWN';
export type CircuitState = 'CLOSED' | 'HALF_OPEN' | 'OPEN';

export interface SyncAttempt {
  /** Minutes ago (0 = now, positive = past). */
  minutesAgo: number;
  ok: boolean;
  durationMs: number;
}

export interface IngestDay {
  /** ISO date "YYYY-MM-DD" (local). */
  date: string;
  orders: number;
  payments: number;
}

export interface RecentError {
  at: string; // ISO datetime
  code: string; // short tag
  message: string; // human, translated to portuguese
}

export type TimelineEventKind =
  | 'SYNC_OK'
  | 'SYNC_FAIL'
  | 'TOKEN_REFRESH'
  | 'BREAKER_OPEN'
  | 'BREAKER_RESET'
  | 'INGESTED';

export interface TimelineEvent {
  id: string;
  marketplace: MarketplaceKey;
  at: string;
  kind: TimelineEventKind;
  title: string;
  detail?: string;
}

export interface ConnectionMock {
  marketplace: MarketplaceKey;
  connected: boolean;
  connectedSince: string;

  // Health / observability
  health: HealthState;
  healthScore: number;           // 0-100 (% of last 24h syncs OK)
  circuit: CircuitState;
  avgSyncMs: number;
  callsLastHour: number;
  rateLimitBudget: number;       // 0-100 (% remaining)

  // Timing
  lastSyncAt: string;
  nextSyncAt: string;
  tokenExpiresAt: string;

  // Detail data
  attempts24h: SyncAttempt[];    // 48 points, one every 30 min
  ingest14d: IngestDay[];
  recentErrors: RecentError[];
}

// ─── Generators ─────────────────────────────────────────────────────────────

function isoFromMinutesAgo(min: number): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - min);
  return d.toISOString();
}

function isoFromMinutesAhead(min: number): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() + min);
  return d.toISOString();
}

function genAttempts(successRate: number, slowMs = 2400): SyncAttempt[] {
  // 48 attempts across last 24h (every 30 min).
  const out: SyncAttempt[] = [];
  let seed = Math.floor(successRate * 1000);
  for (let i = 0; i < 48; i++) {
    // deterministic pseudo-random (keeps screenshots stable)
    seed = (seed * 9301 + 49297) % 233280;
    const r = seed / 233280;
    const ok = r < successRate;
    const dur = Math.round(slowMs * (0.7 + r * 0.8));
    out.push({ minutesAgo: (47 - i) * 30, ok, durationMs: dur });
  }
  return out;
}

function genIngest(base: number, variance: number, drop = false): IngestDay[] {
  const out: IngestDay[] = [];
  let seed = base * 1000;
  for (let i = 13; i >= 0; i--) {
    seed = (seed * 9301 + 49297) % 233280;
    const r = seed / 233280;
    const factor = drop && i < 3 ? 0.25 : 1;
    const orders = Math.max(0, Math.round((base + (r - 0.5) * variance) * factor));
    const payments = Math.max(0, Math.round(orders * 0.86));
    const d = new Date();
    d.setDate(d.getDate() - i);
    out.push({ date: d.toISOString().slice(0, 10), orders, payments });
  }
  return out;
}

// ─── Mocks ──────────────────────────────────────────────────────────────────

export const CONNECTIONS_MOCK: ConnectionMock[] = [
  {
    marketplace: 'MERCADO_LIVRE',
    connected: true,
    connectedSince: '2025-09-04T12:18:00Z',
    health: 'HEALTHY',
    healthScore: 98,
    circuit: 'CLOSED',
    avgSyncMs: 2140,
    callsLastHour: 184,
    rateLimitBudget: 73,
    lastSyncAt: isoFromMinutesAgo(6),
    nextSyncAt: isoFromMinutesAhead(9),
    tokenExpiresAt: isoFromMinutesAhead(60 * 24 * 4 + 180), // ~4d4h
    attempts24h: genAttempts(0.98),
    ingest14d: genIngest(34, 18, false),
    recentErrors: [
      {
        at: isoFromMinutesAgo(62),
        code: 'RATE_LIMIT_429',
        message: 'Limite temporário do Mercado Livre — retentativa automática em 30s',
      },
    ],
  },
  {
    marketplace: 'SHOPEE',
    connected: true,
    connectedSince: '2025-10-22T09:02:00Z',
    health: 'DEGRADED',
    healthScore: 64,
    circuit: 'HALF_OPEN',
    avgSyncMs: 5320,
    callsLastHour: 42,
    rateLimitBudget: 41,
    lastSyncAt: isoFromMinutesAgo(46),
    nextSyncAt: isoFromMinutesAhead(3),
    tokenExpiresAt: isoFromMinutesAhead(60 * 22), // 22h
    attempts24h: genAttempts(0.64, 5100),
    ingest14d: genIngest(22, 14, true),
    recentErrors: [
      {
        at: isoFromMinutesAgo(46),
        code: 'TIMEOUT',
        message: 'Shopee não respondeu em 15s — tentando novamente em 2min',
      },
      {
        at: isoFromMinutesAgo(128),
        code: 'TIMEOUT',
        message: 'Shopee não respondeu em 15s — tentando novamente em 2min',
      },
      {
        at: isoFromMinutesAgo(214),
        code: 'BREAKER_OPEN',
        message: 'Circuit breaker ativado — pausa de 5min após 3 falhas seguidas',
      },
      {
        at: isoFromMinutesAgo(302),
        code: 'HTTP_502',
        message: 'Shopee retornou erro 502 — retentativa com backoff',
      },
    ],
  },
];

// ─── Timeline (used by Variant B) ───────────────────────────────────────────

export const TIMELINE_EVENTS: TimelineEvent[] = [
  {
    id: 'e1',
    marketplace: 'MERCADO_LIVRE',
    at: isoFromMinutesAgo(6),
    kind: 'SYNC_OK',
    title: 'Sincronização concluída',
    detail: '12 pedidos · 14 pagamentos · 2,1s',
  },
  {
    id: 'e2',
    marketplace: 'SHOPEE',
    at: isoFromMinutesAgo(46),
    kind: 'SYNC_FAIL',
    title: 'Sincronização falhou',
    detail: 'Timeout após 15s · retentativa em 2min',
  },
  {
    id: 'e3',
    marketplace: 'SHOPEE',
    at: isoFromMinutesAgo(214),
    kind: 'BREAKER_OPEN',
    title: 'Pausa automática ativada',
    detail: '3 falhas seguidas · tentativas pausadas por 5min',
  },
  {
    id: 'e4',
    marketplace: 'SHOPEE',
    at: isoFromMinutesAgo(220),
    kind: 'BREAKER_RESET',
    title: 'Retomando tentativas',
    detail: 'Circuit breaker em modo half-open',
  },
  {
    id: 'e5',
    marketplace: 'MERCADO_LIVRE',
    at: isoFromMinutesAgo(334),
    kind: 'INGESTED',
    title: '24 pedidos ingeridos',
    detail: 'Janela das últimas 6h',
  },
  {
    id: 'e6',
    marketplace: 'MERCADO_LIVRE',
    at: isoFromMinutesAgo(482),
    kind: 'TOKEN_REFRESH',
    title: 'Token renovado automaticamente',
    detail: 'Próxima renovação em ~4 dias',
  },
  {
    id: 'e7',
    marketplace: 'SHOPEE',
    at: isoFromMinutesAgo(620),
    kind: 'SYNC_OK',
    title: 'Sincronização concluída',
    detail: '3 pedidos · 4 pagamentos · 4,8s',
  },
];

// ─── Helpers / labels ───────────────────────────────────────────────────────

export const MARKETPLACE_LABEL: Record<MarketplaceKey, string> = {
  MERCADO_LIVRE: 'Mercado Livre',
  SHOPEE: 'Shopee',
};

export const MARKETPLACE_COLOR: Record<MarketplaceKey, string> = {
  MERCADO_LIVRE: '#e6b800',
  SHOPEE: '#ee4d2d',
};

export const HEALTH_LABEL: Record<HealthState, string> = {
  HEALTHY: 'Saudável',
  DEGRADED: 'Instável',
  DOWN: 'Fora do ar',
};

export const HEALTH_CLASSES: Record<HealthState, { dot: string; text: string; bg: string }> = {
  HEALTHY:  { dot: 'bg-emerald-500', text: 'text-emerald-700', bg: 'bg-emerald-50' },
  DEGRADED: { dot: 'bg-amber-500',   text: 'text-amber-700',   bg: 'bg-amber-50' },
  DOWN:     { dot: 'bg-rose-500',    text: 'text-rose-700',    bg: 'bg-rose-50' },
};

export const CIRCUIT_LABEL: Record<CircuitState, string> = {
  CLOSED: 'Operando',
  HALF_OPEN: 'Em observação',
  OPEN: 'Pausado',
};

export function formatRelative(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffMin = Math.round(diffMs / 60000);
  if (Math.abs(diffMin) < 1) return 'agora';
  if (diffMin >= 0) {
    if (diffMin < 60) return `há ${diffMin} min`;
    const hours = Math.round(diffMin / 60);
    if (hours < 24) return `há ${hours}h`;
    return `há ${Math.round(hours / 24)}d`;
  }
  const ahead = -diffMin;
  if (ahead < 60) return `em ${ahead} min`;
  const aheadH = Math.round(ahead / 60);
  if (aheadH < 24) return `em ${aheadH}h`;
  return `em ${Math.round(aheadH / 24)}d`;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export function formatTokenCountdown(iso: string): string {
  const diffMs = new Date(iso).getTime() - Date.now();
  if (diffMs <= 0) return 'expirado';
  const totalHours = Math.floor(diffMs / 3600000);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h`;
  return `${Math.floor(diffMs / 60000)}min`;
}
