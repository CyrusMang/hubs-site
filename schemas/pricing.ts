import { z } from 'zod';

const centsSchema = z.number().int().nonnegative().max(10_000_000);

export const pricingUpdateSchema = z.object({
  hourPassPriceCents: centsSchema,
  dayPassPriceCents: centsSchema,
  hotDesk3PriceCents: centsSchema,
  hotDesk5PriceCents: centsSchema,
  graceMinutes: z.number().int().min(0).max(180),
  minimumBillableHours: z.number().int().min(1).max(24),
  switchToDayPassWhenCheaper: z.boolean(),
  note: z.string().trim().max(500).optional().default(''),
});
