import 'server-only';

import CheckIn from '@/models/check-in';
import Pricing from '@/models/pricing';
import User from '@/models/user';
import { snapshotFromRules } from '@/types/pricing';
import { evaluateCharge, type ChargeQuote } from '@/utils/charge';
import { hkDateString, hkWeekRange } from '@/utils/hk-time';
import { evaluateMonthPass, type MonthPassOutcome, type MonthPassState } from '@/utils/month-pass';

export const monthPassStateOf = (user: User | null): MonthPassState => {
  const monthPass = user?.data.monthPass;
  if (!monthPass) {
    return null;
  }
  return {
    enabled: monthPass.enabled,
    type: monthPass.type,
    endDate: monthPass.endDate,
  };
};

export const weekDatesFor = async (userId: User['data']['_id'], checkInAt: number): Promise<string[]> => {
  const range = hkWeekRange(checkInAt);
  const rows = await CheckIn.listCheckInsInRange([userId], range.start, range.end);
  return rows.map((row) => hkDateString(row.checkedInAt));
};

export const hintFor = (monthPass: MonthPassState, checkInAt: number, visitDates: string[]): MonthPassOutcome => {
  return evaluateMonthPass({ monthPass, checkInAt, visitDatesThisWeek: visitDates });
};

export const loadChargeQuote = async (
  visit: CheckIn,
  checkedOutAt: number,
  manualSkip: { enabled: boolean; remark: string } | null,
): Promise<{ quote: ChargeQuote; user: User | null }> => {
  const user = await User.getByObjectId(visit.data.userId);
  const pricing = await Pricing.getCurrent();
  const visitDates = await weekDatesFor(visit.data.userId, visit.data.checkedInAt);
  const quote = evaluateCharge({
    checkedInAt: visit.data.checkedInAt,
    checkedOutAt,
    pricing: snapshotFromRules(pricing),
    monthPass: monthPassStateOf(user),
    visitDatesThisWeek: visitDates,
    manualSkip,
  });
  return { quote, user };
};
