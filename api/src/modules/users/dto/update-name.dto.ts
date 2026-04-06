import { z } from 'zod';

export const updateNameSchema = z.object({
  name: z.string().trim().min(1).max(50),
});

export type UpdateNameDto = z.infer<typeof updateNameSchema>;
