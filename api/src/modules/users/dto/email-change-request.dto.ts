import { z } from 'zod';

// No fields needed — the code is sent to the user's current email on file.
export const emailChangeRequestSchema = z.object({});

export type EmailChangeRequestDto = z.infer<typeof emailChangeRequestSchema>;
