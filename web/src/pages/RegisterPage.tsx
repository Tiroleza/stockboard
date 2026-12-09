import { useState } from 'react';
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
import { registerSchema, type RegisterFormValues } from '@/lib/schemas/auth.schemas';
import { STRINGS } from '@/lib/constants/strings';

export default function RegisterPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      tenantName: '',
      email: '',
      password: '',
      confirmPassword: '',
      lgpdConsent: false as unknown as true,
    },
  });

  const isSubmitting = form.formState.isSubmitting;

  async function onSubmit(values: RegisterFormValues) {
    setServerError(null);
    try {
      const { data } = await api.post('/auth/register', values);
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

      if (status === 409) {
        setServerError('Este e-mail já está cadastrado.');
      } else if (status && status >= 400 && status < 500) {
        setServerError(STRINGS.auth.register.genericError);
      } else {
        setServerError(STRINGS.errors.network);
      }
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <Card className="w-full max-w-sm">
        <CardHeader className="space-y-1">
          <CardTitle className="font-manrope text-2xl font-bold">{STRINGS.auth.register.title}</CardTitle>
          <CardDescription>{STRINGS.auth.register.subtitle}</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-4">
              <FormField
                control={form.control}
                name="tenantName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{STRINGS.auth.register.tenantNameLabel}</FormLabel>
                    <FormControl>
                      <Input
                        type="text"
                        placeholder={STRINGS.auth.register.tenantNamePlaceholder}
                        autoComplete="organization"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{STRINGS.auth.register.emailLabel}</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder={STRINGS.auth.register.emailPlaceholder}
                        autoComplete="email"
                        {...field}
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
                    <FormLabel>{STRINGS.auth.register.passwordLabel}</FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        placeholder={STRINGS.auth.register.passwordPlaceholder}
                        autoComplete="new-password"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{STRINGS.auth.register.confirmPasswordLabel}</FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        placeholder={STRINGS.auth.register.confirmPasswordPlaceholder}
                        autoComplete="new-password"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="lgpdConsent"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                    <FormControl>
                      <Checkbox
                        checked={field.value === true}
                        onCheckedChange={(checked) => field.onChange(checked === true ? true : false)}
                      />
                    </FormControl>
                    <div className="space-y-1 leading-none">
                      <FormLabel className="font-normal text-sm">
                        {STRINGS.auth.register.lgpdConsentLabel}
                      </FormLabel>
                      <FormMessage />
                    </div>
                  </FormItem>
                )}
              />

              {/* Server error — user-friendly message, never raw object (ADR-008, Rule 10) */}
              {serverError && (
                <p role="alert" className="text-sm font-medium text-destructive">
                  {serverError}
                </p>
              )}

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting
                  ? STRINGS.auth.register.submittingButton
                  : STRINGS.auth.register.submitButton}
              </Button>
            </form>
          </Form>

          <p className="mt-4 text-center text-sm text-muted-foreground">
            <Link
              to="/login"
              className="underline-offset-4 hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
            >
              {STRINGS.auth.register.loginLink}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
