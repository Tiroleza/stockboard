import { z } from 'zod';

const money = z.number().int().min(0).max(100_000_000);
export const productSchema = z.object({
  name: z.string().trim().min(2).max(160),
  sku: z.string().trim().min(1).max(64).transform(value => value.toUpperCase()),
  salePriceCents: money.nullable(),
  purchaseCostCents: money,
  packagingCostCents: money,
  otherCostCents: money,
  notes: z.string().trim().max(1000).nullable(),
}).strict();
export type ProductInput = z.infer<typeof productSchema>;
