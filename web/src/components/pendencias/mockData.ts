import {
  AlertTriangle,
  Ban,
  RotateCcw,
  Wallet,
  Zap,
  type LucideIcon,
} from 'lucide-react';

export type CaseType =
  | 'REPASSE'
  | 'CONTESTACAO'
  | 'DEVOLUCAO'
  | 'CANCELAMENTO'
  | 'ANOMALIA';

export type Marketplace = 'MERCADO_LIVRE' | 'SHOPEE';

export type SlaVariant = 'info' | 'warning' | 'danger';

export interface PendenciaCase {
  id: string;
  type: CaseType;
  marketplace: Marketplace;
  title: string;
  context: string;
  amountCents: number;
  slaLabel: string;
  slaVariant: SlaVariant;
  action: string;
  /** Quantos dias atrás o caso foi detectado (usado pelo filtro de período). */
  detectedDaysAgo: number;
}

export const CASE_TYPE_LABEL: Record<CaseType, string> = {
  REPASSE: 'Repasses',
  CONTESTACAO: 'Contestações',
  DEVOLUCAO: 'Devoluções',
  CANCELAMENTO: 'Cancelamentos',
  ANOMALIA: 'Anomalias',
};

export const CASE_TYPE_ICON: Record<CaseType, LucideIcon> = {
  REPASSE: Wallet,
  CONTESTACAO: AlertTriangle,
  DEVOLUCAO: RotateCcw,
  CANCELAMENTO: Ban,
  ANOMALIA: Zap,
};

// Accent color per type (HSL-friendly, matches design tokens vibe)
export const CASE_TYPE_ACCENT: Record<CaseType, { bg: string; fg: string; bar: string }> = {
  REPASSE:       { bg: 'bg-emerald-50',    fg: 'text-emerald-700',   bar: 'bg-emerald-500' },
  CONTESTACAO:   { bg: 'bg-amber-50',      fg: 'text-amber-700',     bar: 'bg-amber-500' },
  DEVOLUCAO:     { bg: 'bg-blue-50',       fg: 'text-blue-700',      bar: 'bg-blue-500' },
  CANCELAMENTO:  { bg: 'bg-rose-50',       fg: 'text-rose-700',      bar: 'bg-rose-500' },
  ANOMALIA:      { bg: 'bg-violet-50',     fg: 'text-violet-700',    bar: 'bg-violet-500' },
};

export const MARKETPLACE_LABEL: Record<Marketplace, string> = {
  MERCADO_LIVRE: 'Mercado Livre',
  SHOPEE: 'Shopee',
};

export const MOCK_CASES: PendenciaCase[] = [
  // ── Repasses ─────────────────────────────────────────────────────────────
  {
    id: 'rep-001',
    type: 'REPASSE',
    marketplace: 'MERCADO_LIVRE',
    title: 'R$ 4.827,50 a receber',
    context: 'Próximo repasse em 28/04 · 23 pedidos liquidados',
    amountCents: 482750,
    slaLabel: 'Em 5 dias',
    slaVariant: 'info',
    action: 'Ver pedidos',
    detectedDaysAgo: 2,
  },
  {
    id: 'rep-002',
    type: 'REPASSE',
    marketplace: 'SHOPEE',
    title: 'R$ 3.120,00 a receber',
    context: 'Liberação de escrow em 02/05 · 41 pedidos',
    amountCents: 312000,
    slaLabel: 'Em 9 dias',
    slaVariant: 'info',
    action: 'Ver detalhes',
    detectedDaysAgo: 3,
  },
  {
    id: 'rep-003',
    type: 'REPASSE',
    marketplace: 'MERCADO_LIVRE',
    title: 'R$ 2.380,00 a receber',
    context: 'Ciclo quinzenal ML · 12 pedidos confirmados',
    amountCents: 238000,
    slaLabel: 'Em 12 dias',
    slaVariant: 'info',
    action: 'Ver pedidos',
    detectedDaysAgo: 5,
  },
  {
    id: 'rep-004',
    type: 'REPASSE',
    marketplace: 'SHOPEE',
    title: 'R$ 2.513,00 a receber',
    context: 'Escrow liberando em blocos · 18 pedidos',
    amountCents: 251300,
    slaLabel: 'Em 14 dias',
    slaVariant: 'info',
    action: 'Ver detalhes',
    detectedDaysAgo: 4,
  },

  // ── Contestações ─────────────────────────────────────────────────────────
  {
    id: 'con-001',
    type: 'CONTESTACAO',
    marketplace: 'MERCADO_LIVRE',
    title: 'R$ 1.036,20 em fees não previstos',
    context: '4 pedidos com tarifa de classificação extra · acima do combinado',
    amountCents: 103620,
    slaLabel: '9 dias restantes',
    slaVariant: 'danger',
    action: 'Abrir contestação',
    detectedDaysAgo: 14,
  },
  {
    id: 'con-002',
    type: 'CONTESTACAO',
    marketplace: 'SHOPEE',
    title: 'R$ 127,80 em tarifa duplicada',
    context: 'Pedidos #SH-2298 e #SH-2301 · frete cobrado 2× no mesmo envio',
    amountCents: 12780,
    slaLabel: '18 dias restantes',
    slaVariant: 'warning',
    action: 'Abrir contestação',
    detectedDaysAgo: 18,
  },
  {
    id: 'con-003',
    type: 'CONTESTACAO',
    marketplace: 'MERCADO_LIVRE',
    title: 'R$ 83,40 cobrado a mais',
    context: 'Pedido #4521 · comissão 16% cobrada, padrão é 12%',
    amountCents: 8340,
    slaLabel: '24 dias restantes',
    slaVariant: 'warning',
    action: 'Abrir contestação',
    detectedDaysAgo: 6,
  },

  // ── Devoluções ───────────────────────────────────────────────────────────
  {
    id: 'dev-001',
    type: 'DEVOLUCAO',
    marketplace: 'SHOPEE',
    title: 'R$ 87,50 em devolução',
    context: 'Pedido #SH-2156 · reembolso parcial solicitado pelo comprador',
    amountCents: 8750,
    slaLabel: '3 dias p/ responder',
    slaVariant: 'danger',
    action: 'Responder',
    detectedDaysAgo: 4,
  },
  {
    id: 'dev-002',
    type: 'DEVOLUCAO',
    marketplace: 'MERCADO_LIVRE',
    title: 'R$ 189,90 em devolução',
    context: 'Pedido #4389 · cliente recusou entrega, aguardando retorno',
    amountCents: 18990,
    slaLabel: 'Em trânsito',
    slaVariant: 'info',
    action: 'Ver detalhes',
    detectedDaysAgo: 9,
  },

  // ── Cancelamentos ────────────────────────────────────────────────────────
  {
    id: 'can-001',
    type: 'CANCELAMENTO',
    marketplace: 'MERCADO_LIVRE',
    title: 'R$ 56,70 de frete não estornado',
    context: 'Pedido #4204 · cancelado após envio, frete segue cobrado',
    amountCents: 5670,
    slaLabel: '7 dias restantes',
    slaVariant: 'danger',
    action: 'Solicitar estorno',
    detectedDaysAgo: 22,
  },
  {
    id: 'can-002',
    type: 'CANCELAMENTO',
    marketplace: 'SHOPEE',
    title: 'R$ 34,20 de fee não estornada',
    context: 'Pedido #SH-2087 · comissão mantida em cancelamento pré-envio',
    amountCents: 3420,
    slaLabel: '15 dias restantes',
    slaVariant: 'warning',
    action: 'Abrir chamado',
    detectedDaysAgo: 45,
  },

  // ── Anomalias ────────────────────────────────────────────────────────────
  {
    id: 'ano-001',
    type: 'ANOMALIA',
    marketplace: 'MERCADO_LIVRE',
    title: 'Comissão 4p.p. acima do histórico',
    context: 'SKU CAM-1502 · média 11% · mês atual 15% em 3 pedidos',
    amountCents: 0,
    slaLabel: 'Detectado hoje',
    slaVariant: 'info',
    action: 'Investigar',
    detectedDaysAgo: 1,
  },
];

// ── Aggregated KPIs (computed from cases) ───────────────────────────────────

export interface KpiData {
  toReceiveCents: number;       // A receber
  toReceiveWindow: string;      // "Próximos 14 dias"
  inDisputeCents: number;       // Em disputa
  inDisputeCount: number;
  lostCents: number;            // Perdido
  lostWindow: string;           // "Últimos 30 dias"
  atRiskCents: number;          // Em risco
  atRiskCount: number;          // SLA < 10 dias
}

export const KPI_DATA: KpiData = {
  toReceiveCents: 1284050,
  toReceiveWindow: 'Próximos 14 dias',
  inDisputeCents: 133740,
  inDisputeCount: 5,
  lostCents: 89240,
  lostWindow: 'Últimos 30 dias',
  atRiskCents: 112370,
  atRiskCount: 2,
};

export function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function countByType(cases: PendenciaCase[]): Record<CaseType, number> {
  return cases.reduce(
    (acc, c) => {
      acc[c.type] = (acc[c.type] ?? 0) + 1;
      return acc;
    },
    { REPASSE: 0, CONTESTACAO: 0, DEVOLUCAO: 0, CANCELAMENTO: 0, ANOMALIA: 0 } as Record<CaseType, number>,
  );
}
