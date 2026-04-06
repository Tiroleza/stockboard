import { z } from 'zod';

export const inviteUserSchema = z.object({
  email: z.string().email().trim().toLowerCase(),
  name: z.string().trim().min(1).max(50).optional(),
  temporaryPassword: z.string().min(8).max(128),
  role: z.enum(['OWNER', 'ASSISTANT']).default('ASSISTANT'),
});

export type InviteUserDto = z.infer<typeof inviteUserSchema>;
