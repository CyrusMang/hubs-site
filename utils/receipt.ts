export const formatReceiptNumber = (year: number, seq: number): string => {
  return `HUBS-${year}-${String(seq).padStart(6, '0')}`;
};

export const isReceiptToken = (value: string): boolean => {
  return /^[A-Za-z0-9_-]{16,128}$/.test(value);
};
