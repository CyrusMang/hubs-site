export const HK_TIME_ZONE = 'Asia/Hong_Kong';
const HK_OFFSET = '+08:00';

const dateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: HK_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const weekdayFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: HK_TIME_ZONE,
  weekday: 'short',
});

const dateTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: HK_TIME_ZONE,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const shortDateFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: HK_TIME_ZONE,
  day: 'numeric',
  month: 'short',
});

const WEEKDAY_INDEX: Record<string, number> = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
  Sat: 5,
  Sun: 6,
};

export const hkDateString = (unixSeconds: number): string => {
  const parts = dateFormatter.formatToParts(new Date(unixSeconds * 1000));
  const year = parts.find((part) => part.type === 'year')?.value ?? '0000';
  const month = parts.find((part) => part.type === 'month')?.value ?? '01';
  const day = parts.find((part) => part.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
};

export const hkYear = (unixSeconds: number): number => {
  return Number(hkDateString(unixSeconds).slice(0, 4));
};

export const isIsoDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const start = Date.parse(`${value}T00:00:00${HK_OFFSET}`);
  if (!Number.isFinite(start)) {
    return false;
  }
  return hkDateString(Math.floor(start / 1000)) === value;
};

export const hkDateStartUnix = (isoDate: string): number => {
  if (!isIsoDate(isoDate)) {
    throw new Error('Invalid Hong Kong date');
  }
  return Math.floor(Date.parse(`${isoDate}T00:00:00${HK_OFFSET}`) / 1000);
};

export const todayHk = (nowUnix = Math.floor(Date.now() / 1000)): string => {
  return hkDateString(nowUnix);
};

export const addIsoDays = (isoDate: string, days: number): string => {
  return hkDateString(hkDateStartUnix(isoDate) + days * 86400);
};

export const hkWeekdayIndex = (unixSeconds: number): number => {
  const label = weekdayFormatter.format(new Date(unixSeconds * 1000));
  const index = WEEKDAY_INDEX[label];
  if (index == null) {
    throw new Error(`Unknown weekday ${label}`);
  }
  return index;
};

export const isWeekendHk = (unixSeconds: number): boolean => {
  const index = hkWeekdayIndex(unixSeconds);
  return index >= 5;
};

export const hkWeekRange = (unixSeconds: number): { start: number; end: number; monday: string; sunday: string } => {
  const date = hkDateString(unixSeconds);
  const monday = addIsoDays(date, -hkWeekdayIndex(unixSeconds));
  const start = hkDateStartUnix(monday);
  return {
    start,
    end: start + 7 * 86400,
    monday,
    sunday: addIsoDays(monday, 6),
  };
};

export const hkDayRange = (isoDate: string): { start: number; end: number } => {
  const start = hkDateStartUnix(isoDate);
  return { start, end: start + 86400 };
};

export const formatHkDateTime = (unixSeconds: number): string => {
  return `${dateTimeFormatter.format(new Date(unixSeconds * 1000))} HKT`;
};

export const formatHkDate = (isoDate: string): string => {
  return shortDateFormatter.format(new Date(hkDateStartUnix(isoDate) * 1000));
};
