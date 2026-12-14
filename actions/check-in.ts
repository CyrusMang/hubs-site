'use server';

import moment from 'moment';
import { ObjectId } from 'mongodb';
import { unstable_rethrow } from 'next/navigation';
import { requireAdmin } from '@/auth/require-admin';
import { issuesFrom, unknownError } from '@/lib/action-errors';
import { hintFor, monthPassStateOf, weekDatesFor } from '@/lib/prepare-charge';
import { viewFor } from '@/lib/visit-response';
import { monthPassViewOf, toCheckInView } from '@/lib/visit-view';
import CheckIn from '@/models/check-in';
import User from '@/models/user';
import { checkInInputSchema, hintInputSchema, toE164, visitIdSchema } from '@/schemas/check-in';
import type { CheckInView, HintResult, LookupResult, VisitResult } from '@/types/check-in';
import { UNDO_WINDOW_SECONDS } from '@/types/check-in';
import { hkDateString, hkWeekRange } from '@/utils/hk-time';
import { phoneOfIdentifiers } from '@/utils/phone';

const emptyCustomer = (phone: string): LookupResult => {
  return {
    success: true,
    customer: {
      phone,
      exists: false,
      userId: null,
      visitCount: 0,
      lastVisitAt: null,
      hasOpenVisit: false,
      monthPass: null,
      weekVisitDates: [],
      chargeHint: null,
      chargeHintTone: null,
    },
  };
};

export const listVisits = async (): Promise<CheckInView[]> => {
  await requireAdmin();
  const visits = await CheckIn.listForBoard();
  const userIds = [...new Map(visits.map((visit) => [visit.data.userId.toString(), visit.data.userId])).values()];
  const users = await User.findByObjectIds(userIds);
  const usersById = new Map(users.map((user) => [user.data._id.toString(), user]));
  const open = visits.filter((visit) => visit.data.checkedOutAt == null && visit.data.voidedAt == null);
  const datesByUser = new Map<string, string[]>();
  if (open.length > 0) {
    const ranges = open.map((visit) => hkWeekRange(visit.data.checkedInAt));
    const start = Math.min(...ranges.map((range) => range.start));
    const end = Math.max(...ranges.map((range) => range.end));
    const openUserIds = [...new Map(open.map((visit) => [visit.data.userId.toString(), visit.data.userId])).values()];
    const rows = await CheckIn.listCheckInsInRange(openUserIds, start, end);
    for (const row of rows) {
      const key = row.userId.toString();
      const dates = datesByUser.get(key) ?? [];
      dates.push(hkDateString(row.checkedInAt));
      datesByUser.set(key, dates);
    }
  }
  return visits.map((visit) => {
    const user = usersById.get(visit.data.userId.toString()) ?? null;
    const monthPass = monthPassStateOf(user);
    let chargeHint: string | null = null;
    let chargeHintTone: 'ok' | 'warn' | null = null;
    if (visit.data.checkedOutAt == null && visit.data.voidedAt == null) {
      const outcome = hintFor(monthPass, visit.data.checkedInAt, datesByUser.get(visit.data.userId.toString()) ?? []);
      chargeHint = outcome.reason;
      chargeHintTone = outcome.reason ? (outcome.skip ? 'ok' : 'warn') : null;
    }
    return toCheckInView(visit.data, phoneOfIdentifiers(user?.data.identifiers), {
      monthPass: monthPassViewOf(monthPass),
      chargeHint,
      chargeHintTone,
    });
  });
};

export const lookupCustomer = async (phone: string): Promise<LookupResult> => {
  await requireAdmin();
  const normalized = toE164(phone);
  if (!phone.trim()) {
    return { success: false, errors: [{ path: 'phone', message: 'Phone number is required' }] };
  }
  if (!normalized) {
    return { success: false, errors: [{ path: 'phone', message: 'Invalid phone number' }] };
  }
  try {
    const user = await User.getByIdentifier('phone', normalized);
    if (!user) {
      return emptyCustomer(normalized);
    }
    const now = moment().unix();
    const [visitCount, lastVisitAt, openVisit, dates] = await Promise.all([
      CheckIn.countByUserId(user.data._id),
      CheckIn.latestByUserId(user.data._id),
      CheckIn.findOpenByUserId(user.data._id),
      weekDatesFor(user.data._id, now),
    ]);
    const outcome = hintFor(monthPassStateOf(user), now, dates);
    return {
      success: true,
      customer: {
        phone: normalized,
        exists: true,
        userId: user.data._id.toString(),
        visitCount,
        lastVisitAt,
        hasOpenVisit: openVisit !== null,
        monthPass: monthPassViewOf(monthPassStateOf(user)),
        weekVisitDates: [...new Set(dates)].sort(),
        chargeHint: outcome.reason,
        chargeHintTone: outcome.reason ? (outcome.skip ? 'ok' : 'warn') : null,
      },
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error(error);
    return { success: false, errors: unknownError() };
  }
};

export const previewCheckInHint = async (input: { userId: string; checkedInAt: number }): Promise<HintResult> => {
  await requireAdmin();
  const parsed = hintInputSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, errors: issuesFrom(parsed.error) };
  }
  try {
    const user = await User.getByObjectId(new ObjectId(parsed.data.userId));
    if (!user) {
      return { success: false, errors: [{ path: 'userId', message: 'Customer not found' }] };
    }
    const dates = await weekDatesFor(user.data._id, parsed.data.checkedInAt);
    const outcome = hintFor(monthPassStateOf(user), parsed.data.checkedInAt, dates);
    return {
      success: true,
      chargeHint: outcome.reason,
      chargeHintTone: outcome.reason ? (outcome.skip ? 'ok' : 'warn') : null,
      weekVisitDates: [...new Set(dates)].sort(),
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error(error);
    return { success: false, errors: unknownError() };
  }
};

export const checkIn = async (input: {
  phone: string;
  checkedInAt: number;
  createIfMissing: boolean;
  manualSkip?: boolean;
  skipRemark?: string;
}): Promise<VisitResult> => {
  await requireAdmin();
  const parsed = checkInInputSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, errors: issuesFrom(parsed.error) };
  }
  const phone = toE164(parsed.data.phone);
  if (!phone) {
    return { success: false, errors: [{ path: 'phone', message: 'Invalid phone number' }] };
  }
  try {
    let user = await User.getByIdentifier('phone', phone);
    if (!user) {
      if (!parsed.data.createIfMissing) {
        return {
          success: false,
          errors: [{ path: 'createIfMissing', message: 'Check the box to create a customer with this number' }],
        };
      }
      user = await User.createWithPhone({ phone });
    }
    const openVisit = await CheckIn.findOpenByUserId(user.data._id);
    if (openVisit) {
      return {
        success: false,
        errors: [{ path: '.', message: 'This customer is already checked in' }],
      };
    }
    const manualSkip = parsed.data.manualSkip ? { remark: parsed.data.skipRemark } : null;
    const visit = await CheckIn.create(user.data._id, parsed.data.checkedInAt, manualSkip);
    return { success: true, visit: await viewFor(visit) };
  } catch (error) {
    unstable_rethrow(error);
    console.error(error);
    return { success: false, errors: unknownError() };
  }
};

export const undoCheckOut = async (id: string): Promise<VisitResult> => {
  await requireAdmin();
  const parsed = visitIdSchema.safeParse(id);
  if (!parsed.success) {
    return { success: false, errors: issuesFrom(parsed.error) };
  }
  try {
    const visit = await CheckIn.getById(new ObjectId(parsed.data));
    if (!visit || visit.data.checkedOutAt == null) {
      return { success: false, errors: [{ path: 'id', message: 'Visit not found' }] };
    }
    if (visit.data.voidedAt != null) {
      return { success: false, errors: [{ path: '.', message: 'This visit is voided' }] };
    }
    const status = visit.data.payment?.status;
    if (status === 'paid' || status === 'refunded' || status === 'void') {
      return {
        success: false,
        errors: [{ path: '.', message: 'This payment is already recorded. Void the visit or mark it refunded instead.' }],
      };
    }
    const oldestAllowed = moment().unix() - UNDO_WINDOW_SECONDS;
    if (visit.data.checkedOutAt < oldestAllowed) {
      return {
        success: false,
        errors: [{ path: '.', message: 'Undo is only available for 5 hours after checkout' }],
      };
    }
    const updated = await CheckIn.undoCheckout(visit.data._id, oldestAllowed);
    if (!updated) {
      return {
        success: false,
        errors: [{ path: '.', message: 'Undo is only available for 5 hours after checkout' }],
      };
    }
    return { success: true, visit: await viewFor(updated) };
  } catch (error) {
    unstable_rethrow(error);
    console.error(error);
    return { success: false, errors: unknownError() };
  }
};
