import type { KpiResponse } from '../financial/types';

const topicPatterns = [
  ['cash', /\b(caixa|fluxo|repasse[s]?|recebimento[s]?|recebi|pagamento[s]?|conciliacao)\b/],
  ['margin', /\b(margem|margens|lucro[s]?|prejuizo[s]?|lucratividade)\b/],
  ['costs', /\b(taxa[s]?|tarifa[s]?|frete[s]?|custo[s]?|comissao|comissoes|economizar)\b/],
  ['summary', /\b(resumo|panorama|desempenho|insight[s]?)\b/],
  ['sales', /\b(venda[s]?|vendi|vender|faturamento|receita|ticket|canal|canais|marketplace[s]?|pedido[s]?)\b/],
] as const;

type Topic = typeof topicPatterns[number][0];

const marketplaceNames = {
  MERCADO_LIVRE: 'Mercado Livre',
  SHOPEE: 'Shopee',
  AMAZON: 'Amazon',
  MAGAZINE_LUIZA: 'Magazine Luiza',
};

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 });
const money = (cents: number) => currency.format(cents / 100);

export function getAssistantTopic(message: string): Topic | undefined {
  const normalized = message.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
  return topicPatterns.find(([, pattern]) => pattern.test(normalized))?.[0];
}

export function renderInsight(topic: Topic, data: KpiResponse): string[] {
  if (data.orderVolume === 0) {
    return [
      'Ainda não há pedidos pagos, enviados ou entregues no período selecionado.',
      'Experimente um período maior ou confira a última sincronização em Conexões.',
    ];
  }

  const sales = `O painel registrou ${money(data.totalRevenueCents)} em receita bruta em ${data.orderVolume} ${data.orderVolume === 1 ? 'pedido' : 'pedidos'}. O ticket médio foi de ${money(data.averageTicketCents)}.`;

  switch (topic) {
    case 'summary':
      return [sales, 'Para avaliar o resultado, revise a margem depois dos custos e compare os repasses registrados com os extratos dos canais.'];
    case 'sales': {
      const channels = [...data.byMarketplace].sort((a, b) => b.totalRevenueCents - a.totalRevenueCents);
      return [
        sales,
        ...channels.map(channel => `${marketplaceNames[channel.marketplace]}: ${money(channel.totalRevenueCents)} em receita bruta.`),
        'Compare a margem de cada canal junto com o volume de vendas para entender quanto sobra por pedido.',
      ];
    }
    case 'margin':
      return [
        data.financialAvailable && data.averageMarginPercent !== null && data.netProfitCents !== null
          ? `Com os custos registrados na demonstração, a margem estimada foi de ${percent.format(data.averageMarginPercent / 10_000)} e o lucro estimado foi de ${money(data.netProfitCents)}.`
          : 'A margem está indisponível nos indicadores desta loja. Para estimá-la, reúna o custo do produto, as comissões, as demais tarifas e o frete pago pelo vendedor.',
        'Revise primeiro os pedidos com margem baixa ou negativa e confira se todos os custos foram registrados.',
      ];
    case 'costs':
      return [
        `Nos pedidos do período, foram registrados ${money(data.totalCommissionCents)} em comissões, ${money(data.totalShippingCents)} em frete e ${money(data.totalOtherFeesCents)} em outras tarifas.`,
        'Compare esses custos por canal e confira se os lançamentos estão completos antes de ajustar preços.',
      ];
    case 'cash':
      return [
        data.financialAvailable
          ? `Na demonstração, ${percent.format(data.matchRate / 100)} dos pedidos elegíveis têm pagamentos registrados que batem com o valor do pedido.`
          : 'A conciliação de repasses está indisponível nos indicadores desta loja.',
        'Compare as datas e os valores dos repasses com o extrato. O saldo em caixa depende das entradas e saídas efetivas.',
      ];
  }
}
