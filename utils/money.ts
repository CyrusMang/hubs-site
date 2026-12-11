export const formatHkd = (cents: number): string => {
  const negative = cents < 0;
  const abs = Math.abs(Math.trunc(cents));
  const dollars = Math.floor(abs / 100);
  const remainder = abs % 100;
  const grouped = dollars.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const body = remainder === 0 ? grouped : `${grouped}.${String(remainder).padStart(2, '0')}`;
  return `${negative ? '-' : ''}HK$${body}`;
};

export const formatHkdPublic = (cents: number): string => {
  return formatHkd(cents).replace('HK$', '');
};

export const centsToDollarInput = (cents: number): string => {
  const abs = Math.max(0, Math.trunc(cents));
  const dollars = Math.floor(abs / 100);
  const remainder = abs % 100;
  if (remainder === 0) {
    return String(dollars);
  }
  return `${dollars}.${String(remainder).padStart(2, '0')}`;
};

export const parseDollarToCents = (value: string): number | null => {
  const trimmed = value.trim();
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(trimmed)) {
    return null;
  }
  const [whole, fraction = ''] = trimmed.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
};
