import 'server-only';

import type CheckIn from '@/models/check-in';
import User from '@/models/user';
import type { CheckInView } from '@/types/check-in';
import { phoneOfIdentifiers } from '@/utils/phone';
import { toCheckInView, monthPassViewOf } from '@/lib/visit-view';
import { hintFor, monthPassStateOf, weekDatesFor } from '@/lib/prepare-charge';

const toneOf = (reason: string | null, skip: boolean): 'ok' | 'warn' | null => {
  if (!reason) {
    return null;
  }
  return skip ? 'ok' : 'warn';
};

export const viewFor = async (visit: CheckIn): Promise<CheckInView> => {
  const user = await User.getByObjectId(visit.data.userId);
  const monthPass = monthPassStateOf(user);
  let chargeHint: string | null = null;
  let chargeHintTone: 'ok' | 'warn' | null = null;
  if (visit.data.checkedOutAt == null && visit.data.voidedAt == null) {
    const dates = await weekDatesFor(visit.data.userId, visit.data.checkedInAt);
    const outcome = hintFor(monthPass, visit.data.checkedInAt, dates);
    chargeHint = outcome.reason;
    chargeHintTone = toneOf(outcome.reason, outcome.skip);
  }
  return toCheckInView(visit.data, phoneOfIdentifiers(user?.data.identifiers), {
    monthPass: monthPassViewOf(monthPass),
    chargeHint,
    chargeHintTone,
  });
};
