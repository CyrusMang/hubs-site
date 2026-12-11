import { FPS_PHONE_PROXY } from '@/types/pricing';

const CRC_POLYNOMIAL = 0x1021;

export const crc16CcittFalse = (value: string): string => {
  let crc = 0xffff;
  for (let index = 0; index < value.length; index += 1) {
    crc ^= value.charCodeAt(index) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if (crc & 0x8000) {
        crc = ((crc << 1) ^ CRC_POLYNOMIAL) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
};

const tlv = (tag: string, value: string): string => {
  return `${tag}${value.length.toString().padStart(2, '0')}${value}`;
};

export const fpsAmountString = (amountCents: number): string => {
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    throw new Error('FPS amount must be a positive number of cents');
  }
  if (amountCents % 100 === 0) {
    return String(amountCents / 100);
  }
  return (amountCents / 100).toFixed(2);
};

export const fpsPayload = (amountCents: number, phoneProxy = FPS_PHONE_PROXY): string => {
  const merchantAccount = tlv('00', 'hk.com.hkicl') + tlv('03', phoneProxy);
  const body = [
    tlv('00', '01'),
    tlv('01', '12'),
    tlv('26', merchantAccount),
    tlv('52', '0000'),
    tlv('53', '344'),
    tlv('54', fpsAmountString(amountCents)),
    tlv('58', 'HK'),
    tlv('59', 'NA'),
    tlv('60', 'HK'),
  ].join('');
  const withCrcTag = `${body}6304`;
  return withCrcTag + crc16CcittFalse(withCrcTag);
};
