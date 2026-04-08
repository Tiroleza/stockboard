import { useState } from 'react';
import { Check, X, Zap, Star } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

// ─── Types ────────────────────────────────────────────────────────────────────

type PlanId = 'starter' | 'pro' | 'scale';

interface Feature {
  label: string;
  included: boolean;
  note?: string;
}

interface Plan {
  id: PlanId;
  name: string;
  priceMonthly: number | null;
  description: string;
  badge?: string;
  features: Feature[];
  cta: string;
  ctaVariant: 'outline' | 'default' | 'secondary';
}

// ─── Plans data ───────────────────────────────────────────────────────────────

const PLANS: Plan[] = [
  {
    id: 'starter',
    name: 'Starter',
    priceMonthly: 0,
    description: 'Para o lojista que quer experimentar sem compromisso.',
    cta: 'Plano atual',
    ctaVariant: 'outline',
    features: [
      { label: '1 marketplace conectado', included: true },
      { label: 'Histórico de 30 dias', included: true },
      { label: 'KPIs básicos (faturamento, volume)', included: true },
      { label: '1 usuário (dono)', included: true },
      { label: 'Comparativo entre canais', included: false },
      { label: 'Margem líquida por produto', included: false },
      { label: 'Conciliação automática', included: false },
      { label: 'Exportação PDF / CSV', included: false },
      { label: 'Alertas automáticos', included: false },
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    priceMonthly: 29.9,
    description: 'Para MEIs e pequenas lojas com visão financeira real de múltiplos canais.',
    badge: 'Mais popular',
    cta: 'Fazer upgrade',
    ctaVariant: 'default',
    features: [
      { label: 'Até 4 marketplaces (ML + Shopee + 2)', included: true },
      { label: 'Histórico de 12 meses', included: true },
      { label: 'Todos os KPIs + sparklines', included: true },
      { label: 'Até 3 usuários (Owner + Assistants)', included: true },
      { label: 'Comparativo entre canais', included: true },
      { label: 'Margem líquida por produto', included: true },
      { label: 'Conciliação automática', included: true },
      { label: 'Exportação PDF / CSV', included: true },
      { label: 'Alertas automáticos', included: true },
    ],
  },
  {
    id: 'scale',
    name: 'Scale',
    priceMonthly: 69.9,
    description: 'Para pequenas empresas com operação multicanal intensa e equipe.',
    cta: 'Falar com vendas',
    ctaVariant: 'secondary',
    features: [
      { label: 'Canais ilimitados', included: true },
      { label: 'Histórico ilimitado', included: true },
      { label: 'Sync a cada 15 min (2× mais rápido)', included: true },
      { label: 'Usuários ilimitados por organização', included: true },
      { label: 'Tudo do Pro', included: true },
      { label: 'Relatórios agendados por e-mail', included: true },
      { label: 'Alertas configuráveis por threshold', included: true },
      { label: 'Export assíncrono de grandes volumes', included: true },
      { label: 'Audit log completo (LGPD)', included: true },
    ],
  },
];

const ANNUAL_DISCOUNT = 0.20;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatPrice(monthly: number | null, annual: boolean): string {
  if (monthly === null || monthly === 0) return 'Grátis';
  const price = annual ? monthly * (1 - ANNUAL_DISCOUNT) : monthly;
  return `R$ ${price.toFixed(2).replace('.', ',')}/mês`;
}

// ─── Feature row ──────────────────────────────────────────────────────────────

function FeatureRow({ feature }: { feature: Feature }) {
  return (
    <li className="flex items-start gap-2 py-1">
      {feature.included ? (
        <Check className="h-3.5 w-3.5 shrink-0 text-primary mt-0.5" strokeWidth={2.5} />
      ) : (
        <X className="h-3.5 w-3.5 shrink-0 text-border mt-0.5" strokeWidth={2} />
      )}
      <span className={cn(
        'text-xs leading-snug',
        feature.included ? 'text-foreground' : 'text-muted-foreground/60',
      )}>
        {feature.label}
        {feature.note && (
          <span className="ml-1 text-muted-foreground">({feature.note})</span>
        )}
      </span>
    </li>
  );
}

// ─── Plan card ────────────────────────────────────────────────────────────────

const CURRENT_PLAN: PlanId = 'starter'; // TODO: fetch from billing API

function PlanCard({ plan, annual }: { plan: Plan; annual: boolean }) {
  const isCurrent = plan.id === CURRENT_PLAN;
  const isPro = plan.id === 'pro';

  return (
    <div className={cn(
      'relative flex flex-col rounded-xl border p-5 transition-shadow',
      isPro
        ? 'border-primary/40 bg-primary/5 shadow-[0_0_0_1px_hsl(var(--primary)/0.15),0_4px_20px_-4px_hsl(var(--primary)/0.12)]'
        : 'border-border bg-card',
    )}>
      {plan.badge && (
        <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary-foreground whitespace-nowrap">
          <Star className="h-2.5 w-2.5 fill-current" />
          {plan.badge}
        </span>
      )}

      {/* Header */}
      <div className="mb-4">
        <div className="flex items-center justify-between gap-2 mb-1">
          <h3 className="text-sm font-bold text-foreground">{plan.name}</h3>
          {isCurrent && (
            <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
              Atual
            </span>
          )}
        </div>
        <p className="text-xl font-black tabular-nums text-foreground tracking-tight">
          {formatPrice(plan.priceMonthly, annual)}
        </p>
        {plan.priceMonthly !== null && plan.priceMonthly > 0 && annual && (
          <p className="text-[10px] text-muted-foreground mt-0.5">
            cobrado anualmente · antes R$ {plan.priceMonthly.toFixed(2).replace('.', ',')}/mês
          </p>
        )}
        <p className="text-xs text-muted-foreground mt-1.5 leading-snug">
          {plan.description}
        </p>
      </div>

      {/* Features */}
      <ul className="flex-1 space-y-0 mb-4">
        {plan.features.map((f) => (
          <FeatureRow key={f.label} feature={f} />
        ))}
      </ul>

      {/* CTA */}
      <Button
        variant={plan.ctaVariant}
        size="sm"
        disabled={isCurrent}
        className="w-full text-xs"
      >
        {isCurrent ? (
          <>
            <Zap className="h-3.5 w-3.5 mr-1.5" />
            {plan.cta}
          </>
        ) : plan.cta}
      </Button>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function BillingPage() {
  const [annual, setAnnual] = useState(false);

  return (
    <div className="space-y-4">
      {/* Header + toggle */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Plano & Faturamento</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Escolha o plano ideal para sua operação.
          </p>
        </div>

        {/* Annual toggle */}
        <button
          type="button"
          onClick={() => setAnnual((v) => !v)}
          className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/40 px-3 py-1.5 hover:bg-muted transition-colors"
        >
          <span className="text-xs font-medium text-foreground whitespace-nowrap">
            Anual
            {annual && (
              <span className="ml-1.5 text-primary font-semibold">−20%</span>
            )}
          </span>
          <div className={cn(
            'relative h-4 w-7 rounded-full transition-colors duration-200',
            annual ? 'bg-primary' : 'bg-border',
          )}>
            <span className={cn(
              'absolute top-0.5 h-3 w-3 rounded-full bg-white shadow-sm transition-transform duration-200',
              annual ? 'translate-x-3.5' : 'translate-x-0.5',
            )} />
          </div>
        </button>
      </div>

      {/* Plan cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {PLANS.map((plan) => (
          <PlanCard key={plan.id} plan={plan} annual={annual} />
        ))}
      </div>

      {/* Annual savings note */}
      {annual && (
        <p className="text-center text-xs text-muted-foreground">
          Pro anual: <span className="font-semibold text-foreground">R$ {(29.9 * (1 - ANNUAL_DISCOUNT)).toFixed(2).replace('.', ',')}/mês</span> ·
          Scale anual: <span className="font-semibold text-foreground">R$ {(69.9 * (1 - ANNUAL_DISCOUNT)).toFixed(2).replace('.', ',')}/mês</span>
        </p>
      )}
    </div>
  );
}
