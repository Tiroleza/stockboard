import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useConnections } from '@/hooks/useConnections';
import { useAuthStore } from '@/stores/auth.store';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';

export function DemoConnections() {
  const { data, isLoading, isError, refetch } = useConnections();
  const client = useQueryClient();
  const owner = useAuthStore(s => s.user?.role === 'OWNER');
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  async function sync(marketplace: string) {
    setBusy(marketplace); setMessage('');
    try {
      await api.post(`/demo/sync/${marketplace}`);
      await client.invalidateQueries();
      setMessage('3 novos pedidos simulados adicionados. Os indicadores e as pendências foram atualizados.');
    } catch { setMessage('Não foi possível atualizar. Aguarde alguns segundos e tente novamente.'); }
    finally { setBusy(null); }
  }
  return <div className="space-y-6 p-4 sm:p-6 lg:p-8">
    <header><h1 className="text-3xl font-bold">Conexões</h1><p className="mt-2 text-muted-foreground">Mercado Livre e Shopee da sua loja demonstrativa.</p></header>
    <p className="rounded-xl border border-primary/30 bg-primary/10 p-4">Modo de demonstração: dados fictícios. Nenhuma conta real foi autorizada e nenhuma chamada é enviada aos marketplaces.</p>
    {isLoading && <p>Carregando canais…</p>}
    {isError && <Button onClick={() => void refetch()}>Tentar novamente</Button>}
    {message && <p role="status">{message}</p>}
    <div className="grid gap-6 md:grid-cols-2">{data?.map(c => <Card key={c.id}>
      <CardHeader><CardTitle>{c.marketplace === 'SHOPEE' ? 'Shopee' : 'Mercado Livre'} <span className="text-sm text-primary">• Simulado</span></CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <p>{c.accountName}</p><p>Dados demonstrativos disponíveis</p>
        <p className="text-sm text-muted-foreground">Última atualização: {c.lastSyncAt ? new Date(c.lastSyncAt).toLocaleString('pt-BR') : 'Ainda não realizada'}</p>
        <p className="text-sm">{c.recordsSynced} pedidos na última carga.</p>
        <Button disabled={Boolean(busy) || !owner} onClick={() => void sync(c.marketplace)}>{busy === c.marketplace ? 'Atualizando…' : 'Sincronizar demonstração'}</Button>
        <Link className="block text-sm underline" to={`/orders?marketplace=${c.marketplace}`}>Ver pedidos deste canal</Link>
      </CardContent>
    </Card>)}</div>
  </div>;
}
