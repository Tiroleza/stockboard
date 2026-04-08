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
import { useState, useMemo, useRef, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, ChevronDown, TrendingUp } from 'lucide-react';

import { useKpis, type MarketplaceKpi } from '@/hooks/useKpis';
import { STRINGS } from '@/lib/constants/strings';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ExportButtons } from '@/components/ExportButtons';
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

type Period = 'day' | 'week' | 'month';

const PERIOD_LABELS: Record<Period, string> = { day: 'Dia', week: 'Semana', month: 'Mês' };

function seedRand(seed: number) {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) & 0xffffffff; return (s >>> 0) / 0xffffffff; };
}

function generateTrendData(period: Period) {
  const rand = seedRand(42);
  const wave = (i: number, freq: number, amp: number) =>
    Math.sin(i * freq) * amp + Math.cos(i * freq * 1.3) * amp * 0.4;

  if (period === 'day') {
    return Array.from({ length: 26 }, (_, i) => ({
      label: `${String(i).padStart(2, '0')}h`,
      ml: Math.max(0, Math.round(12000 + wave(i, 0.55, 8000) + rand() * 4000)),
      shopee: Math.max(0, Math.round(6000 + wave(i, 0.7, 5000) + rand() * 3000)),
    }));
  }
  if (period === 'week') {
    const days = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom', 'Seg', 'Ter'];
    return days.map((label, i) => ({
      label,
      ml: Math.max(0, Math.round(25000 + wave(i, 0.9, 14000) + rand() * 6000)),
      shopee: Math.max(0, Math.round(12000 + wave(i, 1.1, 8000) + rand() * 4000)),
    }));
  }
  // month
  return Array.from({ length: 32 }, (_, i) => ({
    label: `${i + 1}`,
    ml: Math.max(0, Math.round(20000 + wave(i, 0.4, 16000) + rand() * 7000)),
    shopee: Math.max(0, Math.round(9000 + wave(i, 0.5, 9000) + rand() * 4000)),
  }));
}

function RevenueTrendChart() {
  const [period, setPeriod] = useState<Period>('week');
  const data = useMemo(() => generateTrendData(period), [period]);

  const mlTotal = data.reduce((s, d) => s + d.ml, 0);
  const shopeeTotal = data.reduce((s, d) => s + d.shopee, 0);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="font-manrope text-lg font-semibold">Receita por Canal</CardTitle>
            <CardDescription className="mt-0.5">Evolução de receita agregada por marketplace</CardDescription>
          </div>
          {/* Period selector */}
          <div className="flex shrink-0 overflow-hidden rounded-lg border border-border">
            {(['day', 'week', 'month'] as Period[]).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={cn(
                  'px-3 py-1.5 text-xs font-semibold transition-colors',
                  period === p
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted',
                )}
              >
                {PERIOD_LABELS[p]}
              </button>
            ))}
          </div>
        </div>
        {/* Compact legend + totals */}
        <div className="flex items-center gap-5 mt-2">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-5 rounded-full" style={{ backgroundColor: '#4c6455' }} />
            <span className="text-xs text-muted-foreground">Mercado Livre</span>
            <span className="text-xs font-semibold text-foreground ml-1">
              {(mlTotal / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-5 rounded-full" style={{ backgroundColor: '#8d4e2d' }} />
            <span className="text-xs text-muted-foreground">Shopee</span>
            <span className="text-xs font-semibold text-foreground ml-1">
              {(shopeeTotal / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })}
            </span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              interval={period === 'month' ? 4 : period === 'day' ? 3 : 0}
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
                Number(value / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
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
    <Card className="h-full">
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

// ─── Marketplace Hub ─────────────────────────────────────────────────────────

function MarketplaceHub({ byMarketplace }: { byMarketplace: MarketplaceKpi[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-manrope text-lg font-semibold">
          Marketplace Hub
        </CardTitle>
        <CardDescription>Canais de venda conectados</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {byMarketplace.map((mp) => (
            <div
              key={mp.marketplace}
              className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3 transition-colors hover:bg-muted"
            >
              <div className="flex items-center gap-3">
                <span
                  className="inline-block h-3 w-3 rounded-full"
                  style={{ backgroundColor: MARKETPLACE_COLORS[mp.marketplace] }}
                />
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {formatMarketplaceLabel(mp.marketplace)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {mp.orderVolume} pedidos
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold tabular-nums text-foreground">
                  {formatBRLCompact(mp.totalRevenueCents)}
                </p>
                <span className="inline-block rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-primary">
                  Ativo
                </span>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Comparison table ─────────────────────────────────────────────────────────

function ComparisonTable({ byMarketplace }: { byMarketplace: MarketplaceKpi[] }) {
  const s = STRINGS.dashboard.comparison;

  const exportData = byMarketplace.map((mp) => ({
    marketplace: formatMarketplaceLabel(mp.marketplace),
    revenue: formatBRL(mp.totalRevenueCents),
    orders: mp.orderVolume.toLocaleString('pt-BR'),
    ticket: formatBRL(mp.averageTicketCents),
    margin: formatMargin(mp.averageMarginPercent),
    matchRate: `${mp.matchRate.toFixed(1)}%`,
  }));

  const exportColumns = [
    { key: 'marketplace', label: s.colMarketplace },
    { key: 'revenue', label: s.colRevenue },
    { key: 'orders', label: s.colOrders },
    { key: 'ticket', label: s.colTicket },
    { key: 'margin', label: s.colMargin },
    { key: 'matchRate', label: s.colMatchRate },
  ];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="font-manrope text-lg font-semibold">
            Transações Recentes
          </CardTitle>
          <CardDescription>Comparativo por marketplace</CardDescription>
        </div>
        <ExportButtons
          data={exportData}
          columns={exportColumns}
          filenameBase="comparativo-marketplace"
          title={s.title}
          merchantName="StockBoard"
        />
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-sm" aria-label={s.title}>
          <thead>
            <tr className="border-b border-border/20">
              {[s.colMarketplace, s.colRevenue, s.colOrders, s.colTicket, s.colMargin, s.colMatchRate].map(
                (col) => (
                  <th
                    key={col}
                    scope="col"
                    className="pb-3 pr-4 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground last:pr-0"
                  >
                    {col}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {byMarketplace.map((mp) => (
              <tr
                key={mp.marketplace}
                className="transition-colors hover:bg-muted/40"
              >
                <td className="py-4 pr-4">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block h-2 w-2 rounded-full"
                      style={{ backgroundColor: MARKETPLACE_COLORS[mp.marketplace] }}
                    />
                    <span className="font-medium text-foreground">
                      {formatMarketplaceLabel(mp.marketplace)}
                    </span>
                  </div>
                </td>
                <td className="py-4 pr-4 tabular-nums font-medium text-foreground">
                  {formatBRL(mp.totalRevenueCents)}
                </td>
                <td className="py-4 pr-4 tabular-nums text-foreground">
                  {mp.orderVolume.toLocaleString('pt-BR')}
                </td>
                <td className="py-4 pr-4 tabular-nums text-foreground">
                  {formatBRL(mp.averageTicketCents)}
                </td>
                <td className="py-4 pr-4 tabular-nums text-foreground">
                  {formatMargin(mp.averageMarginPercent)}
                </td>
                <td className="py-4 tabular-nums text-foreground">
                  {mp.matchRate.toFixed(1)}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

// ─── Period filter ────────────────────────────────────────────────────────────

const PERIODS = [
  { value: '7', label: '7 dias' },
  { value: '30', label: '30 dias' },
  { value: '90', label: '90 dias' },
];

function PeriodSelector() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activePeriod = searchParams.get('period') ?? '30';
  const activeLabel = PERIODS.find((p) => p.value === activePeriod)?.label ?? '30 dias';

  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function handleSelect(value: string) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('period', value);
      return next;
    });
    setOpen(false);
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 rounded-lg border border-border/60 bg-muted/50 px-3 py-1.5 text-sm font-semibold text-foreground hover:bg-muted transition-colors"
        aria-label="Selecionar período"
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        {activeLabel}
        <ChevronDown className={cn('h-3.5 w-3.5 text-muted-foreground transition-transform duration-150', open && 'rotate-180')} />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute right-0 mt-1.5 min-w-[110px] rounded-xl border border-border/40 bg-background/90 backdrop-blur shadow-[0_4px_20px_-4px_rgba(71,71,63,0.22)] py-1 z-50"
        >
          {PERIODS.map((p) => (
            <button
              key={p.value}
              role="option"
              aria-selected={activePeriod === p.value}
              onClick={() => handleSelect(p.value)}
              className={cn(
                'w-full text-left px-3 py-2 text-sm font-medium transition-colors',
                activePeriod === p.value
                  ? 'text-primary bg-primary/8 font-semibold'
                  : 'text-foreground hover:bg-muted',
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
      )}
    </div>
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

  return (
    <div className="space-y-8 md:pt-2">
      {/* Page header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-manrope text-3xl font-bold tracking-tight text-foreground">
            {s.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{s.subtitle}</p>
        </div>
        <PeriodSelector />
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

      {/* Revenue Trend + Channel Distribution */}
      <section aria-label="Receita por Canal">
        <div className="grid grid-cols-1 gap-4 lg:[grid-template-columns:64%_36%]">
          {isLoading ? (
            <>
              <ChartSkeleton />
              <ChartSkeleton />
            </>
          ) : data ? (
            <>
              <RevenueTrendChart />
              <ChannelDistribution byMarketplace={data.byMarketplace} />
            </>
          ) : null}
        </div>
      </section>

      {/* Marketplace Hub + Comparison Table */}
      <section aria-label="Marketplace Hub">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          {isLoading ? (
            <>
              <div className="lg:col-span-2"><ChartSkeleton /></div>
              <div className="lg:col-span-3"><ChartSkeleton /></div>
            </>
          ) : data ? (
            <>
              <div className="lg:col-span-2">
                <MarketplaceHub byMarketplace={data.byMarketplace} />
              </div>
              <div className="lg:col-span-3">
                <ComparisonTable byMarketplace={data.byMarketplace} />
              </div>
            </>
          ) : null}
        </div>
      </section>
    </div>
  );
}
