import { parsePhoneNumberFromString } from 'libphonenumber-js';
import { z } from 'zod';

export const DEFAULT_PHONE_COUNTRY = 'HK';

export const toE164 = (phone: string): string | null => {
  const parsed = parsePhoneNumberFromString(phone.trim(), DEFAULT_PHONE_COUNTRY);
  if (!parsed?.isValid()) {
    return null;
  }
  return parsed.format('E.164');
};

export const phoneOfIdentifiers = (identifiers: { type: string; key: string }[] | undefined): string => {
  return identifiers?.find((identifier) => identifier.type === 'phone')?.key ?? '';
};

export const phoneLast4 = (phone: string): string => {
  const digitsOnly = phone.replace(/\D/g, '');
  return digitsOnly.slice(-4);
};

export const phoneFieldSchema = z.string().refine((value) => value.trim().length > 0, {
  message: 'Phone number is required',
}).transform((value, ctx) => {
  const e164 = toE164(value);
  if (!e164) {
    ctx.addIssue({ code: 'custom', message: 'Invalid phone number' });
    return z.NEVER;
  }
  return e164;
});
