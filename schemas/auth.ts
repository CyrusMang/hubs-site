import { z } from 'zod';
import { phoneFieldSchema } from '@/utils/phone';

export const phonePasswordLoginSchema = z.object({
  phone: phoneFieldSchema,
  password: z.string().min(6),
});