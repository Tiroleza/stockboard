import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Shield, Key, Smartphone, Clock, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';

// ---------------------------------------------------------------------------
// Action label translations
// ---------------------------------------------------------------------------
const ACTION_LABELS: Record<string, string> = {
  LOGIN: 'Login',
  LOGOUT: 'Logout',
  REGISTER: 'Cadastro',
  PASSWORD_CHANGE: 'Alteração de senha',
  SETTINGS_CHANGE: 'Alteração de config.',
  DATA_EXPORT: 'Exportação de dados',
  ACCOUNT_DELETE: 'Exclusão de conta',
  EMAIL_CHANGE_REQUEST: 'Solicitação troca email',
  EMAIL_CHANGE_CONFIRM: 'Confirmação troca email',
  USER_INVITE: 'Convite de usuário',
  USER_REMOVE: 'Remoção de usuário',
  FAILED_LOGIN: 'Login falhou',
  MARKETPLACE_CONNECT: 'Conexão marketplace',
  MARKETPLACE_DISCONNECT: 'Desconexão marketplace',
};

function translateAction(action: string): string {
  return ACTION_LABELS[action] ?? action;
}

// ---------------------------------------------------------------------------
// Role label translations
// ---------------------------------------------------------------------------
const ROLE_LABELS: Record<string, string> = {
  OWNER: 'Proprietário',
  ASSISTANT: 'Assistente',
};

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
interface AuditLogEntry {
  id: string;
  action: string;
  userId: string;
  ipAddress: string;
  timestamp: string;
  details: string | null;
}

interface LogsResponse {
  data: {
    recentAuditLogs: AuditLogEntry[];
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function truncate(text: string | null | undefined, max = 60): string {
  if (!text) return '—';
  return text.length > max ? text.slice(0, max) + '…' : text;
}

// ---------------------------------------------------------------------------
// Skeleton row
// ---------------------------------------------------------------------------
function SkeletonRow() {
  return (
    <tr className="border-b border-border last:border-0">
      {[1, 2, 3, 4].map((i) => (
        <td key={i} className="px-3 py-3">
          <div className="h-4 rounded bg-muted animate-pulse" />
        </td>
      ))}
    </tr>
  );
}

// ---------------------------------------------------------------------------
// Security Overview section
// ---------------------------------------------------------------------------
function SecurityOverview() {
  const user = useAuthStore((s) => s.user);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <Shield className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
          Visão Geral de Segurança
        </CardTitle>
        <CardDescription>
          Informações sobre sua sessão atual e configurações de segurança.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {/* Current session */}
          <div className="flex flex-col gap-1.5 rounded-lg border border-border p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Clock className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
              Sessão Atual
            </div>
            <p className="text-sm text-muted-foreground break-all">
              {user?.email ?? '—'}
            </p>
            <p className="text-xs text-muted-foreground">
              Perfil:{' '}
              <span className="font-medium text-foreground">
                {user?.role ? (ROLE_LABELS[user.role] ?? user.role) : '—'}
              </span>
            </p>
            <p className="text-xs text-muted-foreground">Sessão atual</p>
          </div>

          {/* Password */}
          <div className="flex flex-col gap-1.5 rounded-lg border border-border p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Key className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
              Senha
            </div>
            <p className="text-xs text-muted-foreground">
              Última alteração: não disponível
            </p>
          </div>

          {/* 2FA */}
          <div className="flex flex-col gap-1.5 rounded-lg border border-border p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Smartphone className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
              Autenticação em Dois Fatores
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center rounded-full border border-border bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                Desativado
              </span>
            </div>
            <div>
              <Button
                variant="outline"
                size="sm"
                disabled
                className="mt-1 text-xs"
                title="Em breve"
                aria-label="Ativar autenticação em dois fatores — em breve"
              >
                Ativar 2FA
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Audit Log section
// ---------------------------------------------------------------------------
function AuditLogSection() {
  const { data, isLoading, isError, refetch, isFetching } = useQuery<LogsResponse>({
    queryKey: ['audit-logs'],
    queryFn: () => api.get('/logs').then((res) => res.data),
    staleTime: 60_000,
  });

  const entries: AuditLogEntry[] = data?.data?.recentAuditLogs?.slice(0, 20) ?? [];

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Shield className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
              Histórico de Atividades
            </CardTitle>
            <CardDescription>
              Últimas 20 ações registradas na sua conta.
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            aria-label="Atualizar histórico de atividades"
            className="shrink-0"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`}
              strokeWidth={1.5}
            />
            <span className="ml-1.5 hidden sm:inline">Atualizar</span>
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {isError ? (
          <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
            <Shield className="h-7 w-7 text-muted-foreground/40" strokeWidth={1.5} />
            <p className="text-sm font-medium text-foreground">
              Não foi possível carregar o histórico
            </p>
            <p className="text-xs text-muted-foreground max-w-xs">
              Verifique sua conexão e tente novamente.
            </p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full text-sm" role="table" aria-label="Histórico de atividades">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th
                    scope="col"
                    className="px-3 py-2.5 text-left text-xs font-medium text-muted-foreground whitespace-nowrap"
                  >
                    Ação
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-2.5 text-left text-xs font-medium text-muted-foreground whitespace-nowrap"
                  >
                    Data/Hora
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-2.5 text-left text-xs font-medium text-muted-foreground whitespace-nowrap"
                  >
                    IP
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-2.5 text-left text-xs font-medium text-muted-foreground whitespace-nowrap"
                  >
                    Detalhes
                  </th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <>
                    <SkeletonRow />
                    <SkeletonRow />
                    <SkeletonRow />
                    <SkeletonRow />
                    <SkeletonRow />
                  </>
                ) : entries.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-3 py-10 text-center text-sm text-muted-foreground"
                    >
                      Nenhuma atividade registrada.
                    </td>
                  </tr>
                ) : (
                  entries.map((entry) => (
                    <tr
                      key={entry.id}
                      className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors"
                    >
                      <td className="px-3 py-3 font-medium text-foreground whitespace-nowrap">
                        {translateAction(entry.action)}
                      </td>
                      <td className="px-3 py-3 text-muted-foreground whitespace-nowrap">
                        {formatDateTime(entry.timestamp)}
                      </td>
                      <td className="px-3 py-3 text-muted-foreground font-mono text-xs whitespace-nowrap">
                        {entry.ipAddress ?? '—'}
                      </td>
                      <td
                        className="px-3 py-3 text-muted-foreground max-w-[200px] truncate"
                        title={entry.details ?? undefined}
                      >
                        {truncate(entry.details)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export default function SecurityPage() {
  return (
    <div className="flex flex-col gap-6">
      <SecurityOverview />
      <AuditLogSection />
    </div>
  );
}
