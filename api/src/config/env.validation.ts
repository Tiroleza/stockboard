import { z } from 'zod';

const browserOrigin = z.string().trim().transform((value, context) => {
  const url = URL.canParse(value) ? new URL(value) : undefined;
  if (!url || !['http:', 'https:'].includes(url.protocol) || url.username || url.password
    || url.pathname !== '/' || url.search || url.hash) {
    context.addIssue({ code: 'custom', message: 'Use an HTTP or HTTPS origin without a path' });
    return z.NEVER;
  }
  return url.origin;
});

const DEV_DEFAULTS = {
  JWT_SECRET: 'dev-jwt-secret-minimum-32-characters',
  JWT_REFRESH_SECRET: 'dev-refresh-secret-minimum-32-characters',
  AES_ENCRYPTION_KEY: '0000000000000000000000000000000000000000000000000000000000000000',
  ML_APP_ID: 'dev-ml-app-id',
  ML_CLIENT_SECRET: 'dev-ml-client-secret',
  ML_WEBHOOK_SECRET: 'dev-ml-webhook-secret',
  SHOPEE_PARTNER_ID: '0',
  SHOPEE_PARTNER_KEY: 'dev-shopee-partner-key',
  SHOPEE_WEBHOOK_SECRET: 'dev-shopee-webhook-secret',
} satisfies Partial<Record<keyof Env, string>>;

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(3000),
  FRONTEND_URL: z.url({ protocol: /^https?$/ }).optional(),
  CORS_ORIGINS: z.string()
    .transform(value => value.trim() ? value.split(',') : [])
    .pipe(z.array(browserOrigin))
    .optional(),
  DATABASE_URL: z.string().optional(),
  DATABASE_POOL_URL: z.string().optional(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  REDIS_URL: z.string().min(1, 'REDIS_URL is required').optional(),
  AES_ENCRYPTION_KEY: z.string().regex(/^[0-9a-f]{64}$/i, 'AES_ENCRYPTION_KEY must be 64 hex chars (32 bytes)'),
  ML_APP_ID: z.string().min(1, 'ML_APP_ID is required'),
  ML_CLIENT_SECRET: z.string().min(1, 'ML_CLIENT_SECRET is required'),
  ML_WEBHOOK_SECRET: z.string().min(1, 'ML_WEBHOOK_SECRET is required'),
  SHOPEE_PARTNER_ID: z.string().min(1, 'SHOPEE_PARTNER_ID is required'),
  SHOPEE_PARTNER_KEY: z.string().min(1, 'SHOPEE_PARTNER_KEY is required'),
  SHOPEE_WEBHOOK_SECRET: z.string().min(1, 'SHOPEE_WEBHOOK_SECRET is required'),
}).refine((env) => env.DATABASE_URL || env.DATABASE_POOL_URL, {
  message: 'DATABASE_URL or DATABASE_POOL_URL is required',
  path: ['DATABASE_URL'],
}).superRefine((env, context) => {
  if (env.NODE_ENV !== 'production') return;

  for (const key of ['JWT_SECRET', 'JWT_REFRESH_SECRET'] as const) {
    if (/^(dev-|change-me-)/i.test(env[key].trim())) {
      context.addIssue({ code: 'custom', path: [key], message: 'Replace the example secret in production' });
    }
  }
  if (env.JWT_SECRET === env.JWT_REFRESH_SECRET) {
    context.addIssue({ code: 'custom', path: ['JWT_REFRESH_SECRET'], message: 'Use a different secret for refresh tokens' });
  }
  if (env.AES_ENCRYPTION_KEY === DEV_DEFAULTS.AES_ENCRYPTION_KEY) {
    context.addIssue({ code: 'custom', path: ['AES_ENCRYPTION_KEY'], message: 'Replace the example encryption key in production' });
  }
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const definedConfig = Object.fromEntries(
    Object.entries(config).filter(([, value]) => value !== undefined),
  );
  const nodeEnv = definedConfig.NODE_ENV === 'production'
    ? 'production'
    : definedConfig.NODE_ENV ?? 'development';
  const configWithDefaults = {
    ...(nodeEnv === 'production' ? {} : DEV_DEFAULTS),
    ...definedConfig,
    NODE_ENV: nodeEnv,
  };
  const result = envSchema.safeParse(configWithDefaults);
  if (!result.success) {
    const errors = result.error.flatten().fieldErrors;
    console.error('Invalid environment variables:');
    Object.entries(errors).forEach(([key, messages]) => {
      console.error(`  ${key}: ${messages?.join(', ')}`);
    });
    process.exit(1);
  }
  return result.data;
}
