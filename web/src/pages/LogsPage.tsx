import { useQuery } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  Server,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

// ─── Strings (ADR-008 note: these belong in STRINGS — added inline because
//     strings.ts is out of scope for this task's edit boundary) ────────────────

const PAGE_TITLE = 'Logs Operacionais';
const PAGE_SUBTITLE = 'Status de sincronização, circuit breakers e logs de auditoria recentes.';
const SECTION_SYNC = 'Status de Sincronização';
const SECTION_AUDIT = 'Logs de Auditoria Recentes';
const SECTION_UPTIME = 'Servidor';
const LABEL_CIRCUIT_BREAKER = 'Circuit Breaker';
const LABEL_LAST_SYNC = 'Último sync';
const LABEL_RECORDS = 'Registros sincronizados';
const LABEL_ERRORS = 'Erros';
const LABEL_NO_ERRORS = 'Nenhum erro registrado';
const LABEL_NEVER = 'Nunca sincronizado';
const LABEL_UPTIME = 'Uptime';
const LABEL_UPDATED_AT = 'Atualizado em';
const LABEL_RETRY = 'Tentar novamente';
const LABEL_REFRESH = 'Atualizar';
const LABEL_LOADING = 'Carregando...';
const LABEL_ERROR_TITLE = 'Não foi possível carregar os dados operacionais.';
const LABEL_ERROR_DESC = 'Verifique sua conexão e tente novamente.';
const MARKETPLACE_LABELS: Record<string, string> = {
  MERCADO_LIVRE: 'Mercado Livre',
  SHOPEE: 'Shopee',
};
const AUDIT_ACTION_COL = 'Ação';
const AUDIT_DATE_COL = 'Data/Hora';
const AUDIT_IP_COL = 'IP';
const AUDIT_USER_COL = 'Usuário';
const AUDIT_RESOURCE_COL = 'Recurso';
const AUDIT_EMPTY = 'Nenhum log de auditoria encontrado.';

// ─── Types ────────────────────────────────────────────────────────────────────

type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

interface SyncState {
  marketplace: string;
  circuitBreaker: CircuitState;
  lastSyncAt: string | null;
  recordsSynced: number;
  errors: string[];
}

interface AuditLogEntry {
  id: string;
  action: string;
  userId: string | null;
  ip: string | null;
  createdAt: string;
  metadata: Record<string, unknown> | null;
  resource: string | null;
  resourceId: string | null;
}

interface Connection {
  marketplace: string;
  lastSyncAt: string | null;
  createdAt: string;
}

interface OperationalStatus {
  syncStates: SyncState[];
  recentAuditLogs: AuditLogEntry[];
  connections: Connection[];
  serverUptime: number;
  timestamp: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatRelativeTime(isoDate: string | null): string {
  if (!isoDate) return LABEL_NEVER;
  try {
    return formatDistanceToNow(new Date(isoDate), { addSuffix: true, locale: ptBR });
  } catch {
    return isoDate;
  }
}

function formatUptimeSeconds(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return `${h}h ${m}m ${s}s`;
}

// ─── Circuit Breaker Badge ────────────────────────────────────────────────────

function CircuitBreakerBadge({ state }: { state: CircuitState }) {
  const config: Record<CircuitState, { label: string; classes: string }> = {
    CLOSED: {
      label: 'Fechado',
      classes: 'bg-emerald-50 border-emerald-200 text-emerald-700',
    },
    OPEN: {
      label: 'Aberto',
      classes: 'bg-red-50 border-red-200 text-red-700',
    },
    HALF_OPEN: {
      label: 'Meio-Aberto',
      classes: 'bg-amber-50 border-amber-200 text-amber-700',
    },
  };

  const { label, classes } = config[state] ?? config.CLOSED;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${classes}`}
      aria-label={`${LABEL_CIRCUIT_BREAKER}: ${label}`}
    >
      <Activity className="h-3 w-3" aria-hidden="true" />
      {label}
    </span>
  );
}

// ─── Skeletons ────────────────────────────────────────────────────────────────

function SyncCardSkeleton() {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="h-5 w-36 animate-pulse rounded bg-muted" />
          <div className="h-5 w-20 animate-pulse rounded-full bg-muted" />
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="h-4 w-48 animate-pulse rounded bg-muted" />
        <div className="h-4 w-32 animate-pulse rounded bg-muted" />
        <div className="h-4 w-40 animate-pulse rounded bg-muted" />
      </CardContent>
    </Card>
  );
}

function AuditTableSkeleton() {
  return (
    <div className="space-y-2" aria-label={LABEL_LOADING}>
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex gap-4">
          <div className="h-4 w-32 animate-pulse rounded bg-muted" />
          <div className="h-4 w-40 animate-pulse rounded bg-muted" />
          <div className="h-4 w-24 animate-pulse rounded bg-muted" />
          <div className="h-4 w-24 animate-pulse rounded bg-muted" />
        </div>
      ))}
    </div>
  );
}

// ─── Sync State Card ──────────────────────────────────────────────────────────

function SyncStateCard({ state }: { state: SyncState }) {
  const label = MARKETPLACE_LABELS[state.marketplace] ?? state.marketplace;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <CardTitle className="text-base">{label}</CardTitle>
          <CircuitBreakerBadge state={state.circuitBreaker} />
        </div>
        <CardDescription className="flex items-center gap-1.5 mt-0.5">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          {LABEL_LAST_SYNC}: {formatRelativeTime(state.lastSyncAt)}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3">
        <dl className="space-y-1.5 text-sm">
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">{LABEL_RECORDS}</dt>
            <dd className="font-medium tabular-nums">{state.recordsSynced}</dd>
          </div>
        </dl>

        {state.errors.length > 0 ? (
          <div className="rounded-md bg-destructive/5 border border-destructive/20 p-3">
            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-destructive">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              {LABEL_ERRORS} ({state.errors.length})
            </p>
            <ul className="space-y-0.5">
              {state.errors.map((err, idx) => (
                <li key={idx} className="text-xs text-destructive/80 font-mono">
                  {err}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="flex items-center gap-1.5 text-xs text-emerald-600">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            {LABEL_NO_ERRORS}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function LogsPage() {
  const { data, isLoading, isError, refetch, isFetching } = useQuery<
    { data: OperationalStatus },
    Error
  >({
    queryKey: ['operational-logs'],
    queryFn: () => api.get('/logs').then((res) => res.data),
    refetchInterval: 30_000,
  });

  const status = data?.data;

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="font-manrope text-3xl font-bold tracking-tight">{PAGE_TITLE}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{PAGE_SUBTITLE}</p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isFetching}
          aria-label={LABEL_REFRESH}
        >
          <RefreshCw
            className={`mr-2 h-4 w-4 ${isFetching ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          {LABEL_REFRESH}
        </Button>
      </div>

      {/* Server uptime */}
      {!isLoading && !isError && status && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              <Server className="h-4 w-4" aria-hidden="true" />
              {SECTION_UPTIME}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-6 text-sm">
            <div>
              <span className="text-muted-foreground">{LABEL_UPTIME}: </span>
              <span className="font-medium tabular-nums">
                {formatUptimeSeconds(status.serverUptime)}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground">{LABEL_UPDATED_AT}: </span>
              <span className="font-medium tabular-nums">
                {formatRelativeTime(status.timestamp)}
              </span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Sync state section */}
      <section aria-labelledby="sync-section-title">
        <h2
          id="sync-section-title"
          className="mb-4 text-lg font-semibold tracking-tight"
        >
          {SECTION_SYNC}
        </h2>

        {isLoading && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2" aria-busy="true">
            <SyncCardSkeleton />
            <SyncCardSkeleton />
          </div>
        )}

        {isError && !isLoading && (
          <div
            role="alert"
            className="flex flex-col items-center gap-4 rounded-lg border border-destructive/30 bg-destructive/5 p-8 text-center"
          >
            <AlertTriangle className="h-8 w-8 text-destructive" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold text-destructive">{LABEL_ERROR_TITLE}</p>
              <p className="text-sm text-muted-foreground">{LABEL_ERROR_DESC}</p>
            </div>
            <Button variant="outline" onClick={() => refetch()}>
              {LABEL_RETRY}
            </Button>
          </div>
        )}

        {!isLoading && !isError && status && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {status.syncStates.map((state) => (
              <SyncStateCard key={state.marketplace} state={state} />
            ))}
          </div>
        )}
      </section>

      {/* Audit log section */}
      {!isLoading && !isError && status && (
        <section aria-labelledby="audit-section-title">
          <h2
            id="audit-section-title"
            className="mb-4 text-lg font-semibold tracking-tight"
          >
            {SECTION_AUDIT}
          </h2>

          <Card>
            <CardContent className="p-0">
              {status.recentAuditLogs.length === 0 ? (
                <p className="p-6 text-center text-sm text-muted-foreground">{AUDIT_EMPTY}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table
                    className="w-full text-sm"
                    aria-label={SECTION_AUDIT}
                  >
                    <thead>
                      <tr className="border-b bg-muted/40">
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {AUDIT_ACTION_COL}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {AUDIT_DATE_COL}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {AUDIT_IP_COL}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {AUDIT_USER_COL}
                        </th>
                        <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                          {AUDIT_RESOURCE_COL}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {status.recentAuditLogs.map((log) => (
                        <tr
                          key={log.id}
                          className="border-b last:border-0 hover:bg-muted/20 transition-colors"
                        >
                          <td className="px-4 py-3 font-mono text-xs">{log.action}</td>
                          <td className="px-4 py-3 tabular-nums text-muted-foreground">
                            {formatRelativeTime(log.createdAt)}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                            {log.ip ?? '—'}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                            {log.userId ?? '—'}
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">
                            {log.resource
                              ? `${log.resource}${log.resourceId ? ` #${log.resourceId}` : ''}`
                              : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      )}

      {/* Audit section skeleton */}
      {isLoading && (
        <section aria-labelledby="audit-section-title-skeleton" aria-busy="true">
          <h2
            id="audit-section-title-skeleton"
            className="mb-4 text-lg font-semibold tracking-tight"
          >
            {SECTION_AUDIT}
          </h2>
          <Card>
            <CardContent className="p-6">
              <AuditTableSkeleton />
            </CardContent>
          </Card>
        </section>
      )}
    </div>
  );
}
