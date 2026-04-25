import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { loginSchema, type LoginFormValues } from '@/lib/schemas/auth.schemas';
import { STRINGS } from '@/lib/constants/strings';

export default function LoginPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const setAuth = useAuthStore((s) => s.setAuth);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isCardOpen, setIsCardOpen] = useState(false);
  const loginCardRef = useRef<HTMLDivElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const S = STRINGS.auth.login;
  const L = STRINGS.auth.login.landing;

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const isSubmitting = form.formState.isSubmitting;

  useEffect(() => {
    if (!isCardOpen) return;

    const frame = window.requestAnimationFrame(() => {
      loginCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      emailInputRef.current?.focus();
    });

    return () => window.cancelAnimationFrame(frame);
  }, [isCardOpen]);

  if (user) {
    return <Navigate to="/" replace />;
  }

  function openLoginCard() {
    setIsCardOpen(true);
  }

  async function onSubmit(values: LoginFormValues) {
    setServerError(null);

    try {
      const { data } = await api.post('/auth/login', values);
      setAuth(data.data.user, data.data.accessToken);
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
        setServerError(S.genericError);
      } else {
        setServerError(STRINGS.errors.network);
      }
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,hsl(var(--primary)/0.18),transparent_34%),radial-gradient(circle_at_bottom_right,hsl(var(--secondary)/0.14),transparent_28%)]" />
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-background via-background/80 to-transparent" />

        <header className="relative z-10">
          <div className="container flex items-center justify-between py-6">
            <div className="flex items-center gap-4">
              <div>
                <p className="font-manrope text-xl font-extrabold tracking-[-0.05em]">
                  {STRINGS.app.name}
                </p>
                <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
                  {L.badge}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button variant="ghost" asChild className="hidden sm:inline-flex">
                <a href="#product">{L.headerCta}</a>
              </Button>
              <Button
                type="button"
                size="sm"
                className="rounded-full px-5"
                onClick={openLoginCard}
                data-testid="open-login-card"
                aria-expanded={isCardOpen}
                aria-controls="login-card"
              >
                {L.openCardButton}
              </Button>
            </div>
          </div>
        </header>

        <main className="relative z-10">
          <section className="container grid gap-10 pb-14 pt-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(20rem,26rem)] lg:items-center lg:pb-20 lg:pt-10">
            <div className="max-w-3xl">
              <div className="inline-flex items-center rounded-full border border-border/70 bg-background/80 px-4 py-2 text-xs font-semibold uppercase tracking-[0.28em] text-muted-foreground shadow-ambient-sm backdrop-blur">
                {L.heroEyebrow}
              </div>

              <h1 className="mt-8 max-w-4xl font-manrope text-4xl font-extrabold leading-[1.02] tracking-[-0.06em] text-foreground sm:text-5xl lg:text-6xl">
                {L.heroTitle}{' '}
                <span className="font-['Noto_Serif'] font-black italic text-primary">
                  {L.heroAccent}
                </span>
              </h1>

              <p className="mt-6 max-w-2xl text-lg leading-8 text-muted-foreground">
                {L.heroDescription}
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button
                  type="button"
                  size="lg"
                  className="rounded-full px-8 text-base"
                  onClick={openLoginCard}
                  data-testid="open-login-card-hero"
                  aria-expanded={isCardOpen}
                  aria-controls="login-card"
                >
                  {L.heroPrimaryButton}
                </Button>
                <Button variant="outline" size="lg" asChild className="rounded-full px-8 text-base">
                  <a href="#product">{L.heroSecondaryButton}</a>
                </Button>
              </div>

              <ul className="mt-10 grid gap-3 text-sm text-foreground sm:grid-cols-3">
                {L.heroProofs.map((proof) => (
                  <li
                    key={proof}
                    className="rounded-2xl border border-border/70 bg-background/75 px-4 py-4 shadow-ambient-sm backdrop-blur"
                  >
                    {proof}
                  </li>
                ))}
              </ul>

              <div className="mt-10 grid gap-4 sm:grid-cols-3">
                {L.metrics.map((metric) => (
                  <Card key={metric.label} className="border border-border/70 bg-background/80 shadow-ambient-sm">
                    <CardContent className="p-5">
                      <p className="font-manrope text-3xl font-extrabold tracking-[-0.05em] text-foreground">
                        {metric.value}
                      </p>
                      <p className="mt-2 text-sm leading-6 text-muted-foreground">{metric.label}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>

            <div
              id="login-card"
              ref={loginCardRef}
              className={cn(
                'rounded-[2rem] border border-border/70 bg-background/60 p-4 shadow-ambient-lg backdrop-blur-xl transition-all duration-500',
                isCardOpen ? 'lg:p-5' : 'lg:translate-y-4',
              )}
            >
              <div
                className={cn(
                  'overflow-hidden rounded-[1.6rem] border border-border/60 bg-card/85 shadow-ambient transition-all duration-500',
                  isCardOpen ? 'min-h-[34rem]' : 'min-h-[20rem]',
                )}
              >
                {!isCardOpen ? (
                  <div className="flex h-full flex-col justify-between gap-8 p-7">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.28em] text-primary">
                        {L.previewEyebrow}
                      </p>
                      <h2 className="mt-4 font-manrope text-3xl font-extrabold leading-tight tracking-[-0.05em] text-foreground">
                        {L.previewTitle}
                      </h2>
                      <p className="mt-4 text-sm leading-7 text-muted-foreground">
                        {L.previewDescription}
                      </p>
                    </div>

                    <ul className="space-y-3 text-sm text-foreground">
                      {L.previewHighlights.map((highlight) => (
                        <li
                          key={highlight}
                          className="rounded-2xl border border-border/60 bg-background/80 px-4 py-3"
                        >
                          {highlight}
                        </li>
                      ))}
                    </ul>

                    <Button
                      type="button"
                      size="lg"
                      className="w-full rounded-full text-base"
                      onClick={openLoginCard}
                      data-testid="open-login-card-panel"
                      aria-expanded={false}
                    >
                      {L.openCardButton}
                    </Button>
                  </div>
                ) : (
                  <div className="p-7">
                    <div className="mb-6 flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-primary">
                          {L.formEyebrow}
                        </p>
                        <h2 className="mt-3 font-manrope text-3xl font-extrabold tracking-[-0.05em] text-foreground">
                          {L.formTitle}
                        </h2>
                        <p className="mt-3 max-w-md text-sm leading-7 text-muted-foreground">
                          {L.formDescription}
                        </p>
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="rounded-full px-4"
                        onClick={() => setIsCardOpen(false)}
                      >
                        {L.collapseCardButton}
                      </Button>
                    </div>

                    <Form {...form}>
                      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-4">
                        <FormField
                          control={form.control}
                          name="email"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{S.emailLabel}</FormLabel>
                              <FormControl>
                                <Input
                                  type="email"
                                  placeholder={S.emailPlaceholder}
                                  autoComplete="email"
                                  {...field}
                                  ref={(node) => {
                                    field.ref(node);
                                    emailInputRef.current = node;
                                  }}
                                  data-testid="login-email"
                                  className="h-12 rounded-2xl border-border/70 bg-background/80"
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="password"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{S.passwordLabel}</FormLabel>
                              <FormControl>
                                <Input
                                  type="password"
                                  placeholder={S.passwordPlaceholder}
                                  autoComplete="current-password"
                                  {...field}
                                  data-testid="login-password"
                                  className="h-12 rounded-2xl border-border/70 bg-background/80"
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        {serverError && (
                          <p role="alert" className="text-sm font-medium text-destructive">
                            {serverError}
                          </p>
                        )}

                        <Button
                          type="submit"
                          className="h-12 w-full rounded-full text-base"
                          disabled={isSubmitting}
                          data-testid="submit-login"
                        >
                          {isSubmitting ? S.submittingButton : S.submitButton}
                        </Button>
                      </form>
                    </Form>

                    <div className="mt-6 rounded-2xl border border-border/60 bg-background/80 p-4">
                      <p className="text-sm leading-7 text-muted-foreground">{L.formFootnote}</p>
                      <p className="mt-3 text-sm font-medium text-foreground">
                        <Link
                          to="/register"
                          className="rounded-sm underline-offset-4 transition hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {S.registerLink}
                        </Link>
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          <section id="product" className="border-t border-border/70 bg-background/85 py-16">
            <div className="container">
              <div className="max-w-3xl">
                <p className="text-xs font-semibold uppercase tracking-[0.28em] text-primary">
                  {L.featureEyebrow}
                </p>
                <h2 className="mt-4 font-manrope text-3xl font-extrabold tracking-[-0.05em] text-foreground sm:text-4xl">
                  {L.featureTitle}
                </h2>
                <p className="mt-5 text-base leading-8 text-muted-foreground">
                  {L.featureDescription}
                </p>
              </div>

              <div className="mt-10 grid gap-5 lg:grid-cols-3">
                {L.featureCards.map((card, index) => (
                  <Card
                    key={card.title}
                    className="border border-border/70 bg-card/85 shadow-ambient-sm transition-transform duration-300 hover:-translate-y-1"
                  >
                    <CardContent className="p-6">
                      <p className="text-xs font-semibold uppercase tracking-[0.28em] text-primary">
                        0{index + 1}
                      </p>
                      <h3 className="mt-4 font-manrope text-2xl font-bold tracking-[-0.04em] text-foreground">
                        {card.title}
                      </h3>
                      <p className="mt-4 text-sm leading-7 text-muted-foreground">{card.description}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </section>
        </main>
      </div>

      <footer className="border-t border-border/70 bg-card/70 py-14">
        <div className="container">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
            <div className="max-w-md">
              <p className="font-manrope text-3xl font-extrabold tracking-[-0.06em] text-foreground sm:text-4xl">
                {STRINGS.app.name}
              </p>
              <p className="mt-4 text-sm leading-7 text-muted-foreground">{L.footerDescription}</p>
            </div>

            {L.footerColumns.map((column) => (
              <div key={column.title}>
                <p className="text-xs font-semibold uppercase tracking-[0.28em] text-primary">
                  {column.title}
                </p>
                <ul className="mt-4 space-y-3 text-sm leading-7 text-muted-foreground">
                  {column.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-10 flex flex-col gap-3 border-t border-border/70 pt-6 text-sm text-muted-foreground lg:flex-row lg:items-center lg:justify-between">
            <span>{L.footerStatus}</span>
            <span>{L.footerNote}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
