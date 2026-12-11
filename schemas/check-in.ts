import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { FUTURE_TOLERANCE_SECONDS } from '@/types/check-in';
import { phoneFieldSchema } from '@/utils/phone';

export { toE164 } from '@/utils/phone';

export const visitTimeSchema = z.number().int().refine((value) => {
  return value <= Math.floor(Date.now() / 1000) + FUTURE_TOLERANCE_SECONDS;
}, { message: 'Time cannot be in the future' });

export const visitIdSchema = z.string().refine((value) => ObjectId.isValid(value), {
  message: 'Visit not found',
});

const remarkSchema = z.string().trim().max(500);

export const checkInInputSchema = z.object({
  phone: phoneFieldSchema,
  checkedInAt: visitTimeSchema,
  createIfMissing: z.boolean(),
  manualSkip: z.boolean().optional().default(false),
  skipRemark: remarkSchema.optional().default(''),
}).superRefine((value, ctx) => {
  if (value.manualSkip && value.skipRemark.length === 0) {
    ctx.addIssue({ code: 'custom', path: ['skipRemark'], message: 'Enter a remark to skip the charge' });
  }
});

export const checkOutInputSchema = z.object({
  id: visitIdSchema,
  checkedOutAt: visitTimeSchema,
  amountDueCents: z.number().int().nonnegative().max(10_000_000),
  amountOverrideReason: remarkSchema.optional().default(''),
  manualSkip: z.boolean(),
  skipRemark: remarkSchema.optional().default(''),
}).superRefine((value, ctx) => {
  if (value.manualSkip && value.skipRemark.length === 0) {
    ctx.addIssue({ code: 'custom', path: ['skipRemark'], message: 'Enter a remark to skip the charge' });
  }
});

export const previewCheckoutSchema = z.object({
  id: visitIdSchema,
  checkedOutAt: visitTimeSchema,
  manualSkip: z.boolean().optional().default(false),
  skipRemark: remarkSchema.optional().default(''),
});

export const paymentInputSchema = z.object({
  id: visitIdSchema,
  method: z.enum(['fps', 'octopus', 'cash', 'other']),
  amountPaidCents: z.number().int().positive().max(10_000_000),
  note: remarkSchema.optional().default(''),
});

export const amountUpdateSchema = z.object({
  id: visitIdSchema,
  amountDueCents: z.number().int().positive().max(10_000_000),
  reason: remarkSchema.optional().default(''),
});

export const reasonSchema = z.object({
  id: visitIdSchema,
  reason: remarkSchema.min(1, 'Enter a reason'),
});

export const hintInputSchema = z.object({
  userId: visitIdSchema,
  checkedInAt: visitTimeSchema,
});
