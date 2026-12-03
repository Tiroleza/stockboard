import { useDemo } from '@/hooks/useDemo';
import { DemoConnections } from '@/components/connections/DemoConnections';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams, Link } from 'react-router-dom';
import { api } from '@/lib/api';
import { useConnections } from '@/hooks/useConnections';
import { useAuthStore } from '@/stores/auth.store';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const STATUS: Record<string, string> = { IDLE: 'Aguardando primeira sincronização', RUNNING: 'Sincronizando pedidos', SUCCEEDED: 'Importação concluída', FAILED: 'Falha na importação' };
const CALLBACK: Record<string, string> = {
  connected: 'Conta autorizada. A primeira importação foi solicitada.',
  connected_sync_pending: 'Conta autorizada, mas a fila não aceitou a importação. Verifique o serviço e use Sincronizar pedidos.',
  authorization_failed: 'Não foi possível concluir a autorização. Ela pode ter sido cancelada, expirado ou a conta já estar vinculada. Tente novamente com o mesmo vendedor e confira as configurações da aplicação.',
};

export default function ConnectionsPage() {
  const demo = useDemo();
  if (demo.isLoading) return <p>Carregando conexões…</p>;
  if (demo.isError) return <Button onClick={() => void demo.refetch()}>Tentar novamente</Button>;
  return demo.data?.isDemo ? <DemoConnections /> : <OfficialConnections />;
}

function OfficialConnections() {
  const { data: connections, isLoading, isError, refetch } = useConnections();
  const [params, setParams] = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const owner = useAuthStore((state) => state.user?.role === 'OWNER');
  const configuration = useQuery({
    queryKey: ['ml-configuration'],
    queryFn: async () => (await api.get<{ data: { configured: boolean; queueConfigured: boolean; initialImportDays: number } }>('/marketplace/mercadolivre/configuration')).data.data,
  });
  const connection = connections?.find((item) => item.marketplace === 'MERCADO_LIVRE');
  const ready = configuration.data?.configured && configuration.data.queueConfigured;
  const callbackMessage = CALLBACK[params.get('ml') ?? ''];

  async function act(action: 'authorize' | 'sync' | 'disconnect') {
    setBusy(true); setMessage('');
    try {
      if (action === 'authorize') {
        const response = await api.post<{ data: { authorizationUrl: string } }>('/marketplace/mercadolivre/authorize');
        window.location.assign(response.data.data.authorizationUrl);
        return;
      }
      if (!connection) return;
      const path = `/marketplace/mercadolivre/connections/${connection.id}`;
      if (action === 'disconnect') { await api.delete(path); setMessage('Conta desconectada no StockBoard. O histórico foi preservado.'); }
      else { await api.post(`${path}/sync`); setMessage('Importação solicitada. O resultado será atualizado nesta tela.'); }
      await refetch();
    } catch { setMessage('Não foi possível executar a operação. Confira a mensagem de erro e tente novamente.'); }
    finally { setBusy(false); }
  }

  return <div className="p-4 sm:p-6 lg:p-8 space-y-6">
    <div><h1 className="text-3xl font-bold">Conexões</h1><p className="text-muted-foreground mt-2">Autorize sua loja e acompanhe a importação dos seus pedidos.</p></div>
    {callbackMessage && <div role="status" className="rounded-lg border p-4">{callbackMessage} <Button variant="ghost" size="sm" onClick={() => setParams({})}>Dispensar</Button></div>}
    {message && <p role="status">{message}</p>}
    {isLoading || configuration.isLoading ? <p>Carregando conexões…</p> : isError || configuration.isError ? <div role="alert"><p>Não foi possível consultar as conexões.</p><Button onClick={() => { void refetch(); void configuration.refetch(); }}>Tentar novamente</Button></div> : <Card>
      <CardHeader><CardTitle>Mercado Livre</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {!ready && <p className="rounded-md bg-muted p-3">Integração ainda não configurada. O responsável pelo sistema precisa cadastrar a aplicação, o endereço de retorno e habilitar a sincronização antes da autorização.</p>}
        {connection ? <>
          <p className="font-medium">{connection.accountName ?? 'Vendedor autorizado'} · ID {connection.externalAccountId ?? 'não identificado'}</p>
          <p>{connection.requiresReconnect ? 'Reconexão necessária' : STATUS[connection.syncStatus] ?? 'Conectado'}</p>
          <p>Último sucesso: {connection.lastSyncAt ? new Date(connection.lastSyncAt).toLocaleString('pt-BR') : 'Ainda não realizado'}</p>
          {connection.lastAttemptAt && <p>Última tentativa: {new Date(connection.lastAttemptAt).toLocaleString('pt-BR')}</p>}
          {connection.syncStatus === 'SUCCEEDED' && <p>{connection.recordsSynced === 0 ? 'Consulta concluída sem pedidos novos ou alterados no período consultado.' : `${connection.recordsSynced} pedidos processados na última execução.`}</p>}
          {connection.lastSyncError && <p role="alert">{connection.lastSyncError}</p>}
          <div className="flex flex-wrap gap-3">
            <Button disabled={!owner || !ready || busy || connection.syncStatus === 'RUNNING' || connection.requiresReconnect} onClick={() => void act('sync')}>Sincronizar pedidos</Button>
            <Button variant="outline" disabled={!owner || !ready || busy} onClick={() => void act('authorize')}>Reconectar</Button>
            <Button variant="outline" disabled={!owner || busy} onClick={() => void act('disconnect')}>Desconectar</Button>
          </div>
          <Link className="inline-block underline" to="/orders">Ver pedidos importados</Link>
        </> : <><p>Nenhuma conta do Mercado Livre conectada.</p><Button disabled={!owner || !ready || busy} onClick={() => void act('authorize')}>{busy ? 'Aguarde…' : 'Conectar Mercado Livre'}</Button></>}
        {!owner && <p>Apenas o proprietário pode conectar, sincronizar ou desconectar uma conta.</p>}
        <p className="text-sm text-muted-foreground">Piloto: uma conta por empresa. A primeira consulta abrange pedidos atualizados nos últimos 30 dias. Custos, lucro e repasses ainda precisam de validação financeira.</p>
      </CardContent>
    </Card>}
    <Card><CardHeader><CardTitle>Shopee</CardTitle></CardHeader><CardContent>Integração em preparação. A autorização de lojas Shopee ainda não está disponível.</CardContent></Card>
  </div>;
}
