import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  tenantName: z.string().min(2),
  lgpdConsent: z.literal(true, { message: 'LGPD consent is required to register' }),
});

export type RegisterDto = z.infer<typeof registerSchema>;
