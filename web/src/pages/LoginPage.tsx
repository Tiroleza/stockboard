import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  BellRing,
  CheckCircle2,
  CreditCard,
  LineChart,
  LockKeyhole,
  PackageCheck,
  ReceiptText,
  ShieldCheck,
  Store,
  WalletCards,
  X,
} from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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

const previewRows = [
  { channel: 'Mercado Livre', status: 'Pago', amount: 'R$ 12.480', margin: '24,8%' },
  { channel: 'Shopee', status: 'Enviado', amount: 'R$ 8.740', margin: '18,2%' },
  { channel: 'Mercado Livre', status: 'Atenção', amount: 'R$ 3.210', margin: '-2,1%' },
];

const chartBars = [
  { day: 'Seg', value: 58, ml: 36, shopee: 22 },
  { day: 'Ter', value: 92, ml: 54, shopee: 38 },
  { day: 'Qua', value: 74, ml: 41, shopee: 33 },
  { day: 'Qui', value: 108, ml: 63, shopee: 45 },
  { day: 'Sex', value: 86, ml: 48, shopee: 38 },
  { day: 'Sab', value: 126, ml: 72, shopee: 54 },
  { day: 'Dom', value: 101, ml: 58, shopee: 43 },
];

const heroInsights = [
  { label: 'Receita monitorada', value: 'R$ 42,8 mil', detail: '+18% vs. ciclo anterior' },
  { label: 'Pedidos rastreados', value: '318', detail: '57 com margem revisada' },
  { label: 'Alertas críticos', value: '4', detail: '2 divergências financeiras' },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const setAuth = useAuthStore((s) => s.setAuth);
  const [loginServerError, setLoginServerError] = useState<string | null>(null);
  const [registerServerError, setRegisterServerError] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authPanelView, setAuthPanelView] = useState<'login' | 'register'>('login');
  const authPanelRef = useRef<HTMLDivElement>(null);
  const landing = STRINGS.auth.login.landing;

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

 useEffect(() => {
  function handleClickOutside(event: MouseEvent) {
    const target = event.target as Node;

    if (authPanelRef.current && !authPanelRef.current.contains(target)) {
      setAuthOpen(false);
    }
  }

  if (authOpen) {
    document.addEventListener('click', handleClickOutside);
  }

  return () => document.removeEventListener('click', handleClickOutside);
}, [authOpen]);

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
    <div className="min-h-screen bg-[#f7f8f5] text-[#14201b]">
      <header className="sticky top-0 z-40 border-b border-[#dfe5dc] bg-[#f7f8f5]/92 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link
            to="/login"
            className="font-manrope text-xl font-extrabold tracking-tight text-[#14201b]"
          >
            {STRINGS.app.name}
          </Link>

          <nav className="hidden items-center gap-7 md:flex">
            {landing.navLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="text-sm font-medium text-[#53635b] transition-colors hover:text-[#14201b]"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div ref={authPanelRef} className="relative">
            <Button
              type="button"
              variant="outline"
              className="h-10 border-[#c8d2c7] bg-white px-4 text-[#14201b]"
              onClick={(event) => {
                event.stopPropagation();
                authOpen ? setAuthOpen(false) : openAuth('login');
              }}
              aria-expanded={authOpen}
              aria-controls="auth-panel"
            >
              <LockKeyhole className="h-4 w-4" aria-hidden="true" />
              {landing.loginButton}
            </Button>

            {authOpen && (
              <Card
                id="auth-panel"
                className="absolute right-0 top-full z-50 mt-3 w-[min(29rem,calc(100vw-2rem))] max-h-[calc(100vh-6rem)] overflow-y-auto rounded-lg border border-[#dfe5dc] bg-white shadow-[0_24px_70px_rgba(20,32,27,0.16)]"
              >
                <CardHeader className="flex-row items-start justify-between gap-4 space-y-0 border-b border-[#edf0eb]">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#587263]">
                      {landing.formEyebrow}
                    </p>
                    <CardTitle className="mt-2 font-manrope text-2xl">
                      {authPanelView === 'login'
                        ? STRINGS.auth.login.title
                        : STRINGS.auth.register.title}
                    </CardTitle>
                    <CardDescription className="mt-2 leading-6">
                      {authPanelView === 'login'
                        ? landing.formSubtitle
                        : STRINGS.auth.register.subtitle}
                    </CardDescription>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Fechar"
                    onClick={() => setAuthOpen(false)}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </CardHeader>

                <CardContent className="p-6">
                  {authPanelView === 'login' ? (
                    <div className="space-y-5">
                      <Form {...loginForm}>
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
                                    className="h-11 bg-[#fafbf9]"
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
                                    className="h-11 bg-[#fafbf9]"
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

                          <Button type="submit" className="h-11 w-full" disabled={isLoginSubmitting}>
                            {isLoginSubmitting
                              ? STRINGS.auth.login.submittingButton
                              : STRINGS.auth.login.submitButton}
                          </Button>
                        </form>
                      </Form>

                      <Button
                        type="button"
                        variant="outline"
                        className="h-10 w-full border-[#c8d2c7]"
                        onClick={() => openAuth('register')}
                      >
                        {landing.registerButton}
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      <Form {...registerForm}>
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
                                    className="h-11 bg-[#fafbf9]"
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
                                    className="h-11 bg-[#fafbf9]"
                                    {...field}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <div className="grid gap-4 sm:grid-cols-2">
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
                                      className="h-11 bg-[#fafbf9]"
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
                                      placeholder={STRINGS.auth.register.confirmPasswordPlaceholder}
                                      autoComplete="new-password"
                                      className="h-11 bg-[#fafbf9]"
                                      {...field}
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          </div>

                          <FormField
                            control={registerForm.control}
                            name="lgpdConsent"
                            render={({ field }) => (
                              <FormItem className="flex flex-row items-start space-x-3 space-y-0">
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
                                  <FormMessage />
                                </div>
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
                            className="h-11 w-full"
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
                        className="h-10 w-full"
                        onClick={() => openAuth('login')}
                      >
                        {STRINGS.auth.register.loginLink}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </header>

      <main>
        <section className="border-b border-[#dfe5dc] bg-[#f7f8f5]">
          <div className="mx-auto grid max-w-7xl gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[0.92fr_1.08fr] lg:px-8 lg:py-20">
            <div className="flex flex-col justify-center">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#587263]">
                {landing.announcement}
              </p>
              <h1 className="mt-5 max-w-3xl font-manrope text-5xl font-semibold leading-[1.02] tracking-tight text-[#14201b] sm:text-6xl">
                {landing.heroTitle}
              </h1>
              <p className="mt-6 max-w-2xl text-lg leading-8 text-[#53635b]">
                {landing.heroSubtitle}
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button type="button" size="lg" className="h-12 px-6" onClick={() => openAuth('login')}>
                  {landing.heroPrimaryCta}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="h-12 border-[#c8d2c7] bg-white px-6"
                >
                  <a href="#produto">{landing.heroSecondaryCta}</a>
                </Button>
              </div>

              <div className="mt-10 grid gap-3 sm:grid-cols-3">
                {landing.metrics.map((metric) => (
                  <div key={metric.label} className="border-l border-[#bfcac0] pl-4">
                    <p className="font-manrope text-3xl font-semibold text-[#14201b]">
                      {metric.value}
                    </p>
                    <p className="mt-1 text-sm leading-6 text-[#53635b]">{metric.label}</p>
                  </div>
                ))}
              </div>
            </div>

            <div id="produto" className="flex items-center">
              <ProductPreview />
            </div>
          </div>

          <div className="mx-auto max-w-7xl px-4 pb-10 sm:px-6 lg:px-8">
            <div className="grid gap-3 border-t border-[#dfe5dc] pt-5 md:grid-cols-3">
              {heroInsights.map((item) => (
                <div key={item.label} className="rounded-lg border border-[#dfe5dc] bg-white/78 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#6f8176]">
                    {item.label}
                  </p>
                  <div className="mt-3 flex items-end justify-between gap-4">
                    <p className="font-manrope text-2xl font-semibold text-[#14201b]">
                      {item.value}
                    </p>
                    <p className="max-w-[9rem] text-right text-xs leading-5 text-[#587263]">
                      {item.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="beneficios" className="bg-white py-16 lg:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-10 lg:grid-cols-[0.78fr_1.22fr]">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#587263]">
                  {landing.featureEyebrow}
                </p>
                <h2 className="mt-4 font-manrope text-4xl font-semibold tracking-tight text-[#14201b]">
                  {landing.featureTitle}
                </h2>
                <p className="mt-5 text-base leading-8 text-[#53635b]">
                  {landing.featureSubtitle}
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {landing.featureCards.map((feature, index) => {
                  const icons = [Store, WalletCards, BellRing, ShieldCheck];
                  const Icon = icons[index] ?? CheckCircle2;

                  return (
                    <Card key={feature.title} className="rounded-lg border border-[#dfe5dc] shadow-none">
                      <CardContent className="p-6">
                        <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#eaf1eb] text-[#365243]">
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <h3 className="mt-5 font-manrope text-xl font-semibold text-[#14201b]">
                          {feature.title}
                        </h3>
                        <p className="mt-3 text-sm leading-7 text-[#53635b]">
                          {feature.description}
                        </p>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section id="operacao" className="border-y border-[#dfe5dc] bg-[#eef3ee] py-16 lg:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#587263]">
                {landing.flowEyebrow}
              </p>
              <h2 className="mt-4 font-manrope text-4xl font-semibold tracking-tight text-[#14201b]">
                {landing.flowTitle}
              </h2>
            </div>

            <div className="mt-10 grid gap-4 lg:grid-cols-3">
              {landing.flowSteps.map((step) => (
                <div key={step.kicker} className="rounded-lg border border-[#d2ddd4] bg-white p-6">
                  <p className="font-manrope text-3xl font-semibold text-[#94a891]">{step.kicker}</p>
                  <h3 className="mt-5 font-manrope text-xl font-semibold text-[#14201b]">
                    {step.title}
                  </h3>
                  <p className="mt-3 text-sm leading-7 text-[#53635b]">{step.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="contato" className="bg-[#17251f] py-16 text-white lg:py-24">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-[1fr_auto] lg:items-end lg:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#a9b9ad]">
                {landing.footerEyebrow}
              </p>
              <h2 className="mt-4 font-manrope text-4xl font-semibold tracking-tight">
                {landing.footerTitle}
              </h2>
              <p className="mt-5 text-base leading-8 text-white/72">{landing.footerSubtitle}</p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row lg:justify-end">
              <Button type="button" size="lg" className="h-12 bg-white px-6 text-[#17251f] hover:bg-white/90" onClick={() => openAuth('login')}>
                {landing.footerPrimaryCta}
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="h-12 border-white/24 bg-transparent px-6 text-white hover:bg-white/10 hover:text-white"
              >
                <a href="#produto">{landing.footerSecondaryCta}</a>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#dfe5dc] bg-[#f7f8f5]">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-sm text-[#53635b] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span className="font-manrope font-semibold text-[#14201b]">{STRINGS.app.name}</span>
          <span>{landing.footerCopyright}</span>
        </div>
      </footer>
    </div>
  );
}

function ProductPreview() {
  return (
    <div className="w-full rounded-lg border border-[#cfd9cf] bg-[#17251f] p-3 shadow-[0_30px_80px_rgba(20,32,27,0.2)]">
      <div className="rounded-md bg-[#f9faf7] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e2e7df] pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#6f8176]">
              Painel StockBoard
            </p>
            <h2 className="mt-1 font-manrope text-xl font-semibold text-[#14201b]">
              Visão de hoje
            </h2>
          </div>
          <div className="flex items-center gap-2 rounded-md border border-[#dfe5dc] bg-white px-3 py-2 text-sm text-[#53635b]">
            <Activity className="h-4 w-4 text-[#587263]" aria-hidden="true" />
            Operação ativa
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            { icon: BarChart3, label: 'Receita', value: 'R$ 42.8k' },
            { icon: PackageCheck, label: 'Pedidos', value: '318' },
            { icon: CreditCard, label: 'Margem', value: '22.4%' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="rounded-md border border-[#e2e7df] bg-white p-4">
                <Icon className="h-4 w-4 text-[#587263]" aria-hidden="true" />
                <p className="mt-4 text-xs uppercase tracking-[0.16em] text-[#6f8176]">
                  {item.label}
                </p>
                <p className="mt-1 font-manrope text-2xl font-semibold text-[#14201b]">
                  {item.value}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_0.82fr]">
          <div className="rounded-md border border-[#e2e7df] bg-white p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-[#14201b]">Receita por canal</p>
                <p className="mt-1 text-xs text-[#6f8176]">Leitura consolidada</p>
              </div>
              <LineChart className="h-5 w-5 text-[#587263]" aria-hidden="true" />
            </div>
            <div className="mt-5 flex items-center gap-4 text-xs text-[#6f8176]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#587263]" aria-hidden="true" />
                Mercado Livre
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#9a623e]" aria-hidden="true" />
                Shopee
              </span>
            </div>
            <div className="mt-4 flex h-36 items-end gap-3 border-b border-[#dfe5dc]">
              {chartBars.map((bar) => (
                <div key={bar.day} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                  <div className="flex h-full w-full items-end justify-center gap-1.5">
                    <div
                      className="w-full max-w-5 rounded-t-sm bg-[#587263]"
                      style={{ height: `${bar.ml}px` }}
                      aria-hidden="true"
                    />
                    <div
                      className="w-full max-w-5 rounded-t-sm bg-[#9a623e]"
                      style={{ height: `${bar.shopee}px` }}
                      aria-hidden="true"
                    />
                  </div>
                  <span className="pb-2 text-[10px] font-medium text-[#8a988e]">
                    {bar.day}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-md bg-[#f4f6f2] px-3 py-2">
                <p className="text-[10px] uppercase tracking-[0.14em] text-[#6f8176]">Pico</p>
                <p className="mt-1 text-sm font-semibold text-[#14201b]">Sábado, R$ 7,4k</p>
              </div>
              <div className="rounded-md bg-[#f4f6f2] px-3 py-2">
                <p className="text-[10px] uppercase tracking-[0.14em] text-[#6f8176]">Tendência</p>
                <p className="mt-1 text-sm font-semibold text-[#14201b]">+12,6% na semana</p>
              </div>
            </div>
          </div>

          <div className="rounded-md border border-[#e2e7df] bg-white p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-[#14201b]">Pedidos recentes</p>
              <ReceiptText className="h-5 w-5 text-[#587263]" aria-hidden="true" />
            </div>

            <div className="mt-4 space-y-3">
              {previewRows.map((row) => (
                <div key={`${row.channel}-${row.amount}`} className="rounded-md bg-[#f4f6f2] p-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium text-[#14201b]">{row.channel}</p>
                    <span className="text-xs font-semibold text-[#587263]">{row.status}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-sm text-[#53635b]">
                    <span>{row.amount}</span>
                    <span>{row.margin}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
