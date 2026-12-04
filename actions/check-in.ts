'use server';

import moment from 'moment';
import { ObjectId } from 'mongodb';
import { requireAdmin } from '@/auth/require-admin';
import CheckIn from '@/models/check-in';
import User from '@/models/user';
import { checkInInputSchema, checkOutInputSchema, toE164, visitIdSchema } from '@/schemas/check-in';
import type { ActionError, CheckInView, LookupResult, RemoveResult, VisitResult } from '@/types/check-in';
import { UNDO_WINDOW_SECONDS } from '@/types/check-in';
import { unstable_rethrow } from 'next/navigation';

const unknownError = (): ActionError[] => [{ path: '.', message: 'Unknown error' }];

const issues = (error: { issues: { path: PropertyKey[]; message: string }[] }): ActionError[] => {
  return error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }));
};

const phoneOf = (user: User): string => {
  return user.data.identifiers?.find((identifier) => identifier.type === 'phone')?.key ?? '';
};

const viewOf = (visit: CheckIn, phone: string): CheckInView => {
  return {
    id: visit.data._id.toString(),
    userId: visit.data.userId.toString(),
    phone,
    checkedInAt: visit.data.checkedInAt,
    checkedOutAt: visit.data.checkedOutAt,
  };
};

export const listVisits = async (): Promise<CheckInView[]> => {
  await requireAdmin();
  const visits = await CheckIn.list();
  const userIds = [...new Map(visits.map((visit) => [visit.data.userId.toString(), visit.data.userId])).values()];
  const users = await User.findByObjectIds(userIds);
  const phones = new Map(users.map((user) => [user.data._id.toString(), phoneOf(user)]));
  return visits.map((visit) => viewOf(visit, phones.get(visit.data.userId.toString()) ?? ''));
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
      return {
        success: true,
        customer: {
          phone: normalized,
          exists: false,
          visitCount: 0,
          lastVisitAt: null,
          hasOpenVisit: false,
        },
      };
    }
    const [visitCount, lastVisitAt, openVisit] = await Promise.all([
      CheckIn.countByUserId(user.data._id),
      CheckIn.latestByUserId(user.data._id),
      CheckIn.findOpenByUserId(user.data._id),
    ]);
    return {
      success: true,
      customer: {
        phone: normalized,
        exists: true,
        visitCount,
        lastVisitAt,
        hasOpenVisit: openVisit !== null,
      },
    };
  } catch (e) {
    unstable_rethrow(e);
    console.error(e);
    return { success: false, errors: unknownError() };
  }
};

export const checkIn = async (input: {
  phone: string;
  checkedInAt: number;
  createIfMissing: boolean;
}): Promise<VisitResult> => {
  await requireAdmin();
  const parsed = checkInInputSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, errors: issues(parsed.error) };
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
    const visit = await CheckIn.create(user.data._id, parsed.data.checkedInAt);
    return { success: true, visit: viewOf(visit, phone) };
  } catch (e) {
    unstable_rethrow(e);
    console.error(e);
    return { success: false, errors: unknownError() };
  }
};

export const checkOut = async (input: { id: string; checkedOutAt: number }): Promise<VisitResult> => {
  await requireAdmin();
  const parsed = checkOutInputSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, errors: issues(parsed.error) };
  }
  try {
    const visit = await CheckIn.getById(new ObjectId(parsed.data.id));
    if (!visit || visit.data.checkedOutAt !== null) {
      return { success: false, errors: [{ path: 'id', message: 'Visit not found' }] };
    }
    if (parsed.data.checkedOutAt < visit.data.checkedInAt) {
      return {
        success: false,
        errors: [{ path: 'checkedOutAt', message: 'Checkout time must be at or after check-in' }],
      };
    }
    const updated = await CheckIn.checkout(visit.data._id, parsed.data.checkedOutAt);
    if (!updated) {
      return { success: false, errors: [{ path: 'id', message: 'Visit not found' }] };
    }
    const user = await User.getByObjectId(updated.data.userId);
    return { success: true, visit: viewOf(updated, user ? phoneOf(user) : '') };
  } catch (e) {
    unstable_rethrow(e);
    console.error(e);
    return { success: false, errors: unknownError() };
  }
};

export const removeCheckIn = async (id: string): Promise<RemoveResult> => {
  await requireAdmin();
  const parsed = visitIdSchema.safeParse(id);
  if (!parsed.success) {
    return { success: false, errors: issues(parsed.error) };
  }
  try {
    const removed = await CheckIn.deleteOpen(new ObjectId(parsed.data));
    if (!removed) {
      return { success: false, errors: [{ path: 'id', message: 'Visit not found' }] };
    }
    return { success: true, id: parsed.data };
  } catch (e) {
    unstable_rethrow(e);
    console.error(e);
    return { success: false, errors: unknownError() };
  }
};

export const undoCheckOut = async (id: string): Promise<VisitResult> => {
  await requireAdmin();
  const parsed = visitIdSchema.safeParse(id);
  if (!parsed.success) {
    return { success: false, errors: issues(parsed.error) };
  }
  try {
    const visit = await CheckIn.getById(new ObjectId(parsed.data));
    if (!visit || visit.data.checkedOutAt === null) {
      return { success: false, errors: [{ path: 'id', message: 'Visit not found' }] };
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
    const user = await User.getByObjectId(updated.data.userId);
    return { success: true, visit: viewOf(updated, user ? phoneOf(user) : '') };
  } catch (e) {
    unstable_rethrow(e);
    console.error(e);
    return { success: false, errors: unknownError() };
  }
};
