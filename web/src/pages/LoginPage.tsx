import { useEffect, useRef, useState } from 'react';
import { ArrowRight, BellRing, Eye, ImagePlus, Wallet } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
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

export default function LoginPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [loginServerError, setLoginServerError] = useState<string | null>(null);
  const [registerServerError, setRegisterServerError] = useState<string | null>(null);
  const [loginMenuOpen, setLoginMenuOpen] = useState(false);
  const [authPanelView, setAuthPanelView] = useState<'login' | 'register'>('login');
  const loginMenuRef = useRef<HTMLDivElement>(null);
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
      if (loginMenuRef.current && !loginMenuRef.current.contains(event.target as Node)) {
        setLoginMenuOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function toggleLoginMenu() {
    setLoginServerError(null);
    setRegisterServerError(null);
    if (loginMenuOpen) {
      setAuthPanelView('login');
      setLoginMenuOpen(false);
      return;
    }

    setAuthPanelView('login');
    setLoginMenuOpen(true);
  }

  function openLoginMenu() {
    setLoginServerError(null);
    setRegisterServerError(null);
    setAuthPanelView('login');
    setLoginMenuOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openRegisterPanel() {
    setLoginServerError(null);
    setRegisterServerError(null);
    setAuthPanelView('register');
  }

  function openLoginPanel() {
    setLoginServerError(null);
    setRegisterServerError(null);
    setAuthPanelView('login');
  }

  async function onLoginSubmit(values: LoginFormValues) {
    setLoginServerError(null);
    try {
      const { data } = await api.post('/auth/login', values);
      setAuth(data.data.user, data.data.accessToken);
      setLoginMenuOpen(false);
      setAuthPanelView('login');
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

      if (status === 401 || status === 403) {
        setLoginServerError(STRINGS.auth.login.genericError);
      } else {
        setLoginServerError(STRINGS.errors.network);
      }
    }
  }

  async function onRegisterSubmit(values: RegisterFormValues) {
    setRegisterServerError(null);
    try {
      const { data } = await api.post('/auth/register', values);
      setAuth(data.data.user, data.data.accessToken);
      setLoginMenuOpen(false);
      setAuthPanelView('login');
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
      } else if (status && status >= 400 && status < 500) {
        setRegisterServerError(STRINGS.auth.register.genericError);
      } else {
        setRegisterServerError(STRINGS.errors.network);
      }
    }
  }

  const featureItems = [
    {
      icon: Eye,
      title: landing.features.multichannelTitle,
      description: landing.features.multichannelDescription,
    },
    {
      icon: Wallet,
      title: landing.features.financeTitle,
      description: landing.features.financeDescription,
    },
    {
      icon: BellRing,
      title: landing.features.alertsTitle,
      description: landing.features.alertsDescription,
    },
  ];
  const flowSteps = landing.flowSteps;

  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(76,100,85,0.12),transparent_28%),radial-gradient(circle_at_85%_12%,rgba(141,78,45,0.12),transparent_24%),linear-gradient(180deg,rgba(255,255,255,0.84),rgba(248,245,239,0.98))]" />
      <div className="pointer-events-none absolute left-0 top-0 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
      <div className="pointer-events-none absolute right-0 top-16 h-80 w-80 rounded-full bg-primary/8 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-4 pb-10 pt-6 sm:px-6 lg:px-8">
        <header className="sticky top-4 z-40">
          <div className="flex items-center justify-between gap-4 rounded-full border border-white/70 bg-white/86 px-5 py-3 shadow-[0_18px_40px_-28px_rgba(71,71,63,0.34)] backdrop-blur-xl">
            <Link
              to="/login"
              className="inline-block rounded-sm text-[27.2px] font-black tracking-tighter text-primary transition-all duration-200 hover:scale-[1.02] hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
              style={{ fontFamily: "'Noto Serif', serif" }}
            >
              {STRINGS.app.name}
            </Link>

            <nav className="hidden items-center gap-8 md:flex">
              {landing.navLinks.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  className="text-sm font-medium text-foreground/68 transition-colors hover:text-foreground"
                >
                  {link.label}
                </a>
              ))}
            </nav>

            <div ref={loginMenuRef} className="relative shrink-0">
              <Button
                type="button"
                variant="outline"
                className="h-11 rounded-full border-primary/15 bg-white/80 px-5 text-foreground backdrop-blur-sm"
                aria-expanded={loginMenuOpen}
                aria-controls="login-menu"
                onClick={toggleLoginMenu}
              >
                {landing.loginButton}
              </Button>

              {loginMenuOpen && (
                <Card
                  id="login-menu"
                  className="absolute right-0 top-full z-30 mt-3 w-[min(28rem,calc(100vw-2rem))] max-h-[calc(100vh-6rem)] overflow-y-auto rounded-[0.95rem] border border-white/70 bg-[rgba(247,244,238,0.94)] shadow-[0_30px_80px_-46px_rgba(35,49,43,0.52)] backdrop-blur-[22px]"
                >
                  {authPanelView === 'login' ? (
                    <>
                      <CardHeader className="mx-auto w-full max-w-[20rem] space-y-2 pb-4">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.24em] text-primary/80">
                          {landing.formEyebrow}
                        </span>
                        <div>
                          <CardTitle className="font-manrope text-2xl font-semibold">
                            {STRINGS.auth.login.title}
                          </CardTitle>
                          <CardDescription className="mt-1 text-sm leading-6">
                            {landing.formSubtitle}
                          </CardDescription>
                        </div>
                      </CardHeader>

                      <CardContent className="mx-auto w-full max-w-[20rem] space-y-4">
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
                                      className="h-11 rounded-lg border-border/75 bg-background/90 px-4"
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
                                      className="h-11 rounded-lg border-border/75 bg-background/90 px-4"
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
                              className="h-11 w-full rounded-lg bg-primary text-base shadow-ambient hover:bg-primary/92"
                              disabled={isLoginSubmitting}
                            >
                              {isLoginSubmitting
                                ? STRINGS.auth.login.submittingButton
                                : STRINGS.auth.login.submitButton}
                            </Button>
                          </form>
                        </Form>

                        <div className="border-t border-border/60 pt-4">
                          <Button
                            type="button"
                            variant="outline"
                            className="h-10 w-full rounded-lg border-primary/15 bg-white/95"
                            onClick={openRegisterPanel}
                          >
                            {landing.registerButton}
                          </Button>
                        </div>
                      </CardContent>
                    </>
                  ) : (
                    <>
                      <CardHeader className="space-y-1 pb-4">
                        <CardTitle className="font-manrope text-2xl font-semibold">
                          {STRINGS.auth.register.title}
                        </CardTitle>
                        <CardDescription className="text-sm leading-6">
                          {STRINGS.auth.register.subtitle}
                        </CardDescription>
                      </CardHeader>

                      <CardContent className="space-y-4">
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
                                      className="h-11 rounded-lg border-border/75 bg-background/90 px-4"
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
                                      className="h-11 rounded-lg border-border/75 bg-background/90 px-4"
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
                                      className="h-11 rounded-lg border-border/75 bg-background/90 px-4"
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
                                  <FormLabel>{STRINGS.auth.register.confirmPasswordLabel}</FormLabel>
                                  <FormControl>
                                    <Input
                                      type="password"
                                      placeholder={STRINGS.auth.register.confirmPasswordPlaceholder}
                                      autoComplete="new-password"
                                      className="h-11 rounded-lg border-border/75 bg-background/90 px-4"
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
                                <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-lg">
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
                              className="h-11 w-full rounded-lg bg-primary text-base shadow-ambient hover:bg-primary/92"
                              disabled={isRegisterSubmitting}
                            >
                              {isRegisterSubmitting
                                ? STRINGS.auth.register.submittingButton
                                : STRINGS.auth.register.submitButton}
                            </Button>
                          </form>
                        </Form>

                        <p className="text-center text-sm text-muted-foreground">
                          <button
                            type="button"
                            className="rounded-sm underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            onClick={openLoginPanel}
                          >
                            {STRINGS.auth.register.loginLink}
                          </button>
                        </p>
                      </CardContent>
                    </>
                  )}
                </Card>
              )}
            </div>
          </div>
        </header>

        <main className="space-y-20 pb-6 pt-8 lg:space-y-24 lg:pt-12">
          <section className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)] lg:items-center">
            <div className="max-w-2xl space-y-7">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 rounded-full border border-primary/12 bg-white/72 px-4 py-2 text-xs font-semibold uppercase tracking-[0.24em] text-primary/80 backdrop-blur-sm">
                  <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
                  {landing.announcement}
                </div>

                <div className="flex flex-wrap gap-2">
                  {landing.marketplaces.map((item) => (
                    <span
                      key={item}
                      className="rounded-full border border-primary/10 bg-primary/5 px-3 py-1 text-sm font-medium text-primary/88"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-5">
                <h1 className="font-manrope text-4xl font-semibold tracking-tight text-foreground sm:text-5xl lg:text-[4.35rem] lg:leading-[0.98]">
                  <span className="block text-primary">{landing.heroTitleLead}</span>
                  <span className="block">{landing.heroTitle}</span>
                </h1>
                <p className="max-w-xl text-base leading-8 text-muted-foreground sm:text-lg">
                  {landing.heroSubtitle}
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button asChild size="lg" className="h-12 rounded-full bg-primary px-6 text-primary-foreground hover:bg-primary/92">
                  <a href="#produto">
                    {landing.heroPrimaryCta}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="h-12 rounded-full border-primary/12 bg-white/80 px-6"
                >
                  <a href="#beneficios">{landing.heroSecondaryCta}</a>
                </Button>
              </div>

              <p className="text-sm leading-7 text-muted-foreground">{landing.trustLabel}</p>

              <div className="flex flex-wrap gap-3">
                {landing.heroHighlights.map((highlight) => (
                  <div
                    key={highlight}
                    className="rounded-full border border-white/70 bg-white/74 px-4 py-2 text-sm text-foreground/76 shadow-ambient-sm"
                  >
                    {highlight}
                  </div>
                ))}
              </div>
            </div>

            <div id="produto" className="relative mx-auto w-full max-w-[36rem] lg:mx-0">
              <div className="rounded-[2.5rem] border border-primary/10 bg-[linear-gradient(160deg,rgba(76,100,85,0.14),rgba(255,255,255,0.92))] p-5 shadow-[0_36px_90px_-56px_rgba(71,71,63,0.46)]">
                <div className="rounded-[2rem] border border-dashed border-primary/18 bg-white/55 p-6 backdrop-blur-sm sm:p-8">
                  <div className="text-xs font-semibold uppercase tracking-[0.24em] text-primary/76">
                    {landing.galleryItems[0]?.kicker}
                  </div>
                  <div className="mt-8 flex min-h-[20rem] flex-col items-center justify-center rounded-[1.75rem] border border-primary/10 bg-background/70 px-6 text-center sm:min-h-[23rem]">
                    <div className="rounded-full bg-primary/10 p-4 text-primary">
                      <ImagePlus className="h-8 w-8" aria-hidden="true" />
                    </div>
                    <h2 className="mt-5 font-manrope text-2xl font-semibold text-foreground">
                      {landing.galleryItems[0]?.title}
                    </h2>
                    <p className="mt-3 max-w-sm text-sm leading-7 text-muted-foreground">
                      {landing.galleryItems[0]?.description}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {landing.galleryItems.slice(1).map((item) => (
                  <div
                    key={item.kicker}
                    className="rounded-[1.75rem] border border-white/75 bg-white/82 p-5 shadow-ambient backdrop-blur-sm"
                  >
                    <div className="text-xs font-semibold uppercase tracking-[0.24em] text-primary/76">
                      {item.kicker}
                    </div>
                    <div className="mt-4 flex min-h-[12rem] flex-col justify-between rounded-[1.5rem] border border-dashed border-primary/18 bg-primary/5 p-5">
                      <div className="rounded-full bg-white p-2 text-primary w-fit shadow-ambient-sm">
                        <ImagePlus className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className="font-manrope text-xl font-semibold text-foreground">
                          {item.title}
                        </h3>
                        <p className="mt-2 text-sm leading-7 text-muted-foreground">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-5 rounded-[1.75rem] border border-white/75 bg-white/82 p-6 shadow-ambient backdrop-blur-sm">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-primary/76">
                  {landing.galleryEyebrow}
                </p>
                <h2 className="mt-3 font-manrope text-2xl font-semibold text-foreground">
                  {landing.galleryTitle}
                </h2>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">
                  {landing.previewSubtitle}
                </p>
              </div>
            </div>
          </section>

          <section id="beneficios" className="space-y-10">
            <div className="grid gap-4 lg:grid-cols-[0.88fr_1.12fr]">
              <div className="rounded-[2rem] border border-white/70 bg-[linear-gradient(180deg,rgba(255,255,255,0.9),rgba(255,255,255,0.72))] p-7 shadow-ambient backdrop-blur-sm sm:p-8">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-primary/76">
                  {landing.flowEyebrow}
                </p>
                <h2 className="mt-4 max-w-md font-manrope text-3xl font-semibold tracking-tight text-foreground sm:text-[2.4rem] sm:leading-tight">
                  {landing.flowTitle}
                </h2>
                <p className="mt-4 max-w-lg text-base leading-8 text-muted-foreground">
                  {landing.flowSubtitle}
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {flowSteps.map((step) => (
                  <div
                    key={step.kicker}
                    className="rounded-[1.75rem] border border-white/75 bg-white/80 p-6 shadow-ambient backdrop-blur-sm"
                  >
                    <span className="text-xs font-semibold uppercase tracking-[0.24em] text-primary/72">
                      {step.kicker}
                    </span>
                    <h3 className="mt-5 font-manrope text-xl font-semibold text-foreground">
                      {step.title}
                    </h3>
                    <p className="mt-3 text-sm leading-7 text-muted-foreground">
                      {step.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mx-auto max-w-3xl text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-primary/76">
                {landing.featureEyebrow}
              </p>
              <h2 className="mt-4 font-manrope text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                {landing.featureTitle}
              </h2>
              <p className="mt-4 text-base leading-8 text-muted-foreground">
                {landing.featureSubtitle}
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {featureItems.map((feature) => {
                const Icon = feature.icon;
                return (
                  <Card
                    key={feature.title}
                    className="border border-white/75 bg-white/80 shadow-ambient transition-transform duration-300 hover:-translate-y-0.5 hover:shadow-ambient-lg"
                  >
                    <CardContent className="p-6">
                      <div className="w-fit rounded-full bg-primary/10 p-3 text-primary">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <h3 className="mt-5 font-manrope text-xl font-semibold text-foreground">
                        {feature.title}
                      </h3>
                      <p className="mt-3 text-sm leading-7 text-muted-foreground">
                        {feature.description}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </section>

          <section
            id="contato"
            className="rounded-[2.5rem] bg-[linear-gradient(180deg,#274137_0%,#183129_100%)] px-6 py-10 text-white shadow-[0_45px_100px_-70px_rgba(0,0,0,0.55)] sm:px-8 lg:px-12"
          >
            <div className="mx-auto max-w-3xl text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-white/70">
                {landing.footerEyebrow}
              </p>
              <h2 className="mt-4 font-manrope text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                {landing.footerTitle}
              </h2>
              <p className="mt-4 text-base leading-8 text-white/72">
                {landing.footerSubtitle}
              </p>

              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Button
                  type="button"
                  size="lg"
                  className="h-12 rounded-full bg-white px-6 text-primary hover:bg-white/92"
                  onClick={openLoginMenu}
                >
                  {landing.footerPrimaryCta}
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="h-12 rounded-full border-white/25 bg-transparent px-6 text-white hover:bg-white/10 hover:text-white"
                >
                  <a href="#produto">
                    {landing.footerSecondaryCta}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                </Button>
              </div>
            </div>
          </section>
        </main>

        <footer className="mt-10 flex flex-col gap-3 border-t border-border/60 pt-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <Link
            to="/login"
            className="inline-block rounded-sm text-[27.2px] font-black tracking-tighter text-primary transition-opacity hover:opacity-90"
            style={{ fontFamily: "'Noto Serif', serif" }}
          >
            {STRINGS.app.name}
          </Link>
          <p>{landing.footerCopyright}</p>
        </footer>
      </div>
    </div>
  );
}
