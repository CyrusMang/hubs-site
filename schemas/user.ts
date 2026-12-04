import { z } from 'zod';
import { phoneFieldSchema } from '@/utils/phone';

export const newUserSchema = z.object({
  phone: phoneFieldSchema,
});