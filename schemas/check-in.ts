import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { FUTURE_TOLERANCE_SECONDS } from '@/types/check-in';
import { phoneFieldSchema } from '@/utils/phone';

export { toE164 } from '@/utils/phone';

export const visitTimeSchema = z.number().int().refine((value) => {
  return value <= Math.floor(Date.now() / 1000) + FUTURE_TOLERANCE_SECONDS;
}, { message: 'Time cannot be in the future' });

export const checkInInputSchema = z.object({
  phone: phoneFieldSchema,
  checkedInAt: visitTimeSchema,
  createIfMissing: z.boolean(),
});

export const checkOutInputSchema = z.object({
  id: z.string().refine((value) => ObjectId.isValid(value), { message: 'Visit not found' }),
  checkedOutAt: visitTimeSchema,
});

export const visitIdSchema = z.string().refine((value) => ObjectId.isValid(value), {
  message: 'Visit not found',
});
