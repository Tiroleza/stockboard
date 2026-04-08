import { z } from 'zod';

export const emailChangeConfirmSchema = z.object({
  code: z.string().trim().min(6).max(6),
  newEmail: z.string().email().trim().toLowerCase(),
});

export type EmailChangeConfirmDto = z.infer<typeof emailChangeConfirmSchema>;
