'use server';

import { randomBytes } from 'node:crypto';
import moment from 'moment';
import { ObjectId } from 'mongodb';
import { unstable_rethrow } from 'next/navigation';
import { requireAdmin } from '@/auth/require-admin';
import { issuesFrom, unknownError } from '@/lib/action-errors';
import { loadChargeQuote } from '@/lib/prepare-charge';
import { viewFor } from '@/lib/visit-response';
import CheckIn from '@/models/check-in';
import {
  amountUpdateSchema,
  checkOutInputSchema,
  paymentInputSchema,
  previewCheckoutSchema,
  reasonSchema,
} from '@/schemas/check-in';
import type { BillingRecord, PaymentRecord, ReceiptRecord } from '@/types/billing';
import type { ChargePreview, PreviewResult, VisitResult } from '@/types/check-in';
import type { ChargeQuote } from '@/utils/charge';
import { formatStayMinutes } from '@/utils/billing';
import { hkYear } from '@/utils/hk-time';

const previewFromQuote = (quote: ChargeQuote): ChargePreview => {
  return {
    durationSeconds: quote.durationSeconds,
    durationMinutes: quote.durationMinutes,
    stayLabel: formatStayMinutes(quote.durationMinutes),
    billableHours: quote.hourly.billableHours,
    suggestedAmountCents: quote.suggestedAmountCents,
    amountDueCents: quote.amountDueCents,
    chargeSkipped: quote.chargeSkipped,
    passApplied: quote.passApplied,
    reason: quote.reason,
    summary: quote.summary,
    hourPassPriceCents: quote.pricingSnapshot.hourPassPriceCents,
    dayPassPriceCents: quote.pricingSnapshot.dayPassPriceCents,
    graceMinutes: quote.pricingSnapshot.graceMinutes,
    minimumBillableHours: quote.pricingSnapshot.minimumBillableHours,
  };
};

const newReceipt = async (issuedAt: number): Promise<ReceiptRecord> => {
  const number = await CheckIn.nextReceiptNumber(hkYear(issuedAt));
  return {
    number,
    publicToken: randomBytes(16).toString('base64url'),
    issuedAt,
  };
};

const billingRecord = (quote: ChargeQuote, amountDueCents: number, overrideReason: string | null): BillingRecord => {
  return {
    durationSeconds: quote.durationSeconds,
    durationMinutes: quote.durationMinutes,
    billableHours: quote.hourly.billableHours,
    suggestedAmountCents: quote.suggestedAmountCents,
    amountDueCents,
    amountPaidCents: 0,
    currency: 'HKD',
    chargeSkipped: quote.chargeSkipped,
    ...(quote.chargeSkipped && quote.reason ? { skipReason: quote.reason } : {}),
    ...(overrideReason ? { amountOverrideReason: overrideReason } : {}),
    pricingSnapshot: quote.pricingSnapshot,
    passApplied: quote.passApplied,
  };
};

export const previewCheckoutCharge = async (input: {
  id: string;
  checkedOutAt: number;
  manualSkip?: boolean;
  skipRemark?: string;
}): Promise<PreviewResult> => {
  await requireAdmin();
  const parsed = previewCheckoutSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, errors: issuesFrom(parsed.error) };
  }
  try {
    const visit = await CheckIn.getById(new ObjectId(parsed.data.id));
    if (!visit || visit.data.checkedOutAt !== null || visit.data.voidedAt != null) {
      return { success: false, errors: [{ path: 'id', message: 'Visit not found' }] };
    }
    if (parsed.data.checkedOutAt < visit.data.checkedInAt) {
      return { success: false, errors: [{ path: 'checkedOutAt', message: 'Checkout time must be at or after check-in' }] };
    }
    const manualSkip = parsed.data.manualSkip ? { enabled: true, remark: parsed.data.skipRemark } : null;
    const { quote } = await loadChargeQuote(visit, parsed.data.checkedOutAt, manualSkip);
    return { success: true, preview: previewFromQuote(quote) };
  } catch (error) {
    unstable_rethrow(error);
    console.error(error);
    return { success: false, errors: unknownError() };
  }
};

export const checkOut = async (input: {
  id: string;
  checkedOutAt: number;
  amountDueCents: number;
  amountOverrideReason?: string;
  manualSkip: boolean;
  skipRemark?: string;
}): Promise<VisitResult> => {
  const admin = await requireAdmin();
  const parsed = checkOutInputSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, errors: issuesFrom(parsed.error) };
  }
  try {
    const visit = await CheckIn.getById(new ObjectId(parsed.data.id));
    if (!visit || visit.data.checkedOutAt !== null || visit.data.voidedAt != null) {
      return { success: false, errors: [{ path: 'id', message: 'Visit not found' }] };
    }
    if (parsed.data.checkedOutAt < visit.data.checkedInAt) {
      return { success: false, errors: [{ path: 'checkedOutAt', message: 'Checkout time must be at or after check-in' }] };
    }
    const manualSkip = parsed.data.manualSkip ? { enabled: true, remark: parsed.data.skipRemark } : null;
    const { quote } = await loadChargeQuote(visit, parsed.data.checkedOutAt, manualSkip);
    let amountDueCents = quote.amountDueCents;
    let overrideReason: string | null = null;
    if (!quote.chargeSkipped) {
      if (parsed.data.amountDueCents <= 0) {
        return { success: false, errors: [{ path: 'amountDueCents', message: 'Enter an amount, or skip the charge with a remark' }] };
      }
      if (parsed.data.amountDueCents !== quote.suggestedAmountCents && parsed.data.amountOverrideReason.length === 0) {
        return { success: false, errors: [{ path: 'amountOverrideReason', message: 'Enter a reason for the different amount' }] };
      }
      amountDueCents = parsed.data.amountDueCents;
      overrideReason = amountDueCents === quote.suggestedAmountCents ? null : parsed.data.amountOverrideReason;
    }
    const now = moment().unix();
    const receipt = quote.chargeSkipped ? await newReceipt(now) : null;
    const payment: PaymentRecord = {
      method: null,
      status: 'unpaid',
      paidAt: null,
      recordedByUserId: quote.chargeSkipped ? admin.data._id : null,
      ...(quote.chargeSkipped && quote.reason ? { note: quote.reason } : {}),
    };
    const updated = await CheckIn.settleCheckout(
      visit.data._id,
      parsed.data.checkedOutAt,
      billingRecord(quote, amountDueCents, overrideReason),
      payment,
      receipt,
    );
    if (!updated) {
      return { success: false, errors: [{ path: 'id', message: 'Visit not found' }] };
    }
    return { success: true, visit: await viewFor(updated) };
  } catch (error) {
    unstable_rethrow(error);
    console.error(error);
    return { success: false, errors: unknownError() };
  }
};

export const updateUnpaidAmount = async (input: {
  id: string;
  amountDueCents: number;
  reason?: string;
}): Promise<VisitResult> => {
  await requireAdmin();
  const parsed = amountUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, errors: issuesFrom(parsed.error) };
  }
  try {
    const visit = await CheckIn.getById(new ObjectId(parsed.data.id));
    if (!visit || visit.data.voidedAt != null || visit.data.checkedOutAt == null || !visit.data.billing || visit.data.billing.chargeSkipped || visit.data.payment?.status !== 'unpaid') {
      return { success: false, errors: [{ path: 'id', message: 'This visit is not waiting for payment' }] };
    }
    const amountDueCents = parsed.data.amountDueCents;
    if (amountDueCents !== visit.data.billing.suggestedAmountCents && parsed.data.reason.length === 0) {
      return { success: false, errors: [{ path: 'reason', message: 'Enter a reason for the different amount' }] };
    }
    const reason = amountDueCents === visit.data.billing.suggestedAmountCents ? null : parsed.data.reason;
    const updated = await CheckIn.updateAmountDue(visit.data._id, amountDueCents, reason);
    if (!updated) {
      return { success: false, errors: [{ path: 'id', message: 'This visit is not waiting for payment' }] };
    }
    return { success: true, visit: await viewFor(updated) };
  } catch (error) {
    unstable_rethrow(error);
    console.error(error);
    return { success: false, errors: unknownError() };
  }
};

export const confirmPayment = async (input: {
  id: string;
  method: 'fps' | 'octopus' | 'cash' | 'other';
  amountPaidCents: number;
  note?: string;
}): Promise<VisitResult> => {
  const admin = await requireAdmin();
  const parsed = paymentInputSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, errors: issuesFrom(parsed.error) };
  }
  try {
    const visit = await CheckIn.getById(new ObjectId(parsed.data.id));
    if (!visit || visit.data.voidedAt != null || visit.data.checkedOutAt == null || !visit.data.billing || visit.data.billing.chargeSkipped || visit.data.payment?.status !== 'unpaid') {
      return { success: false, errors: [{ path: 'id', message: 'This visit is not waiting for payment' }] };
    }
    if (parsed.data.amountPaidCents !== visit.data.billing.amountDueCents && parsed.data.note.length === 0) {
      return { success: false, errors: [{ path: 'note', message: 'Enter a note when the amount received differs from the amount due' }] };
    }
    const paidAt = moment().unix();
    const updated = await CheckIn.recordPayment(visit.data._id, {
      method: parsed.data.method,
      amountPaidCents: parsed.data.amountPaidCents,
      note: parsed.data.note,
      paidAt,
      recordedByUserId: admin.data._id,
      receipt: await newReceipt(paidAt),
    });
    if (!updated) {
      return { success: false, errors: [{ path: 'id', message: 'This visit is not waiting for payment' }] };
    }
    return { success: true, visit: await viewFor(updated) };
  } catch (error) {
    unstable_rethrow(error);
    console.error(error);
    return { success: false, errors: unknownError() };
  }
};

export const voidVisit = async (input: { id: string; reason: string }): Promise<VisitResult> => {
  const admin = await requireAdmin();
  const parsed = reasonSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, errors: issuesFrom(parsed.error) };
  }
  try {
    const visit = await CheckIn.getById(new ObjectId(parsed.data.id));
    if (!visit || visit.data.voidedAt != null) {
      return { success: false, errors: [{ path: 'id', message: 'Visit not found' }] };
    }
    const updated = await CheckIn.voidVisit(visit.data._id, {
      at: moment().unix(),
      by: admin.data._id,
      reason: parsed.data.reason,
    });
    if (!updated) {
      return { success: false, errors: [{ path: 'id', message: 'Visit not found' }] };
    }
    return { success: true, visit: await viewFor(updated) };
  } catch (error) {
    unstable_rethrow(error);
    console.error(error);
    return { success: false, errors: unknownError() };
  }
};

export const refundVisit = async (input: { id: string; reason: string }): Promise<VisitResult> => {
  const admin = await requireAdmin();
  const parsed = reasonSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, errors: issuesFrom(parsed.error) };
  }
  try {
    const visit = await CheckIn.getById(new ObjectId(parsed.data.id));
    if (!visit || visit.data.voidedAt != null || visit.data.payment?.status !== 'paid' || visit.data.billing?.chargeSkipped) {
      return { success: false, errors: [{ path: 'id', message: 'Only a recorded payment can be refunded' }] };
    }
    const updated = await CheckIn.refundVisit(visit.data._id, {
      at: moment().unix(),
      by: admin.data._id,
      reason: parsed.data.reason,
    });
    if (!updated) {
      return { success: false, errors: [{ path: 'id', message: 'Only a recorded payment can be refunded' }] };
    }
    return { success: true, visit: await viewFor(updated) };
  } catch (error) {
    unstable_rethrow(error);
    console.error(error);
    return { success: false, errors: unknownError() };
  }
};
