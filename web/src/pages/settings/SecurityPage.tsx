import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Shield, Key, Clock, RefreshCw, LogOut } from 'lucide-react';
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
  userId: string | null;
  location: string | null;
  browser: string | null;
  device: string | null;
  timestamp: string;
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
  const setAccessToken = useAuthStore((s) => s.setAccessToken);
  const [revoking, setRevoking] = useState(false);
  const [revokeMsg, setRevokeMsg] = useState('');

  async function handleRevokeAll() {
    setRevoking(true);
    setRevokeMsg('');
    try {
      const res = await api.post<{ data: { accessToken: string } }>('/auth/sessions/revoke-all');
      setAccessToken(res.data.data.accessToken);
      setRevokeMsg('Todas as outras sessões foram encerradas.');
      setTimeout(() => setRevokeMsg(''), 4000);
    } catch {
      setRevokeMsg('Não foi possível encerrar as sessões.');
    } finally {
      setRevoking(false);
    }
  }

  return (
    <Card>
      <CardHeader className="p-4 pb-3">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <Shield className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
          Visão Geral de Segurança
        </CardTitle>
        <CardDescription>
          Informações sobre sua sessão atual e configurações de segurança.
        </CardDescription>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
        </div>

        {/* Revoke all sessions */}
        <div className="mt-4 flex items-center justify-between rounded-lg border border-border/60 bg-muted/30 px-4 py-3">
          <div>
            <p className="text-sm font-medium text-foreground">Encerrar todas as sessões</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Desconecta todos os outros dispositivos. Você permanece conectado aqui.
            </p>
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0 ml-4">
            <Button
              variant="outline"
              size="sm"
              onClick={handleRevokeAll}
              disabled={revoking}
              className="gap-1.5 text-xs"
            >
              <LogOut className="h-3.5 w-3.5" />
              {revoking ? 'Encerrando…' : 'Encerrar'}
            </Button>
            {revokeMsg && (
              <p className="text-[11px] text-primary font-medium">{revokeMsg}</p>
            )}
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
                    Localização
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-2.5 text-left text-xs font-medium text-muted-foreground whitespace-nowrap"
                  >
                    Navegador / Dispositivo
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
                      <td className="px-3 py-3 text-muted-foreground text-xs whitespace-nowrap">
                        {entry.location ?? '—'}
                      </td>
                      <td className="px-3 py-3 text-muted-foreground text-xs whitespace-nowrap">
                        {[entry.browser, entry.device].filter(Boolean).join(' · ') || '—'}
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
