import { useQuery } from '@tanstack/react-query';
import { fetchOrdersForKpis } from './useOrders';
import { type PendenciaCase } from '@/components/pendencias/mockData';

export function usePendingCases(period: number) {
  return useQuery({
    queryKey: ['pending-cases', period],
    queryFn: async () => {
      const now = new Date();
      const from = new Date(now.getTime() - period * 86400000).toISOString().slice(0, 10);
      const orders = await fetchOrdersForKpis({ dateFrom: from, dateTo: now.toISOString().slice(0, 10) }, true);
      const cases: PendenciaCase[] = [];
      for (const o of orders) {
        const base = { marketplace: o.marketplace, detectedDaysAgo: Math.floor((now.getTime() - new Date(o.createdAt).getTime()) / 86400000), orderExternalId: o.externalId, action: 'Ver pedido', slaLabel: 'Revisar pedido' };
        if (o.reconciliationStatus === 'UNMATCHED_SALE') cases.push({ ...base, id: `${o.id}-repasse`, type: 'REPASSE', title: 'Venda sem pagamento conciliado', context: `Pedido ${o.externalId} • Confira o pagamento`, amountCents: o.totalAmountCents, slaVariant: 'warning' });
        if (o.reconciliationStatus === 'AMOUNT_MISMATCH') cases.push({ ...base, id: `${o.id}-divergencia`, type: 'CONTESTACAO', title: 'Valor recebido divergente', context: `Pedido ${o.externalId} • Diferença entre venda e pagamento`, amountCents: o.divergentAmountCents ?? 0, slaVariant: 'danger' });
        if (o.netMarginCents !== null && o.netMarginCents < 0) cases.push({ ...base, id: `${o.id}-margem`, type: 'ANOMALIA', title: 'Venda com margem negativa', context: `Pedido ${o.externalId} • Custos superam a receita`, amountCents: -o.netMarginCents, slaVariant: 'danger' });
        if (o.status === 'CANCELLED' || o.status === 'RETURNED') cases.push({ ...base, id: `${o.id}-status`, type: o.status === 'RETURNED' ? 'DEVOLUCAO' : 'CANCELAMENTO', title: o.status === 'RETURNED' ? 'Devolução para acompanhar' : 'Pedido cancelado', context: `Pedido ${o.externalId} • Revisar impacto da operação`, amountCents: o.totalAmountCents, slaVariant: 'info' });
      }
      return cases;
    },
  });
}
