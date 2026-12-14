import { z } from 'zod';
import { visitIdSchema } from '@/schemas/check-in';
import { isIsoDate } from '@/utils/hk-time';
import { phoneFieldSchema } from '@/utils/phone';

export const monthPassUpdateSchema = z.object({
  userId: visitIdSchema,
  enabled: z.boolean(),
  type: z.enum(['hotdesk_3', 'hotdesk_5']),
  endDate: z.string().refine(isIsoDate, { message: 'Enter a valid end date' }),
});

export const ensureCustomerSchema = z.object({
  phone: phoneFieldSchema,
});
