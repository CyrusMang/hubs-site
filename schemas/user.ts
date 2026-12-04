import { z } from 'zod';
import { isValidPhoneNumber } from 'libphonenumber-js';

export const newUserSchema = z.object({
  phone: z.string().nonempty({ message: "Phone number is required" }).refine(v => {
    return isValidPhoneNumber(v);
  }, { message: "Invalid phone number" }),
});