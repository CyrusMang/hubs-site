'use server';

import moment from 'moment';
import { ObjectId } from 'mongodb';
import { unstable_rethrow } from 'next/navigation';
import { requireAdmin } from '@/auth/require-admin';
import { issuesFrom, unknownError } from '@/lib/action-errors';
import User from '@/models/user';
import { ensureCustomerSchema, monthPassUpdateSchema } from '@/schemas/customer';
import type { ActionError } from '@/types/check-in';

export type CustomerWriteResult =
  | { success: true; userId: string }
  | { success: false; errors: ActionError[] };

export const ensureCustomer = async (phone: string): Promise<CustomerWriteResult> => {
  await requireAdmin();
  const parsed = ensureCustomerSchema.safeParse({ phone });
  if (!parsed.success) {
    return { success: false, errors: issuesFrom(parsed.error) };
  }
  try {
    const existing = await User.getByIdentifier('phone', parsed.data.phone);
    if (existing) {
      return { success: true, userId: existing.data._id.toString() };
    }
    const created = await User.createWithPhone({ phone: parsed.data.phone });
    return { success: true, userId: created.data._id.toString() };
  } catch (error) {
    unstable_rethrow(error);
    console.error(error);
    return { success: false, errors: unknownError() };
  }
};

export const updateMonthPass = async (input: {
  userId: string;
  enabled: boolean;
  type: 'hotdesk_3' | 'hotdesk_5';
  endDate: string;
}): Promise<CustomerWriteResult> => {
  const admin = await requireAdmin();
  const parsed = monthPassUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, errors: issuesFrom(parsed.error) };
  }
  try {
    const updated = await User.updateMonthPass(new ObjectId(parsed.data.userId), {
      enabled: parsed.data.enabled,
      type: parsed.data.type,
      endDate: parsed.data.endDate,
      updatedAt: moment().unix(),
      updatedByUserId: admin.data._id,
    });
    if (!updated) {
      return { success: false, errors: [{ path: 'userId', message: 'Customer not found' }] };
    }
    return { success: true, userId: updated.data._id.toString() };
  } catch (error) {
    unstable_rethrow(error);
    console.error(error);
    return { success: false, errors: unknownError() };
  }
};
