import { Fragment, useEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  ArrowRight,
  BellRing,
  CheckCircle2,
  ChevronRight,
  Link2,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
  WalletCards,
  X,
} from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';
import {
  loginSchema,
  registerSchema,
  type LoginFormValues,
  type RegisterFormValues,
} from '@/lib/schemas/auth.schemas';
import { STRINGS } from '@/lib/constants/strings';

const authInputClass =
  'h-11 rounded-xl border-border bg-card/70 text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 focus-visible:border-transparent';

const marketplaceChips = [
  {
    label: 'Mercado Livre',
    short: 'ML',
    className:
      'bg-[hsl(var(--marketplace-ml)/0.16)] text-[hsl(var(--marketplace-ml))] ring-1 ring-[hsl(var(--marketplace-ml)/0.22)]',
  },
  {
    label: 'Shopee',
    short: 'Shopee',
    className:
      'bg-[hsl(var(--marketplace-shopee)/0.16)] text-[hsl(var(--marketplace-shopee))] ring-1 ring-[hsl(var(--marketplace-shopee)/0.22)]',
  },
  {
    label: 'Magalu',
    short: 'Magalu',
    className:
      'bg-[hsl(var(--primary)/0.10)] text-[hsl(var(--primary))] ring-1 ring-[hsl(var(--primary)/0.18)]',
  },
];

const productSlides = [
  {
    key: 'overview' as const,
    label: 'Painel',
    headline: 'Um painel para todos os marketplaces.',
    subheadline:
      'Faturamento, pedidos e comparativo por canal em tempo real — sem abrir três abas para ver se o dia está bom.',
    proofLine: 'Decisão na primeira olhada.',
    bullets: [
      'KPIs consolidados (receita, pedidos, ticket)',
      'Última sincronização visível por canal',
      'Comparativo lado a lado entre ML, Shopee e Magalu',
    ],
    screenTitle: 'Visão do dia',
    screenSubtitle: 'O que importa no topo: resultado e ritmo por canal.',
    kpis: [
      { label: 'Faturamento (30 dias)', value: 'R$ 284.120', hint: '+12% vs mês anterior' },
      { label: 'Pedidos pagos', value: '1.842', hint: 'unificado dos canais' },
      { label: 'Ticket médio', value: 'R$ 154', hint: 'ponderado por canal' },
    ],
    syncChannels: [
      { name: 'Mercado Livre', status: 'ok' as const, ago: 'há 2 min' },
      { name: 'Shopee', status: 'ok' as const, ago: 'há 5 min' },
      { name: 'Magalu', status: 'sync' as const, ago: 'sincronizando…' },
    ],
    channelBars: [
      { name: 'ML', pct: 72, tone: 'bg-[hsl(var(--marketplace-ml)/0.7)]' },
      { name: 'Shopee', pct: 58, tone: 'bg-[hsl(var(--marketplace-shopee)/0.7)]' },
      { name: 'Magalu', pct: 34, tone: 'bg-[hsl(var(--primary)/0.42)]' },
    ],
  },
  {
    key: 'orders' as const,
    label: 'Pedidos',
    headline: 'Todos os pedidos, um só lugar.',
    subheadline:
      'Filtre por canal, período e status. Veja o que está atrasado, divergente ou aguardando envio — com o valor do pedido ao lado.',
    proofLine: 'Menos caça ao pedido.',
    bullets: [
      'Lista unificada com ID e marketplace',
      'Status e etiquetas de urgência',
      'Atalho para pendências que impactam repasse',
    ],
    screenTitle: 'Central de pedidos',
    screenSubtitle: 'Operação e financeiro na mesma lista — priorize o que trava caixa.',
    orderFilters: ['Todos', 'Hoje', 'Atraso', 'Divergente'],
    orderRows: [
      { id: '#ML-992184', channel: 'ML', status: 'Pago', statusTone: 'bg-[hsl(var(--primary)/0.2)] text-[hsl(var(--primary))]', amount: 'R$ 189,90' },
      { id: '#SP-44102', channel: 'Shopee', status: 'Enviar', statusTone: 'bg-amber-100 text-amber-900', amount: 'R$ 67,00' },
      { id: '#ML-992201', channel: 'ML', status: 'Atenção', statusTone: 'bg-destructive/15 text-destructive', amount: 'R$ 412,00' },
      { id: '#MG-8831', channel: 'Magalu', status: 'Entregue', statusTone: 'bg-muted text-muted-foreground', amount: 'R$ 129,99' },
    ],
    queueHint: '12 pedidos exigem revisão',
  },
  {
    key: 'margin' as const,
    label: 'Margem',
    headline: 'Lucro explicado por venda.',
    subheadline:
      'Taxa do canal, frete, custo e repasse aparecem ligados ao pedido. Você sabe de onde vem cada centavo do lucro.',
    proofLine: 'Margem auditável.',
    bullets: [
      'Quebra por taxa, frete e custo de produto',
      'Repasse previsto x realizado por pedido',
      'Alertas quando o valor não fecha',
    ],
    screenTitle: 'Leitura de margem',
    screenSubtitle: 'Financeiro conectado ao pedido, ao canal e ao resultado.',
    cards: ['Venda bruta', 'Custos', 'Lucro'],
    marginLines: [
      { label: 'Venda bruta', value: 'R$ 189,90' },
      { label: 'Taxas marketplace', value: '− R$ 28,40', neg: true },
      { label: 'Frete / logística', value: '− R$ 22,10', neg: true },
      { label: 'Custo produto', value: '− R$ 54,00', neg: true },
      { label: 'Lucro estimado', value: 'R$ 85,40', highlight: true },
    ],
  },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const setAuth = useAuthStore((s) => s.setAuth);
  const [loginServerError, setLoginServerError] = useState<string | null>(null);
  const [registerServerError, setRegisterServerError] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authPanelView, setAuthPanelView] = useState<'login' | 'register'>('login');
  const [activeProductSlide, setActiveProductSlide] = useState(0);
  const authRef = useRef<HTMLDivElement>(null);
  const landing = STRINGS.auth.login.landing;
  const [reduceMotion, setReduceMotion] = useState(false);

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const registerForm = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      tenantName: '',
      email: '',
      password: '',
      confirmPassword: '',
      lgpdConsent: false as unknown as true,
    },
  });

  const isLoginSubmitting = loginForm.formState.isSubmitting;
  const isRegisterSubmitting = registerForm.formState.isSubmitting;
  const featureIcons = [Store, WalletCards, BellRing, ShieldCheck];

  useEffect(() => {
    if (!authOpen) {
      return;
    }

    function handlePointerDown(event: MouseEvent) {
      if (authRef.current && !authRef.current.contains(event.target as Node)) {
        setAuthOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setAuthOpen(false);
      }
    }

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [authOpen]);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!media) return;

    function handleChange() {
      setReduceMotion(media.matches);
    }

    handleChange();
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    if (reduceMotion) return;

    const interval = window.setInterval(() => {
      setActiveProductSlide((prev) => (prev + 1) % productSlides.length);
    }, 8000);

    return () => window.clearInterval(interval);
  }, [reduceMotion]);

  if (user) {
    return <Navigate to="/" replace />;
  }

  function openAuth(view: 'login' | 'register' = 'login') {
    setLoginServerError(null);
    setRegisterServerError(null);
    setAuthPanelView(view);
    setAuthOpen(true);
  }

  async function onLoginSubmit(values: LoginFormValues) {
    setLoginServerError(null);
    try {
      const { data } = await api.post('/auth/login', values);
      setAuth(data.data.user, data.data.accessToken);
      setAuthOpen(false);
      navigate('/', { replace: true });
    } catch (err: unknown) {
      const status =
        err &&
        typeof err === 'object' &&
        'response' in err &&
        err.response &&
        typeof err.response === 'object' &&
        'status' in err.response
          ? (err.response as { status: number }).status
          : null;

      setLoginServerError(
        status === 401 || status === 403 ? STRINGS.auth.login.genericError : STRINGS.errors.network,
      );
    }
  }

  async function onRegisterSubmit(values: RegisterFormValues) {
    setRegisterServerError(null);
    try {
      const { data } = await api.post('/auth/register', values);
      setAuth(data.data.user, data.data.accessToken);
      setAuthOpen(false);
      navigate('/', { replace: true });
    } catch (err: unknown) {
      const status =
        err &&
        typeof err === 'object' &&
        'response' in err &&
        err.response &&
        typeof err.response === 'object' &&
        'status' in err.response
          ? (err.response as { status: number }).status
          : null;

      if (status === 409) {
        setRegisterServerError('Este e-mail já está cadastrado.');
        return;
      }

      setRegisterServerError(
        status && status >= 400 && status < 500
          ? STRINGS.auth.register.genericError
          : STRINGS.errors.network,
      );
    }
  }

  return (
    <div className="min-h-screen app-canvas text-foreground">
      <header className="sticky top-0 z-40 border-b border-border/40 bg-background/20 shadow-sm before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-background/15 before:backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <Link
            to="/login"
            className="text-[27.2px] font-black tracking-tighter text-primary transition-all duration-200 hover:scale-105 hover:opacity-90 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
            style={{ fontFamily: "'Noto Serif', serif" }}
          >
            <span>StockBoard</span>
          </Link>

          <nav className="hidden items-center gap-6 md:flex">
            {landing.navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div ref={authRef} className="relative">
            <Link to="/demo/pedidos" className="mr-3 text-sm font-semibold text-primary hover:underline">Demonstrar pedidos</Link>
            <Button
              type="button"
              variant="outline"
              className="h-9 rounded-lg border-primary/30 bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm backdrop-blur-md hover:bg-primary/90"
              onClick={() => (authOpen ? setAuthOpen(false) : openAuth('login'))}
              aria-expanded={authOpen}
              aria-controls="auth-panel"
            >
              <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
              {landing.loginButton}
            </Button>

            {authOpen && (
              <>
                <button
                  type="button"
                  aria-label="Fechar login"
                  className="fixed inset-0 z-40 bg-transparent"
                  onClick={() => setAuthOpen(false)}
                />

                <div
                  id="auth-panel"
                  className="absolute right-0 top-full z-50 mt-2 w-[min(26rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-border/40 bg-background/20 shadow-[0_6px_32px_-4px_rgba(71,71,63,0.26),0_2px_8px_-2px_rgba(71,71,63,0.14)] backdrop-blur"
                >
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/70" />
                  <div className="relative z-10 max-h-[calc(100vh-6rem)] overflow-y-auto">
                    <div className="flex items-start justify-between gap-4 px-6 pb-2 pt-6">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                          {landing.formEyebrow}
                        </p>
                        <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
                          {authPanelView === 'login'
                            ? STRINGS.auth.login.title
                            : STRINGS.auth.register.title}
                        </h2>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Fechar"
                        className="rounded-lg text-muted-foreground hover:bg-primary/10 hover:text-primary"
                        onClick={() => setAuthOpen(false)}
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>

                    <div className="space-y-5 px-6 pb-6 pt-2">
                      {authPanelView === 'login' ? (
                        <>
                          <Form key="login-form" {...loginForm}>
                            <form
                              onSubmit={loginForm.handleSubmit(onLoginSubmit)}
                              noValidate
                              className="space-y-4"
                            >
                              <FormField
                                control={loginForm.control}
                                name="email"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>{STRINGS.auth.login.emailLabel}</FormLabel>
                                    <FormControl>
                                      <Input
                                        type="email"
                                        placeholder={STRINGS.auth.login.emailPlaceholder}
                                        autoComplete="email"
                                        className={authInputClass}
                                        {...field}
                                      />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />

                              <FormField
                                control={loginForm.control}
                                name="password"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>{STRINGS.auth.login.passwordLabel}</FormLabel>
                                    <FormControl>
                                      <Input
                                        type="password"
                                        placeholder={STRINGS.auth.login.passwordPlaceholder}
                                        autoComplete="current-password"
                                        className={authInputClass}
                                        {...field}
                                      />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />

                              {loginServerError && (
                                <p role="alert" className="text-sm font-medium text-destructive">
                                  {loginServerError}
                                </p>
                              )}

                              <Button
                                type="submit"
                                className="h-11 w-full rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
                                disabled={isLoginSubmitting}
                              >
                                {isLoginSubmitting
                                  ? STRINGS.auth.login.submittingButton
                                  : STRINGS.auth.login.submitButton}
                              </Button>
                            </form>
                          </Form>

                          <Button
                            type="button"
                            variant="outline"
                            className="h-10 w-full rounded-lg border-primary/30 bg-primary/8 text-sm font-semibold text-primary shadow-none hover:bg-primary/12"
                            onClick={() => openAuth('register')}
                          >
                            {landing.registerButton}
                          </Button>
                        </>
                      ) : (
                        <>
                          <Form key="register-form" {...registerForm}>
                            <form
                              onSubmit={registerForm.handleSubmit(onRegisterSubmit)}
                              noValidate
                              className="space-y-4"
                            >
                              <FormField
                                control={registerForm.control}
                                name="tenantName"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>{STRINGS.auth.register.tenantNameLabel}</FormLabel>
                                    <FormControl>
                                      <Input
                                        type="text"
                                        placeholder={STRINGS.auth.register.tenantNamePlaceholder}
                                        autoComplete="organization"
                                        className={authInputClass}
                                        {...field}
                                      />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />

                              <FormField
                                control={registerForm.control}
                                name="email"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>{STRINGS.auth.register.emailLabel}</FormLabel>
                                    <FormControl>
                                      <Input
                                        type="email"
                                        placeholder={STRINGS.auth.register.emailPlaceholder}
                                        autoComplete="email"
                                        className={authInputClass}
                                        {...field}
                                      />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />

                              <FormField
                                control={registerForm.control}
                                name="password"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>{STRINGS.auth.register.passwordLabel}</FormLabel>
                                    <FormControl>
                                      <Input
                                        type="password"
                                        placeholder={STRINGS.auth.register.passwordPlaceholder}
                                        autoComplete="new-password"
                                        className={authInputClass}
                                        {...field}
                                      />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />

                              <FormField
                                control={registerForm.control}
                                name="confirmPassword"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>
                                      {STRINGS.auth.register.confirmPasswordLabel}
                                    </FormLabel>
                                    <FormControl>
                                      <Input
                                        type="password"
                                        placeholder={
                                          STRINGS.auth.register.confirmPasswordPlaceholder
                                        }
                                        autoComplete="new-password"
                                        className={authInputClass}
                                        {...field}
                                      />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />

                              <FormField
                                control={registerForm.control}
                                name="lgpdConsent"
                                render={({ field }) => (
                                  <FormItem className="rounded-xl border border-border/70 bg-muted/50 p-4">
                                    <div className="flex flex-row items-start space-x-3 space-y-0">
                                      <FormControl>
                                        <Checkbox
                                          checked={field.value === true}
                                          onCheckedChange={(checked) =>
                                            field.onChange(checked === true ? true : false)
                                          }
                                        />
                                      </FormControl>
                                      <div className="space-y-1 leading-none">
                                        <FormLabel className="text-sm font-normal leading-6">
                                          {STRINGS.auth.register.lgpdConsentLabel}
                                        </FormLabel>
                                      </div>
                                    </div>
                                    <FormMessage className="mt-3" />
                                  </FormItem>
                                )}
                              />

                              {registerServerError && (
                                <p role="alert" className="text-sm font-medium text-destructive">
                                  {registerServerError}
                                </p>
                              )}

                              <Button
                                type="submit"
                                className="h-11 w-full rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
                                disabled={isRegisterSubmitting}
                              >
                                {isRegisterSubmitting
                                  ? STRINGS.auth.register.submittingButton
                                  : STRINGS.auth.register.submitButton}
                              </Button>
                            </form>
                          </Form>

                          <Button
                            type="button"
                            variant="ghost"
                            className="h-10 w-full rounded-lg text-sm text-muted-foreground hover:bg-primary/10 hover:text-primary"
                            onClick={() => openAuth('login')}
                          >
                            {STRINGS.auth.register.loginLink}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <section id="produto" className="relative">
          <HeroBento
            activeIndex={activeProductSlide}
            onChange={setActiveProductSlide}
            onPrimaryCta={() => openAuth('login')}
            landing={landing}
          />
        </section>

        <TrustMetricsStrip landing={landing} />

        <JourneySection />

        <MinimalValueSection landing={landing} featureIcons={featureIcons} />

        <section id="contato" className="pb-20 pt-6 lg:pb-28">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <div className="glass-strong relative overflow-hidden rounded-2xl px-8 py-12 text-center shadow-ambient-lg sm:px-12 sm:py-14">
              <div className="pointer-events-none absolute -left-20 top-0 h-56 w-56 rounded-full bg-[hsl(var(--primary)/0.12)] blur-3xl" />
              <div className="pointer-events-none absolute -right-16 bottom-0 h-48 w-48 rounded-full bg-[hsl(var(--primary)/0.08)] blur-3xl" />
              <div className="relative">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  {landing.footerEyebrow}
                </p>
                <h2 className="mx-auto mt-4 max-w-xl text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                  {landing.footerTitle}
                </h2>
                <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
                  {landing.footerSubtitle}
                </p>
                <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                  <Button
                    type="button"
                    size="lg"
                    className="h-11 min-w-[200px] rounded-lg bg-primary px-8 text-sm font-semibold text-primary-foreground transition-transform hover:bg-primary/90 active:scale-[0.98]"
                    onClick={() => openAuth('login')}
                  >
                    {landing.footerPrimaryCta}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/50 bg-background/25 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-10 lg:px-8">
          <span
            className="text-lg font-black tracking-tighter text-primary"
            style={{ fontFamily: "'Noto Serif', serif" }}
          >
            {STRINGS.app.name}
          </span>
          <span>{landing.footerCopyright}</span>
        </div>
      </footer>
    </div>
  );
}

type HeroBentoProps = {
  activeIndex: number;
  onChange: (index: number) => void;
  onPrimaryCta: () => void;
  landing: (typeof STRINGS)['auth']['login']['landing'];
};

type TrustMetricsStripProps = {
  landing: (typeof STRINGS)['auth']['login']['landing'];
};

const journeySteps = [
  {
    kicker: '01',
    title: 'Conecte os canais',
    text: 'Unifique Mercado Livre, Shopee e Magalu em uma base só — sem planilhas paralelas.',
    detail: 'OAuth e status de sincronização visíveis.',
    Icon: Link2,
    accent: 'from-[hsl(var(--primary)/0.25)] to-[hsl(var(--primary)/0.05)]',
  },
  {
    kicker: '02',
    title: 'Acompanhe em tempo real',
    text: 'Pedidos, repasses e alertas no mesmo fluxo. Menos abas, mais clareza operacional.',
    detail: 'Fila de pendências com prioridade financeira.',
    Icon: Activity,
    accent: 'from-[hsl(var(--primary)/0.18)] to-[hsl(var(--primary)/0.04)]',
  },
  {
    kicker: '03',
    title: 'Decida pela margem',
    text: 'Veja lucro por venda com taxas e frete explicados — o financeiro amarrado ao pedido.',
    detail: 'Repasses e taxas rastreáveis por pedido.',
    Icon: TrendingUp,
    accent: 'from-[hsl(var(--primary)/0.14)] to-[hsl(var(--primary)/0.04)]',
  },
] as const;

function TrustMetricsStrip({ landing }: TrustMetricsStripProps) {
  return (
    <div className="relative border-y border-border/40 bg-background/20 backdrop-blur-xl">
      <div className="pointer-events-none absolute inset-0 landing-noise" aria-hidden />
      <div className="relative mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-10 gap-y-4 px-4 py-8 sm:justify-between sm:px-6 lg:px-8">
        {landing.metrics.map((m) => (
          <div key={m.label} className="flex flex-col items-center text-center sm:items-start sm:text-left">
            <span className="text-3xl font-bold tabular-nums tracking-tight text-primary sm:text-4xl">
              {m.value}
            </span>
            <span className="mt-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {m.label}
            </span>
          </div>
        ))}
        <div className="hidden h-10 w-px bg-border/70 sm:block" aria-hidden />
        <p className="max-w-xs text-center text-sm leading-relaxed text-muted-foreground sm:text-left">
          <span className="font-medium text-primary">Operação e financeiro</span> no mesmo lugar — para o vendedor que
          não quer mais reconciliar na mão.
        </p>
      </div>
    </div>
  );
}

function JourneySection() {
  return (
    <section
      id="como-funciona"
      className="relative scroll-mt-24 overflow-hidden border-t border-border/40 py-24 sm:py-32"
    >
      <div className="pointer-events-none absolute inset-0 landing-mesh landing-mesh-breathe opacity-90" aria-hidden />
      <div className="pointer-events-none absolute inset-0 landing-noise" aria-hidden />

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center text-center">
          <span className="inline-flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/8 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary shadow-ambient-sm backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-[hsl(var(--primary))]" aria-hidden />
            Como funciona
          </span>
          <h2 className="mt-5 max-w-2xl text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
            Três passos. Um resultado:{' '}
            <span className="bg-gradient-to-r from-primary via-primary to-primary/70 bg-clip-text text-transparent">
              saber onde você ganha.
            </span>
          </h2>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Cada etapa fecha um gap comum de quem vende em mais de um canal — sem jargão e sem planilha escondida.
          </p>
        </div>

        <div className="mt-16 flex flex-col gap-6 lg:flex-row lg:items-stretch lg:gap-2">
          {journeySteps.map((step, index) => {
            const Icon = step.Icon;
            return (
              <Fragment key={step.kicker}>
                <div className="glass-strong group flex flex-1 flex-col rounded-2xl p-6 transition duration-300 hover:-translate-y-1 hover:shadow-ambient-lg sm:p-8">
                  <div
                    className={`flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br ${step.accent} ring-1 ring-white/50 shadow-inner`}
                  >
                    <Icon className="h-7 w-7 text-primary" aria-hidden />
                  </div>
                  <span className="mt-5 font-mono text-xs font-bold tabular-nums text-muted-foreground/80">
                    {step.kicker}
                  </span>
                  <h3 className="mt-2 text-xl font-bold tracking-tight text-foreground">{step.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
                  <div className="mt-5 flex items-center gap-2 rounded-xl border border-border/50 bg-background/40 px-3 py-2 text-xs text-foreground/80 backdrop-blur-sm">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[hsl(var(--primary))]" />
                    {step.detail}
                  </div>
                </div>
                {index < journeySteps.length - 1 ? (
                  <div
                    className="hidden shrink-0 items-center justify-center self-center lg:flex"
                    aria-hidden
                  >
                    <ChevronRight className="h-6 w-6 text-muted-foreground/35" />
                  </div>
                ) : null}
              </Fragment>
            );
          })}
        </div>

        <p className="mt-12 text-center text-xs text-muted-foreground">
          <a href="#valor" className="font-medium text-primary underline-offset-4 hover:underline">
            Ver diferenciais do produto
          </a>
        </p>
      </div>
    </section>
  );
}

type MinimalValueSectionProps = {
  landing: (typeof STRINGS)['auth']['login']['landing'];
  featureIcons: LucideIcon[];
};

function MinimalValueSection({ landing, featureIcons }: MinimalValueSectionProps) {
  return (
    <section id="valor" className="relative scroll-mt-24 border-t border-border/30 py-24 sm:py-32">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-border/80 to-transparent" aria-hidden />
      <div className="pointer-events-none absolute left-1/2 top-20 h-64 w-[min(90vw,48rem)] -translate-x-1/2 rounded-full bg-[hsl(var(--primary)/0.06)] blur-3xl" aria-hidden />
      <div className="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            {landing.featureEyebrow}
          </p>
          <h2 className="mx-auto mt-4 max-w-2xl text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {landing.featureTitle}
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
            {landing.featureSubtitle}
          </p>
        </div>

        <div className="glass-surface mt-12 rounded-2xl p-6 sm:p-8">
          <p className="text-center text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            {landing.flowEyebrow}
          </p>
          <p className="mt-2 text-center text-lg font-semibold text-foreground sm:text-xl">{landing.flowTitle}</p>
          <div className="mt-10 grid gap-8 sm:grid-cols-3 sm:gap-8">
            {landing.flowSteps.map((step) => (
              <div key={step.kicker} className="text-center sm:text-left">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">
                  {step.kicker}
                </span>
                <h3 className="mt-4 text-sm font-semibold text-foreground">{step.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">{step.description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {landing.featureCards.map((feature, index) => {
            const Icon = featureIcons[index] ?? CheckCircle2;
            return (
              <div
                key={feature.title}
                className="glass-card rounded-xl px-4 py-5 transition-transform duration-300 hover:-translate-y-0.5"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-sm font-semibold text-foreground">{feature.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{feature.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function HeroBento({ activeIndex, onChange, onPrimaryCta, landing }: HeroBentoProps) {
  const slide = productSlides[activeIndex] ?? productSlides[0];

  return (
    <div className="relative min-h-[calc(100vh-64px)] overflow-hidden">
      <div className="pointer-events-none absolute inset-0 landing-mesh landing-mesh-breathe" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.18] [background:linear-gradient(to_right,hsl(var(--border)/0.35)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/0.28)_1px,transparent_1px)] bg-[size:80px_80px]" />
      <div className="pointer-events-none absolute inset-0 landing-noise" aria-hidden />
      <div className="pointer-events-none absolute -left-32 top-1/4 h-[420px] w-[420px] rounded-full bg-[hsl(var(--primary)/0.12)] blur-3xl landing-shimmer" />
      <div className="pointer-events-none absolute -right-24 bottom-0 h-[380px] w-[380px] rounded-full bg-[hsl(var(--primary)/0.08)] blur-3xl landing-shimmer" />

      <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-12 sm:px-6 sm:pb-24 sm:pt-16 lg:px-8 lg:pb-28 lg:pt-20">
        <div className="mx-auto max-w-3xl text-center lg:mx-0 lg:max-w-2xl lg:text-left">
          <div className="inline-flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/8 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-primary shadow-ambient-sm backdrop-blur-xl">
            <Sparkles className="h-3.5 w-3.5 text-[hsl(var(--primary))]" aria-hidden />
            Multicanal · Financeiro · BR
          </div>
          <h1 className="mt-5 text-4xl font-bold leading-[1.1] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            {landing.heroTitle}
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base text-muted-foreground sm:text-lg lg:mx-0">
            {landing.heroSubtitle}
          </p>
        </div>

        <div
          className="mt-10 flex flex-wrap justify-center gap-2 lg:justify-start"
          role="tablist"
          aria-label="Destaques do produto"
        >
          {productSlides.map((s, index) => (
            <button
              key={s.key}
              type="button"
              role="tab"
              aria-selected={index === activeIndex}
              aria-label={`${s.label}: ${s.headline}`}
              onClick={() => onChange(index)}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
                index === activeIndex
                  ? 'bg-primary text-primary-foreground shadow-ambient-sm'
                  : 'glass-strong text-foreground/90 hover:bg-primary/10 hover:text-primary'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="mt-10 grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
          <div key={slide.key} className="landing-content-in space-y-6 lg:col-span-5">
            <div className="glass-strong relative overflow-hidden rounded-2xl p-6 sm:p-8">
              <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-[hsl(var(--primary)/0.15)] blur-2xl" />
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[hsl(var(--primary))]">{slide.label}</p>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{slide.headline}</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">{slide.subheadline}</p>
              <ul className="mt-6 space-y-3">
                {slide.bullets.map((item) => (
                  <li key={item} className="flex gap-3 text-sm text-foreground/90">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[hsl(var(--primary))]" aria-hidden />
                    {item}
                  </li>
                ))}
              </ul>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button
                  type="button"
                  size="lg"
                  className="h-11 rounded-lg bg-primary px-8 text-sm font-semibold text-primary-foreground transition-transform hover:bg-primary/90 active:scale-[0.98]"
                  onClick={onPrimaryCta}
                >
                  {landing.heroPrimaryCta}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="h-11 rounded-lg border-primary/25 bg-background/30 px-7 text-sm font-semibold text-primary backdrop-blur-md hover:bg-primary/10"
                >
                  <a href="#como-funciona">{landing.heroSecondaryCta}</a>
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border/45 bg-card/30 px-4 py-3 backdrop-blur-xl sm:px-5">
              <span className="text-xs font-medium text-muted-foreground">Integrações</span>
              <div className="flex flex-wrap gap-2">
                {marketplaceChips.map((ch) => (
                  <span
                    key={ch.label}
                    className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold ${ch.className}`}
                  >
                    {ch.short}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex -space-x-2">
                {[
                  'bg-[hsl(var(--primary)/0.22)]',
                  'bg-[hsl(var(--primary)/0.16)]',
                  'bg-[hsl(var(--primary)/0.10)]',
                  'bg-[hsl(var(--foreground)/0.10)]',
                ].map((cls, i) => (
                  <span key={i} className={`inline-block h-8 w-8 rounded-full border-2 border-background ${cls}`} />
                ))}
              </div>
              <p className="text-sm text-muted-foreground">
                <span className="font-semibold text-foreground">{slide.proofLine}</span>
              </p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="glass-strong flex flex-col justify-between rounded-xl p-5 sm:min-h-[140px]">
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Sincronização</p>
                <p className="mt-2 text-sm font-semibold text-foreground">Pedidos e financeiro no mesmo fuso.</p>
                <span className="mt-3 inline-flex w-fit items-center rounded-full bg-[hsl(var(--primary)/0.12)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[hsl(var(--primary))]">
                  Ao vivo
                </span>
              </div>
              <div className="glass-strong flex flex-col justify-between rounded-xl p-5 sm:min-h-[140px]">
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Segurança</p>
                <p className="mt-2 text-sm font-semibold text-foreground">Dados por loja — isolamento pensado para equipes.</p>
                <ShieldCheck className="mt-3 h-5 w-5 text-[hsl(var(--primary))]" aria-hidden />
              </div>
            </div>

            <div className="relative mt-4">
              <div className="pointer-events-none absolute -inset-3 rounded-[1.1rem] bg-gradient-to-br from-[hsl(var(--primary)/0.22)] via-transparent to-[hsl(var(--primary)/0.10)] opacity-80 blur-xl" />
              <div className="landing-float relative rounded-xl ring-1 ring-white/60 shadow-[0_24px_80px_-12px_rgba(71,71,63,0.16)]">
                <div key={slide.key} className="landing-mock-in rounded-xl">
                  <ProductScreen slide={slide} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

type ProductSlide = (typeof productSlides)[number];

type ProductScreenProps = {
  slide: ProductSlide;
};

function ProductScreen({ slide }: ProductScreenProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-border/45 bg-background/25 p-[3px] shadow-ambient-lg ring-1 ring-white/40 backdrop-blur-2xl">
      <div className="rounded-lg bg-background/68 backdrop-blur-2xl">
        <div className="flex items-center justify-between border-b border-border/60 px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[hsl(var(--primary)/0.28)]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[hsl(var(--primary)/0.44)]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[hsl(var(--primary)/0.65)]" />
          </div>
          <span
            className="text-sm font-black tracking-tighter text-primary"
            style={{ fontFamily: "'Noto Serif', serif" }}
          >
            StockBoard
          </span>
          <div className="w-14" />
        </div>

        <div className="p-4 sm:p-5">
          {slide.key === 'overview' ? (
            <MockOverview slide={slide} />
          ) : slide.key === 'orders' ? (
            <MockOrders slide={slide} />
          ) : (
            <MockMargin slide={slide} />
          )}
        </div>
      </div>
    </div>
  );
}

function MockHeader({ label, title, subtitle }: { label: string; title: string; subtitle: string }) {
  return (
    <div className="glass-surface rounded-xl p-4">
      <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{label}</p>
      <h4 className="mt-2 text-xl font-extrabold tracking-tight text-foreground">{title}</h4>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">{subtitle}</p>
    </div>
  );
}

function MockOverview({ slide }: { slide: Extract<ProductSlide, { key: 'overview' }> }) {
  return (
    <>
      <MockHeader label={slide.label} title={slide.screenTitle} subtitle={slide.screenSubtitle} />
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {slide.kpis.map((kpi) => (
          <div key={kpi.label} className="glass-card rounded-lg p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{kpi.label}</p>
            <p className="mt-2 text-lg font-extrabold tabular-nums tracking-tight text-foreground">{kpi.value}</p>
            <p className="mt-1 text-[10px] font-medium text-[hsl(var(--primary))]">{kpi.hint}</p>
          </div>
        ))}
      </div>
      <div className="mt-3 glass-card rounded-lg p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold text-foreground">Sincronização por canal</p>
          <span className="rounded-full bg-[hsl(var(--primary)/0.12)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[hsl(var(--primary))]">
            automático
          </span>
        </div>
        <ul className="mt-3 space-y-2">
          {slide.syncChannels.map((row) => (
            <li
              key={row.name}
              className="flex items-center justify-between gap-3 rounded-lg border border-border/40 bg-background/38 px-3 py-2 backdrop-blur-sm"
            >
              <span className="text-xs font-semibold text-foreground">{row.name}</span>
              <span className="flex items-center gap-2">
                {row.status === 'ok' ? (
                  <span className="h-2 w-2 rounded-full bg-[hsl(var(--primary))]" title="OK" />
                ) : (
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[hsl(var(--primary)/0.55)]" title="Sincronizando" />
                )}
                <span className="text-[10px] font-medium text-muted-foreground">{row.ago}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-3 glass-card rounded-lg p-4">
        <p className="text-xs font-bold text-foreground">Comparativo por canal (volume)</p>
        <p className="mt-0.5 text-[10px] text-muted-foreground">Mesma base de dados — sem exportar planilha.</p>
        <div className="mt-4 space-y-3">
          {slide.channelBars.map((row) => (
            <div key={row.name}>
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                <span>{row.name}</span>
                <span className="tabular-nums text-foreground/70">{row.pct}%</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-border/50">
                <div className={`h-full rounded-full ${row.tone}`} style={{ width: `${row.pct}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function MockOrders({ slide }: { slide: Extract<ProductSlide, { key: 'orders' }> }) {
  return (
    <>
      <MockHeader label={slide.label} title={slide.screenTitle} subtitle={slide.screenSubtitle} />
      <div className="mt-3 flex flex-wrap gap-1.5">
        {slide.orderFilters.map((f, i) => (
          <span
            key={f}
            className={`rounded-lg px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
              i === 0 ? 'bg-primary text-primary-foreground' : 'border border-border/60 bg-background/45 text-muted-foreground'
            }`}
          >
            {f}
          </span>
        ))}
      </div>
      <div className="mt-3 glass-card rounded-lg p-3">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-xs font-bold text-foreground">Lista unificada</p>
          <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
            {slide.queueHint}
          </span>
        </div>
        <ul className="space-y-2">
          {slide.orderRows.map((row) => (
            <li
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/40 bg-background/50 px-2.5 py-2 backdrop-blur-sm"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <span className="truncate font-mono text-[11px] font-semibold text-foreground">{row.id}</span>
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold ${
                    row.channel === 'ML'
                      ? 'bg-[hsl(var(--marketplace-ml)/0.15)] text-[hsl(var(--marketplace-ml))]'
                      : row.channel === 'Shopee'
                        ? 'bg-[hsl(var(--marketplace-shopee)/0.15)] text-[hsl(var(--marketplace-shopee))]'
                        : 'bg-[hsl(var(--primary)/0.10)] text-[hsl(var(--primary))]'
                  }`}
                >
                  {row.channel}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${row.statusTone}`}>{row.status}</span>
                <span className="text-xs font-bold tabular-nums text-foreground">{row.amount}</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div className="glass-card rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Utilidade</p>
          <p className="mt-1 text-xs font-semibold text-foreground">Exportar lista filtrada</p>
          <p className="mt-0.5 text-[10px] leading-relaxed text-muted-foreground">CSV para conferência com o time ou contador.</p>
        </div>
        <div className="glass-card rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Utilidade</p>
          <p className="mt-1 text-xs font-semibold text-foreground">Link com repasse</p>
          <p className="mt-0.5 text-[10px] leading-relaxed text-muted-foreground">Abre o pedido já com contexto financeiro.</p>
        </div>
      </div>
    </>
  );
}

function MockMargin({ slide }: { slide: Extract<ProductSlide, { key: 'margin' }> }) {
  const channelMeta: Record<number, { dot: string; bar: string }> = {
    0: { dot: 'hsl(var(--marketplace-ml))', bar: 'bg-[hsl(var(--marketplace-ml)/0.65)]' },
    1: { dot: 'hsl(var(--marketplace-shopee))', bar: 'bg-[hsl(var(--marketplace-shopee)/0.65)]' },
    2: { dot: 'hsl(var(--primary) / 0.7)', bar: 'bg-[hsl(var(--primary)/0.42)]' },
  };
  const widths = ['w-4/5', 'w-3/5', 'w-2/5'];
  return (
    <>
      <MockHeader label={slide.label} title={slide.screenTitle} subtitle={slide.screenSubtitle} />
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {slide.cards.map((card, i) => {
          const meta = channelMeta[i] ?? { dot: 'hsl(var(--border))', bar: 'bg-border' };
          return (
            <div key={card} className="glass-card rounded-lg p-3">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ background: meta.dot }} />
                <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{card}</p>
              </div>
              <div className="mt-3 h-1.5 rounded-full bg-border/50">
                <div className={`h-1.5 rounded-full ${meta.bar} ${widths[i] ?? 'w-1/2'}`} />
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-3 glass-card rounded-lg p-4">
        <p className="text-xs font-bold text-foreground">Decomposição do pedido #ML-992184</p>
        <p className="mt-0.5 text-[10px] text-muted-foreground">Valores ilustrativos — rastreio por linha no app.</p>
        <ul className="mt-3 space-y-2">
          {slide.marginLines.map((line) => (
            <li
              key={line.label}
              className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs ${
                line.highlight ? 'bg-[hsl(var(--primary)/0.1)] font-bold text-foreground' : 'bg-background/50 text-foreground/90'
              }`}
            >
              <span className={line.neg ? 'text-muted-foreground' : ''}>{line.label}</span>
              <span className={`tabular-nums ${line.highlight ? 'text-[hsl(var(--primary))]' : ''}`}>{line.value}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div className="glass-card rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Conciliação</p>
          <p className="mt-1 text-xs font-semibold text-foreground">Repasse previsto × recebido</p>
          <p className="mt-1 text-[10px] text-primary">Divergência de R$ 4,12 neste pedido — revisar taxa nova.</p>
        </div>
        <div className="glass-card rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Relatório</p>
          <p className="mt-1 text-xs font-semibold text-foreground">Exportar margem por período</p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">PDF ou CSV com os mesmos totais do painel.</p>
        </div>
      </div>
    </>
  );
}
