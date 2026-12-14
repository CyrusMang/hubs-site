'use server';

import { requireAdmin } from '@/auth/require-admin';
import CheckIn from '@/models/check-in';
import User from '@/models/user';
import { PAYMENT_METHODS, type PaymentMethod } from '@/types/billing';
import type { DailyTakings } from '@/types/takings';
import { hkDayRange, isIsoDate, todayHk } from '@/utils/hk-time';
import { phoneOfIdentifiers } from '@/utils/phone';

export const getDailyTakings = async (hkDate: string): Promise<DailyTakings> => {
  await requireAdmin();
  const date = isIsoDate(hkDate) ? hkDate : todayHk();
  const range = hkDayRange(date);
  const [payments, refunds] = await Promise.all([
    CheckIn.listPaymentsBetween(range.start, range.end),
    CheckIn.listRefundsBetween(range.start, range.end),
  ]);
  const userIds = [...new Map(
    [...payments, ...refunds].map((visit) => [visit.data.userId.toString(), visit.data.userId]),
  ).values()];
  const users = await User.findByObjectIds(userIds);
  const phones = new Map(users.map((user) => [user.data._id.toString(), phoneOfIdentifiers(user.data.identifiers)]));
  const phoneOf = (userId: { toString(): string }) => phones.get(userId.toString()) ?? '';

  const totals = new Map<PaymentMethod, { count: number; amountPaidCents: number }>(
    PAYMENT_METHODS.map((method) => [method, { count: 0, amountPaidCents: 0 }]),
  );
  const rows = payments.flatMap((visit) => {
    const method = visit.data.payment?.method;
    const paidAt = visit.data.payment?.paidAt;
    const amountPaidCents = visit.data.billing?.amountPaidCents ?? 0;
    if (!method || paidAt == null) {
      return [];
    }
    const total = totals.get(method);
    if (total) {
      total.count += 1;
      total.amountPaidCents += amountPaidCents;
    }
    return [{
      id: visit.data._id.toString(),
      phone: phoneOf(visit.data.userId),
      method,
      amountPaidCents,
      paidAt,
      receiptNumber: visit.data.receipt?.number ?? null,
      receiptToken: visit.data.receipt?.publicToken ?? null,
    }];
  });

  const refundRows = refunds.flatMap((visit) => {
    const method = visit.data.payment?.method;
    const refundedAt = visit.data.payment?.refundedAt;
    if (!method || refundedAt == null) {
      return [];
    }
    return [{
      id: visit.data._id.toString(),
      phone: phoneOf(visit.data.userId),
      amountPaidCents: visit.data.billing?.amountPaidCents ?? 0,
      method,
      refundedAt,
      reason: visit.data.payment?.refundReason ?? '',
      receiptToken: visit.data.receipt?.publicToken ?? null,
    }];
  });

  const methods = PAYMENT_METHODS.map((method) => ({
    method,
    count: totals.get(method)?.count ?? 0,
    amountPaidCents: totals.get(method)?.amountPaidCents ?? 0,
  }));

  return {
    hkDate: date,
    methods,
    totalCount: rows.length,
    totalAmountPaidCents: methods.reduce((sum, method) => sum + method.amountPaidCents, 0),
    rows,
    refunds: refundRows,
    refundedAmountCents: refundRows.reduce((sum, row) => sum + row.amountPaidCents, 0),
  };
};
