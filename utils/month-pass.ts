import { hkDateString, hkWeekRange, isWeekendHk } from './hk-time';

export type MonthPassType = 'hotdesk_3' | 'hotdesk_5';

export type MonthPassState = {
  enabled: boolean;
  type: MonthPassType;
  endDate: string;
} | null;

export type MonthPassOutcome = {
  applies: boolean;
  skip: boolean;
  reason: string | null;
  weekVisitDays: number;
  checkInDate: string;
  weekend: boolean;
  expired: boolean;
};

export const monthPassTypeLabel = (type: MonthPassType): string => {
  return type === 'hotdesk_3' ? 'Hot Desk 3 days/week' : 'Hot Desk 5 days/week';
};

const distinctDatesInWeek = (checkInAt: number, visitDates: string[]): { dates: string[]; checkInDate: string } => {
  const checkInDate = hkDateString(checkInAt);
  const week = hkWeekRange(checkInAt);
  const dates = new Set<string>();
  for (const date of visitDates) {
    if (date >= week.monday && date <= week.sunday) {
      dates.add(date);
    }
  }
  dates.add(checkInDate);
  return { dates: [...dates].sort(), checkInDate };
};

export const evaluateMonthPass = (input: {
  monthPass: MonthPassState;
  checkInAt: number;
  visitDatesThisWeek: string[];
}): MonthPassOutcome => {
  const { dates, checkInDate } = distinctDatesInWeek(input.checkInAt, input.visitDatesThisWeek);
  const weekend = isWeekendHk(input.checkInAt);
  const base = {
    weekVisitDays: dates.length,
    checkInDate,
    weekend,
    expired: false,
  };
  const pass = input.monthPass;
  if (!pass || !pass.enabled) {
    return { ...base, applies: false, skip: false, reason: null };
  }
  if (checkInDate > pass.endDate) {
    return {
      ...base,
      applies: false,
      skip: false,
      expired: true,
      reason: `Month pass ended on ${pass.endDate}. This visit is charged at the usual rate.`,
    };
  }
  if (weekend) {
    return {
      ...base,
      applies: true,
      skip: false,
      reason: 'Hot Desk month passes do not include Saturday or Sunday.',
    };
  }
  if (pass.type === 'hotdesk_5') {
    return {
      ...base,
      applies: true,
      skip: true,
      reason: 'Hot Desk 5 days/week covers this weekday.',
    };
  }
  if (dates.length > 3) {
    return {
      ...base,
      applies: true,
      skip: false,
      reason: `This is day ${dates.length} this week (Monday to Sunday). Hot Desk 3 days/week covers 3 days, so this visit is charged.`,
    };
  }
  const dayLabel = dates.length === 1 ? 'day' : 'days';
  return {
    ...base,
    applies: true,
    skip: true,
    reason: `Hot Desk 3 days/week covers this visit (${dates.length} ${dayLabel} this week).`,
  };
};
