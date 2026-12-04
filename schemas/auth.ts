import { z } from 'zod';
import { isValidPhoneNumber } from 'libphonenumber-js';

export const phonePasswordLoginSchema = z.object({
  phone: z.string().nonempty({ message: "Phone number is required" }).refine(v => {
    return isValidPhoneNumber(v);
  }, { message: "Invalid phone number" }),
  password: z.string().min(6),
});