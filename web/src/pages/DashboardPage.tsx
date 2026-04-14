import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, TrendingUp } from 'lucide-react';

import { useKpis, type MarketplaceKpi } from '@/hooks/useKpis';
import { useKpiTimeline } from '@/hooks/useKpiTimeline';
import { useChannelFees, type ChannelFee } from '@/hooks/useChannelFees';
import { useTopbarStore } from '@/stores/topbar.store';
import { STRINGS } from '@/lib/constants/strings';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

// ─── Constants ───────────────────────────────────────────────────────────────

const MARKETPLACE_COLORS: Record<string, string> = {
  MERCADO_LIVRE: '#4c6455',
  SHOPEE: '#8d4e2d',
};

const DONUT_COLORS = ['#4c6455', '#8d4e2d', '#735c00'];

const BREAKDOWN_COLORS = {
  profit: '#4c6455',
  commission: '#b45309',
  shipping: '#6b7280',
  otherFees: '#9f1239',
  productCost: '#475569',
} as const;

const BREAKDOWN_LABELS: Record<string, string> = {
  profit: 'Lucro Líquido',
  commission: 'Comissão',
  shipping: 'Frete',
  otherFees: 'Outras Taxas',
  productCost: 'Custo Produto',
};

// ─── Formatting helpers ────────────────────────────────────────────────────────

function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatBRLCompact(cents: number): string {
  const value = cents / 100;
  if (value >= 1000) {
    return `R$ ${(value / 1000).toFixed(1).replace('.', ',')}k`;
  }
  return formatBRL(cents);
}

function formatMargin(val: number | null): string {
  if (val === null) return STRINGS.dashboard.kpis.marginNull;
  return (val / 100).toFixed(1) + '%';
}

function formatMarketplaceLabel(marketplace: MarketplaceKpi['marketplace']): string {
  return STRINGS.dashboard.marketplaceLabels[marketplace];
}

// ─── KPI Card skeleton ────────────────────────────────────────────────────────

function KpiCardSkeleton() {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="h-3 w-24 animate-pulse rounded bg-muted" />
        <div className="mt-3 h-9 w-36 animate-pulse rounded bg-muted" />
        <div className="mt-4 space-y-2">
          <div className="h-3 w-28 animate-pulse rounded bg-muted" />
          <div className="h-3 w-24 animate-pulse rounded bg-muted" />
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Chart skeleton ───────────────────────────────────────────────────────────

function ChartSkeleton() {
  return (
    <Card>
      <CardHeader>
        <div className="h-5 w-48 animate-pulse rounded bg-muted" />
      </CardHeader>
      <CardContent>
        <div className="h-64 w-full animate-pulse rounded bg-muted" />
      </CardContent>
    </Card>
  );
}

// ─── Error state ──────────────────────────────────────────────────────────────

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-xl bg-destructive/5 p-10 text-center">
      <AlertCircle className="h-10 w-10 text-destructive" aria-hidden="true" />
      <div className="space-y-1">
        <p className="text-base font-semibold text-foreground">
          {STRINGS.dashboard.error.title}
        </p>
        <p className="text-sm text-muted-foreground">
          {STRINGS.dashboard.error.description}
        </p>
      </div>
      <Button variant="outline" onClick={onRetry}>
        {STRINGS.errors.retry}
      </Button>
    </div>
  );
}

// ─── Sparkline ────────────────────────────────────────────────────────────────

type SparklineVariant = 'green' | 'gray' | 'red';

const SPARKLINE_PALETTE: Record<SparklineVariant, { stroke: string; fillColor: string }> = {
  green: { stroke: '#4c6455', fillColor: '#86efac' }, // verde mais claro para o fill
  gray:  { stroke: '#9ca3af', fillColor: '#9ca3af' },
  red:   { stroke: '#b91c1c', fillColor: '#b91c1c' },
};

interface SparklineProps {
  data: number[];
  variant?: SparklineVariant;
  uid: string;
}

function Sparkline({ data, variant = 'green', uid }: SparklineProps) {
  const chartData = data.map((v) => ({ v }));
  const { stroke, fillColor } = SPARKLINE_PALETTE[variant];
  const gradientId = `spark-grad-${uid}`;
  return (
    <ResponsiveContainer width={102} height={52}>
      <AreaChart data={chartData} margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={fillColor} stopOpacity={0.55} />
            <stop offset="100%" stopColor={fillColor} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area
          type="monotone"
          dataKey="v"
          stroke={stroke}
          strokeWidth={1.5}
          fill={`url(#${gradientId})`}
          dot={false}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

// ─── KPI Card with marketplace breakdown ─────────────────────────────────────

interface KpiCardProps {
  label: string;
  value: string;
  breakdown?: { marketplace: string; value: string; color: string }[];
  trend?: string;
  sparkline?: number[];
  sparklineVariant?: SparklineVariant;
  sparklineUid?: string;
}

function KpiCard({ label, value, breakdown, trend, sparkline, sparklineVariant, sparklineUid }: KpiCardProps) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          {sparkline && sparklineUid && (
            <Sparkline data={sparkline} variant={sparklineVariant} uid={sparklineUid} />
          )}
        </div>
        <p className="mt-0 font-manrope text-3xl font-bold tabular-nums tracking-tight text-foreground">
          {value}
        </p>

        {trend && (
          <div className="mt-2 flex items-center gap-1">
            <TrendingUp className="h-3 w-3 text-primary" strokeWidth={2} />
            <span className="text-xs font-medium text-primary">{trend}</span>
          </div>
        )}

        {breakdown && breakdown.length > 0 && (
          <div className="mt-4 space-y-1.5">
            {breakdown.map((item) => (
              <div key={item.marketplace} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-muted-foreground">{item.marketplace}</span>
                </div>
                <span className="tabular-nums font-medium text-foreground">{item.value}</span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Revenue Trend Chart ──────────────────────────────────────────────────────

function formatDateLabel(iso: string, totalPoints: number): string {
  const d = new Date(iso);
  if (totalPoints <= 9) {
    return d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
  }
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function RevenueTrendChart({ globalPeriod }: { globalPeriod: string }) {
  const { data: points, isLoading, isError } = useKpiTimeline(globalPeriod);

  const chartData = useMemo(() => {
    if (!points?.length) return [];
    return points.map((pt) => {
      const row: Record<string, string | number> = {
        label: formatDateLabel(pt.date, points.length),
        ml: 0,
        shopee: 0,
      };
      for (const { marketplace, revenueCents } of pt.byMarketplace) {
        if (marketplace === 'MERCADO_LIVRE') row.ml = revenueCents;
        else if (marketplace === 'SHOPEE') row.shopee = revenueCents;
      }
      return row;
    });
  }, [points]);

  const mlTotal = useMemo(() => chartData.reduce((s, d) => s + ((d.ml as number) ?? 0), 0), [chartData]);
  const shopeeTotal = useMemo(() => chartData.reduce((s, d) => s + ((d.shopee as number) ?? 0), 0), [chartData]);

  const interval = chartData.length > 20 ? 4 : chartData.length > 9 ? 2 : 0;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="font-manrope text-lg font-semibold">Receita por Canal</CardTitle>
            <CardDescription className="mt-0.5">Evolução de receita agregada por marketplace</CardDescription>
          </div>
        </div>
        {/* Compact legend + totals */}
        <div className="flex items-center gap-5 mt-2">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-5 rounded-full" style={{ backgroundColor: '#4c6455' }} />
            <span className="text-xs text-muted-foreground">Mercado Livre</span>
            {!isLoading && (
              <span className="text-xs font-semibold text-foreground ml-1">
                {(mlTotal / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-5 rounded-full" style={{ backgroundColor: '#8d4e2d' }} />
            <span className="text-xs text-muted-foreground">Shopee</span>
            {!isLoading && (
              <span className="text-xs font-semibold text-foreground ml-1">
                {(shopeeTotal / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })}
              </span>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <div className="h-[260px] rounded-lg bg-muted/40 animate-pulse" />
        ) : isError ? (
          <div className="h-[260px] flex items-center justify-center text-sm text-muted-foreground">
            Não foi possível carregar os dados de receita.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={chartData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                interval={interval}
              />
              <YAxis
                tickFormatter={(v: number) => {
                  const reais = v / 100;
                  return reais >= 1000 ? `R$${(reais / 1000).toFixed(0)}k` : `R$${reais.toFixed(0)}`;
                }}
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={48}
                tickCount={4}
              />
              <Tooltip
                formatter={(value, name) => [
                  Number(value as number / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
                  name === 'ml' ? 'Mercado Livre' : 'Shopee',
                ]}
                contentStyle={{
                  background: 'hsl(var(--popover))',
                  border: 'none',
                  boxShadow: '0 8px 30px rgba(71,71,63,0.12)',
                  borderRadius: '10px',
                  fontSize: '12px',
                  color: 'hsl(var(--popover-foreground))',
                  padding: '8px 12px',
                }}
                cursor={{ stroke: 'hsl(var(--border))', strokeWidth: 1 }}
              />
              <Line
                type="monotone"
                dataKey="ml"
                stroke="#4c6455"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, fill: '#4c6455', strokeWidth: 0 }}
              />
              <Line
                type="monotone"
                dataKey="shopee"
                stroke="#8d4e2d"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, fill: '#8d4e2d', strokeWidth: 0 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Performance Matrix (Bar Chart) ──────────────────────────────────────────

function PerformanceMatrix({ byMarketplace }: { byMarketplace: MarketplaceKpi[] }) {
  const chartData = byMarketplace.map((mp) => ({
    name: formatMarketplaceLabel(mp.marketplace),
    value: mp.totalRevenueCents / 100,
    fill: MARKETPLACE_COLORS[mp.marketplace] ?? '#4c6455',
  }));

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="font-manrope text-lg font-semibold">
              Matriz de Performance
            </CardTitle>
            <CardDescription>Receita agregada por marketplace</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={chartData} margin={{ top: 8, right: 8, left: 8, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e8e6e1" vertical={false} />
            <XAxis
              dataKey="name"
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(v: number) =>
                v >= 1000
                  ? `R$ ${(v / 1000).toFixed(0)}k`
                  : `R$ ${v}`
              }
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={72}
            />
            <Tooltip
              formatter={(value) => [
                Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
                'Receita',
              ]}
              contentStyle={{
                background: 'hsl(var(--popover))',
                border: 'none',
                boxShadow: '0 8px 30px rgba(71,71,63,0.12)',
                borderRadius: '12px',
                color: 'hsl(var(--popover-foreground))',
              }}
              cursor={{ fill: 'hsl(var(--accent))' }}
            />
            <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={56}>
              {chartData.map((entry, i) => (
                <Cell key={i} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

// ─── Channel Distribution (Donut Chart) ──────────────────────────────────────

function ChannelDistribution({ byMarketplace }: { byMarketplace: MarketplaceKpi[] }) {
  const totalRevenue = byMarketplace.reduce((sum, mp) => sum + mp.totalRevenueCents, 0);

  const chartData = byMarketplace.flatMap((mp) => {
    const label = formatMarketplaceLabel(mp.marketplace);
    return [
      { name: `${label} — Lucro`, key: 'profit', value: Math.max(0, mp.netProfitCents), mp: mp.marketplace },
      { name: `${label} — Comissão`, key: 'commission', value: mp.totalCommissionCents, mp: mp.marketplace },
      { name: `${label} — Frete`, key: 'shipping', value: mp.totalShippingCents, mp: mp.marketplace },
      { name: `${label} — Outras Taxas`, key: 'otherFees', value: mp.totalOtherFeesCents, mp: mp.marketplace },
      { name: `${label} — Custo`, key: 'productCost', value: mp.totalProductCostCents, mp: mp.marketplace },
    ].filter((d) => d.value > 0);
  });

  const legendItems = Object.entries(BREAKDOWN_COLORS).map(([key, color]) => ({
    key,
    color,
    label: BREAKDOWN_LABELS[key],
    total: chartData.filter((d) => d.key === key).reduce((s, d) => s + d.value, 0),
  })).filter((item) => item.total > 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-manrope text-lg font-semibold">
          Distribuição por Canal
        </CardTitle>
        <CardDescription>Composição de receita por marketplace</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-center">
          <div className="relative">
            <ResponsiveContainer width={195} height={195}>
              <PieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={54}
                  outerRadius={85}
                  dataKey="value"
                  strokeWidth={1}
                  stroke="hsl(var(--background))"
                >
                  {chartData.map((entry, i) => (
                    <Cell key={i} fill={BREAKDOWN_COLORS[entry.key as keyof typeof BREAKDOWN_COLORS]} opacity={entry.mp === 'SHOPEE' ? 0.7 : 1} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: number) => formatBRL(value)}
                  contentStyle={{ fontSize: '12px', borderRadius: '8px' }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-manrope text-sm font-bold text-foreground">{formatBRLCompact(totalRevenue)}</span>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                receita
              </span>
            </div>
          </div>

          {/* Breakdown legend */}
          <div className="mt-4 w-full space-y-1.5">
            {legendItems.map((item) => (
              <div key={item.key} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-xs text-foreground">{item.label}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {totalRevenue > 0 ? Math.round((item.total / totalRevenue) * 100) : 0}%
                  </span>
                  <span className="text-xs font-semibold tabular-nums text-foreground w-20 text-right">
                    {formatBRLCompact(item.total)}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Per-marketplace totals */}
          <div className="mt-3 w-full border-t border-border pt-3 space-y-1">
            {byMarketplace.map((mp) => (
              <div key={mp.marketplace} className="flex items-center justify-between">
                <span className="text-xs font-medium text-foreground">{formatMarketplaceLabel(mp.marketplace)}</span>
                <span className="text-xs font-semibold tabular-nums text-foreground">{formatBRL(mp.totalRevenueCents)}</span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Channel Fees Hub ────────────────────────────────────────────────────────

const FEE_ORDER = [
  'commission',
  'subsidizedShipping',
  'fixedFee',
  'advancePayment',
] as const;

const FEE_LABELS: Record<string, string> = {
  commission:         'Comissão',
  subsidizedShipping: 'Frete subsidiado',
  fixedFee:           'Taxa fixa',
  advancePayment:     'Antecipação',
  adjustment:         'Ajuste',
};

function formatFeeValue(fee: ChannelFee | undefined): string {
  if (!fee || fee.value === null) return '—';
  if (fee.unit === 'percent') return `${(fee.value / 100).toFixed(2)}%`;
  return (fee.value / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function MarketplaceHub() {
  const { data, isLoading } = useChannelFees();

  return (
    <Card className="h-full">
      <CardHeader className="pb-2">
        <CardTitle className="font-manrope text-lg font-semibold">Taxas por Canal</CardTitle>
        <CardDescription>Comissões e descontos por marketplace</CardDescription>
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <div className="space-y-2">
            <div className="flex gap-2 pb-1">
              <div className="h-3 flex-1 animate-pulse rounded bg-muted" />
              <div className="h-3 w-16 animate-pulse rounded bg-muted" />
              <div className="h-3 w-16 animate-pulse rounded bg-muted" />
            </div>
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex gap-2">
                <div className="h-3 flex-1 animate-pulse rounded bg-muted" />
                <div className="h-3 w-16 animate-pulse rounded bg-muted" />
                <div className="h-3 w-16 animate-pulse rounded bg-muted" />
              </div>
            ))}
          </div>
        ) : data ? (
          <table className="w-full text-xs" aria-label="Taxas por canal">
            <thead>
              <tr className="border-b border-border/60">
                <th scope="col" className="pb-2 text-left font-medium text-muted-foreground w-1/2">
                  Taxa
                </th>
                {data.map((channel) => (
                  <th key={channel.marketplace} scope="col" className="pb-2 text-right font-medium">
                    <div className="flex items-center justify-end gap-1">
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: MARKETPLACE_COLORS[channel.marketplace] }}
                        aria-hidden="true"
                      />
                      <span className="text-foreground">
                        {STRINGS.connections.marketplace[channel.marketplace]}
                      </span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {FEE_ORDER.map((type) => (
                <tr key={type} className="hover:bg-muted/30">
                  <td className="py-2 pr-2 text-muted-foreground">
                    {FEE_LABELS[type]}
                  </td>
                  {data.map((channel) => {
                    const fee = channel.fees.find((f) => f.type === type);
                    return (
                      <td
                        key={channel.marketplace}
                        className="py-2 text-right tabular-nums font-medium text-foreground"
                      >
                        {formatFeeValue(fee)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </CardContent>
    </Card>
  );
}

// ─── Margin Decomposition ─────────────────────────────────────────────────────

function pct(part: number, total: number): string {
  if (total === 0) return '—';
  return `${((part / total) * 100).toFixed(1)}%`;
}

function MarginDecomposition({ byMarketplace }: { byMarketplace: MarketplaceKpi[] }) {
  const s = STRINGS.dashboard.marginDecomposition;

  type Row = {
    label: string;
    getValue: (mp: MarketplaceKpi) => number;
    isDeduction?: boolean;
    isResult?: boolean;
    nullable?: boolean;
  };

  const rows: Row[] = [
    {
      label: s.grossRevenue,
      getValue: (mp) => mp.totalRevenueCents,
    },
    {
      label: s.commission,
      getValue: (mp) => mp.totalCommissionCents,
      isDeduction: true,
    },
    {
      label: s.shipping,
      getValue: (mp) => mp.totalShippingCents,
      isDeduction: true,
    },
    {
      label: s.otherFees,
      getValue: (mp) => mp.totalOtherFeesCents,
      isDeduction: true,
    },
    {
      label: s.productCost,
      getValue: (mp) => mp.totalProductCostCents,
      isDeduction: true,
      nullable: true,
    },
    {
      label: s.netProfit,
      getValue: (mp) => mp.netProfitCents,
      isResult: true,
    },
  ];

  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="pb-2 shrink-0">
        <CardTitle className="font-manrope text-lg font-semibold">{s.title}</CardTitle>
        <CardDescription>{s.subtitle}</CardDescription>
      </CardHeader>
      <CardContent className="pt-0 flex-1 min-h-0 overflow-x-auto">
        <table className="w-full h-full" aria-label={s.title}>
          <thead>
            <tr className="border-b border-border/40">
              <th scope="col" className="pb-1.5 w-2/5" />
              {byMarketplace.map((mp) => (
                <th key={mp.marketplace} scope="col" className="pb-1.5 text-right text-xs font-medium">
                  <div className="flex items-center justify-end gap-1">
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: MARKETPLACE_COLORS[mp.marketplace] }}
                      aria-hidden="true"
                    />
                    <span className="text-foreground">{formatMarketplaceLabel(mp.marketplace)}</span>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              const isLastBeforeResult = i === rows.length - 2;
              return (
                <>
                  {isLastBeforeResult && (
                    <tr key="divider" aria-hidden="true">
                      <td colSpan={byMarketplace.length + 1} className="py-0.5">
                        <div className="border-t border-border/60" />
                      </td>
                    </tr>
                  )}
                  <tr key={row.label} className={row.isResult ? 'font-semibold' : ''}>
                    <td className={`py-1 pr-3 text-xs ${row.isResult ? 'text-foreground' : 'text-muted-foreground'}`}>
                      <span className="mr-0.5 select-none font-mono">
                        {row.isResult ? '=' : row.isDeduction ? '−' : '\u00A0'}
                      </span>
                      {row.label}
                    </td>
                    {byMarketplace.map((mp) => {
                      const value = row.getValue(mp);
                      const isNull = row.nullable && value === 0;
                      const isNegative = row.isResult && value < 0;

                      return (
                        <td
                          key={mp.marketplace}
                          className={`py-1 text-right tabular-nums text-xs ${
                            row.isResult
                              ? isNegative ? 'text-red-600' : 'text-emerald-700'
                              : 'text-foreground'
                          }`}
                        >
                          {isNull ? (
                            <span className="text-muted-foreground italic text-[10px]">{s.costMissing}</span>
                          ) : (
                            <>
                              {formatBRL(value)}
                              {' '}
                              <span className={`text-[10px] ${row.isResult ? (isNegative ? 'text-red-400' : 'text-emerald-500') : 'text-muted-foreground'}`}>
                                {row.isResult ? formatMargin(mp.averageMarginPercent) : pct(value, mp.totalRevenueCents)}
                              </span>
                            </>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                </>
              );
            })}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const [searchParams] = useSearchParams();
  const activePeriod = searchParams.get('period') ?? '30';
  const { data, isLoading, isError, refetch } = useKpis(activePeriod);
  const s = STRINGS.dashboard;

  // Placeholder sparkline series (7 data points leading up to current value).
  // Replace with real time-series data from the API once available.

  // Revenue — ascending trend → green
  const revenueSparkline = data
    ? [
        data.totalRevenueCents * 0.70,
        data.totalRevenueCents * 0.76,
        data.totalRevenueCents * 0.73,
        data.totalRevenueCents * 0.82,
        data.totalRevenueCents * 0.88,
        data.totalRevenueCents * 0.94,
        data.totalRevenueCents,
      ]
    : undefined;

  // Margin — flat / oscillating → gray
  const marginSparkline = data?.averageMarginPercent != null
    ? [
        data.averageMarginPercent * 1.02,
        data.averageMarginPercent * 0.97,
        data.averageMarginPercent * 1.03,
        data.averageMarginPercent * 0.98,
        data.averageMarginPercent * 1.01,
        data.averageMarginPercent * 0.99,
        data.averageMarginPercent,
      ]
    : undefined;

  // Orders — ascending trend → green
  const ordersSparkline = data
    ? [
        data.orderVolume * 0.65,
        data.orderVolume * 0.72,
        data.orderVolume * 0.69,
        data.orderVolume * 0.79,
        data.orderVolume * 0.86,
        data.orderVolume * 0.93,
        data.orderVolume,
      ]
    : undefined;

  // Ticket — descending trend (started higher, came down) → red
  const ticketSparkline = data
    ? [
        data.averageTicketCents * 1.14,
        data.averageTicketCents * 1.10,
        data.averageTicketCents * 1.12,
        data.averageTicketCents * 1.07,
        data.averageTicketCents * 1.04,
        data.averageTicketCents * 1.02,
        data.averageTicketCents,
      ]
    : undefined;

  // Build KPI card breakdowns from marketplace data
  const revenueBreakdown = data?.byMarketplace.map((mp) => ({
    marketplace: formatMarketplaceLabel(mp.marketplace),
    value: formatBRLCompact(mp.totalRevenueCents),
    color: MARKETPLACE_COLORS[mp.marketplace] ?? '#4c6455',
  }));

  const orderBreakdown = data?.byMarketplace.map((mp) => ({
    marketplace: formatMarketplaceLabel(mp.marketplace),
    value: mp.orderVolume.toLocaleString('pt-BR'),
    color: MARKETPLACE_COLORS[mp.marketplace] ?? '#4c6455',
  }));

  const ticketBreakdown = data?.byMarketplace.map((mp) => ({
    marketplace: formatMarketplaceLabel(mp.marketplace),
    value: formatBRL(mp.averageTicketCents),
    color: MARKETPLACE_COLORS[mp.marketplace] ?? '#4c6455',
  }));

  const marginBreakdown = data?.byMarketplace.map((mp) => ({
    marketplace: formatMarketplaceLabel(mp.marketplace),
    value: formatMargin(mp.averageMarginPercent),
    color: MARKETPLACE_COLORS[mp.marketplace] ?? '#4c6455',
  }));

  const setExportConfig = useTopbarStore((s) => s.setExportConfig);

  useEffect(() => {
    if (!data) return;
    setExportConfig({
      data: data.byMarketplace.map((mp) => ({
        marketplace: formatMarketplaceLabel(mp.marketplace),
        revenue: formatBRL(mp.totalRevenueCents),
        orders: mp.orderVolume.toLocaleString('pt-BR'),
        ticket: formatBRL(mp.averageTicketCents),
        margin: formatMargin(mp.averageMarginPercent),
        matchRate: `${mp.matchRate.toFixed(1)}%`,
      })),
      columns: [
        { key: 'marketplace', label: s.comparison.colMarketplace },
        { key: 'revenue',     label: s.comparison.colRevenue },
        { key: 'orders',      label: s.comparison.colOrders },
        { key: 'ticket',      label: s.comparison.colTicket },
        { key: 'margin',      label: s.comparison.colMargin },
        { key: 'matchRate',   label: s.comparison.colMatchRate },
      ],
      filenameBase: 'dashboard-stockboard',
      title: s.title,
      merchantName: 'StockBoard',
      period: `${activePeriod} dias`,
    });
    return () => setExportConfig(null);
  }, [data, activePeriod]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div>
        <h1 className="font-manrope text-3xl font-bold tracking-tight text-foreground">
          {s.title}
        </h1>
      </div>

      {/* Error state */}
      {isError && <ErrorState onRetry={refetch} />}

      {/* KPI Cards — with marketplace breakdown */}
      <section aria-label={s.kpis.totalRevenue}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {isLoading ? (
            <>
              <KpiCardSkeleton />
              <KpiCardSkeleton />
              <KpiCardSkeleton />
              <KpiCardSkeleton />
            </>
          ) : data ? (
            <>
              <KpiCard
                label={s.kpis.totalRevenue}
                value={formatBRL(data.totalRevenueCents)}
                breakdown={revenueBreakdown}
                sparkline={revenueSparkline}
                sparklineVariant="green"
                sparklineUid="revenue"
              />
              <KpiCard
                label={s.kpis.averageMargin}
                value={formatMargin(data.averageMarginPercent)}
                breakdown={marginBreakdown}
                sparkline={marginSparkline}
                sparklineVariant="gray"
                sparklineUid="margin"
              />
              <KpiCard
                label={s.kpis.orderVolume}
                value={data.orderVolume.toLocaleString('pt-BR')}
                breakdown={orderBreakdown}
                sparkline={ordersSparkline}
                sparklineVariant="green"
                sparklineUid="orders"
              />
              <KpiCard
                label={s.kpis.averageTicket}
                value={formatBRL(data.averageTicketCents)}
                breakdown={ticketBreakdown}
                sparkline={ticketSparkline}
                sparklineVariant="red"
                sparklineUid="ticket"
              />
            </>
          ) : null}
        </div>
      </section>

      {/* Revenue Trend + Transactions (left) | Marketplace Hub (right) */}
      <section aria-label="Receita e Transações">
        <div className="grid grid-cols-1 gap-4 lg:[grid-template-columns:minmax(0,64fr)_minmax(0,36fr)]">
          {isLoading ? (
            <>
              <div className="flex flex-col gap-4">
                <ChartSkeleton />
                <ChartSkeleton />
              </div>
              <div className="flex flex-col gap-4">
                <ChartSkeleton />
                <ChartSkeleton />
              </div>
            </>
          ) : data ? (
            <>
              <div className="flex flex-col gap-6 h-full">
                <RevenueTrendChart globalPeriod={activePeriod} />
                <div className="flex-1 min-h-0">
                  <MarginDecomposition byMarketplace={data.byMarketplace} />
                </div>
              </div>
              <div className="flex flex-col gap-2 h-full">
                <ChannelDistribution byMarketplace={data.byMarketplace} />
                <div className="flex-1 min-h-0">
                  <MarketplaceHub />
                </div>
              </div>
            </>
          ) : null}
        </div>
      </section>
    </div>
  );
}
