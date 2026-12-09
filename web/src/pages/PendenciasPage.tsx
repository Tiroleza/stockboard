import { usePendingCases } from '@/hooks/usePendingCases';
import { Button } from '@/components/ui/button';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Wallet, AlertCircle, TrendingDown, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CaseCard } from '@/components/pendencias/CaseCard';
import { useTopbarStore } from '@/stores/topbar.store';
import {
  CASE_TYPE_LABEL,
  CASE_TYPE_ACCENT,
  MARKETPLACE_LABEL,
  countByType,
  formatBRL,
  type CaseType,
  type PendenciaCase,
} from '@/components/pendencias/mockData';

// Priority sort
// Bigger value × shorter SLA wins. Keeps the user's attention at the top.

const SLA_WEIGHT = { danger: 3, warning: 2, info: 1 } as const;

function prioritySort(a: PendenciaCase, b: PendenciaCase): number {
  const weightDiff = SLA_WEIGHT[b.slaVariant] - SLA_WEIGHT[a.slaVariant];
  if (weightDiff !== 0) return weightDiff;
  return b.amountCents - a.amountCents;
}

// KPI strip

interface KpiCardProps {
  label: string;
  value: string;
  caption: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  tone: 'primary' | 'secondary' | 'muted' | 'destructive';
}

const TONE_CLASSES: Record<KpiCardProps['tone'], { icon: string; value: string }> = {
  primary:     { icon: 'bg-primary/10 text-primary',     value: 'text-foreground' },
  secondary:   { icon: 'bg-amber-100 text-amber-700',    value: 'text-foreground' },
  muted:       { icon: 'bg-muted text-muted-foreground', value: 'text-muted-foreground' },
  destructive: { icon: 'bg-rose-100 text-rose-700',      value: 'text-foreground' },
};

function KpiCard({ label, value, caption, icon: Icon, tone }: KpiCardProps) {
  const c = TONE_CLASSES[tone];
  return (
    <div className="rounded-2xl border border-border/50 bg-card p-4 shadow-ambient-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <p className={cn('mt-1 font-manrope text-2xl font-bold leading-tight', c.value)}>
            {value}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">{caption}</p>
        </div>
        <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', c.icon)} aria-hidden="true">
          <Icon className="h-4 w-4" strokeWidth={2.25} />
        </div>
      </div>
    </div>
  );
}

function KpiStrip({ cases }: { cases: PendenciaCase[] }) {
  const total = (types: CaseType[]) => cases.filter(c => types.includes(c.type)).reduce((sum, c) => sum + c.amountCents, 0);
  const KPI_DATA = {
    toReceiveCents: total(['REPASSE']), toReceiveWindow: 'Vendas sem pagamento conciliado',
    inDisputeCents: total(['CONTESTACAO']), inDisputeCount: cases.filter(c => c.type === 'CONTESTACAO').length,
    lostCents: total(['ANOMALIA']), lostWindow: 'Prejuízo nas vendas com margem negativa',
    atRiskCents: total(['DEVOLUCAO', 'CANCELAMENTO']), atRiskCount: cases.filter(c => ['DEVOLUCAO', 'CANCELAMENTO'].includes(c.type)).length,
  };
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <KpiCard
        label="A receber"
        value={formatBRL(KPI_DATA.toReceiveCents)}
        caption={KPI_DATA.toReceiveWindow}
        icon={Wallet}
        tone="primary"
      />
      <KpiCard
        label="Em disputa"
        value={formatBRL(KPI_DATA.inDisputeCents)}
        caption={`${KPI_DATA.inDisputeCount} casos abertos`}
        icon={AlertCircle}
        tone="secondary"
      />
      <KpiCard
        label="Perdido"
        value={formatBRL(KPI_DATA.lostCents)}
        caption={KPI_DATA.lostWindow}
        icon={TrendingDown}
        tone="muted"
      />
      <KpiCard
        label="Em risco"
        value={formatBRL(KPI_DATA.atRiskCents)}
        caption={`${KPI_DATA.atRiskCount} cancelamentos e devoluções`}
        icon={Clock}
        tone="destructive"
      />
    </div>
  );
}

// Feed with chip filters

const FILTER_ORDER: (CaseType | 'ALL')[] = [
  'ALL',
  'REPASSE',
  'CONTESTACAO',
  'DEVOLUCAO',
  'CANCELAMENTO',
  'ANOMALIA',
];

interface PendenciasFeedProps {
  cases: PendenciaCase[];
  active: CaseType | 'ALL';
  onActiveChange: (v: CaseType | 'ALL') => void;
}

function PendenciasFeed({ cases, active, onActiveChange }: PendenciasFeedProps) {
  const counts = useMemo(() => countByType(cases), [cases]);
  const filtered = active === 'ALL' ? cases : cases.filter((c) => c.type === active);
  const sorted = [...filtered].sort(prioritySort);

  return (
    <div>
      {/* Filter chips */}
      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Categorias">
        {FILTER_ORDER.map((key) => {
          const count = key === 'ALL' ? cases.length : counts[key];
          const isActive = active === key;
          const accent = key !== 'ALL' ? CASE_TYPE_ACCENT[key] : null;
          return (
            <button
              key={key}
              role="tab"
              aria-selected={isActive}
              onClick={() => onActiveChange(key)}
              className={cn(
                'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all',
                'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                isActive
                  ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                  : 'border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground',
              )}
            >
              {accent && !isActive && (
                <span aria-hidden="true" className={cn('h-2 w-2 rounded-full', accent.bar)} />
              )}
              {key === 'ALL' ? 'Todas' : CASE_TYPE_LABEL[key]}
              <span
                className={cn(
                  'inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold',
                  isActive ? 'bg-primary-foreground text-primary' : 'bg-muted text-muted-foreground',
                )}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Feed */}
      {sorted.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/60 bg-background/40 px-6 py-12 text-center text-sm text-muted-foreground">
          Nenhum caso no período selecionado.
        </div>
      ) : (
        <div className="space-y-2.5">
          {sorted.map((c) => (
            <CaseCard key={c.id} data={c} showTypeBar showTypeTag={active === 'ALL'} />
          ))}
        </div>
      )}
    </div>
  );
}

// Page

export default function PendenciasPage() {
  const [searchParams] = useSearchParams();
  const periodDays = parseInt(searchParams.get('period') ?? '30', 10);

  const pending = usePendingCases(periodDays);
  const casesInPeriod = useMemo(() => pending.data ?? [], [pending.data]);

  const [activeFilter, setActiveFilter] = useState<CaseType | 'ALL'>('ALL');

  // Register export config in topbar

  const setExportConfig = useTopbarStore((s) => s.setExportConfig);

  useEffect(() => {
    const visible = activeFilter === 'ALL'
      ? casesInPeriod
      : casesInPeriod.filter((c) => c.type === activeFilter);

    if (visible.length === 0) {
      setExportConfig(null);
      return;
    }

    setExportConfig({
      data: [...visible].sort(prioritySort).map((c) => ({
        tipo: CASE_TYPE_LABEL[c.type],
        marketplace: MARKETPLACE_LABEL[c.marketplace],
        titulo: c.title,
        contexto: c.context,
        valor: formatBRL(c.amountCents),
        sla: c.slaLabel,
        acao: c.action,
      })),
      columns: [
        { key: 'tipo',        label: 'Tipo' },
        { key: 'marketplace', label: 'Marketplace' },
        { key: 'titulo',      label: 'Título' },
        { key: 'contexto',    label: 'Contexto' },
        { key: 'valor',       label: 'Valor' },
        { key: 'sla',         label: 'SLA' },
        { key: 'acao',        label: 'Ação sugerida' },
      ],
      filenameBase: 'pendencias-stockboard',
      title: 'Pendências',
      merchantName: 'StockBoard',
      period: `${periodDays} dias`,
    });

    return () => setExportConfig(null);
  }, [casesInPeriod, activeFilter, periodDays, setExportConfig]);

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="font-manrope text-3xl font-bold tracking-tight text-foreground">
          Pendências
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Repasses a receber, casos a contestar, devoluções, cancelamentos e anomalias — tudo que precisa da sua atenção.
        </p>
      </div>

      {pending.isLoading && <p>Carregando pendências…</p>}
      {pending.isError && <div role="alert">Não foi possível consultar as pendências. <Button onClick={() => void pending.refetch()}>Tentar novamente</Button></div>}
      {/* KPI strip */}
      <div className="mb-6">
        <KpiStrip cases={casesInPeriod} />
      </div>

      {/* Feed with chip filters */}
      <PendenciasFeed
        cases={casesInPeriod}
        active={activeFilter}
        onActiveChange={setActiveFilter}
      />
    </div>
  );
}
