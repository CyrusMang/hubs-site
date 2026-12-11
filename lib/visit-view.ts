import type { CheckInType, CheckInView, MonthPassView } from '@/types/check-in';
import { monthPassTypeLabel } from '@/utils/month-pass';

export const toCheckInView = (
  data: CheckInType,
  phone: string,
  extras?: {
    monthPass?: MonthPassView | null;
    chargeHint?: string | null;
    chargeHintTone?: 'ok' | 'warn' | null;
  },
): CheckInView => {
  const billing = data.billing;
  const payment = data.payment;
  const receipt = data.receipt;
  return {
    id: data._id.toString(),
    userId: data.userId.toString(),
    phone,
    checkedInAt: data.checkedInAt,
    checkedOutAt: data.checkedOutAt,
    voidedAt: data.voidedAt ?? null,
    voidReason: data.voidReason ?? null,
    manualSkipRemark: data.manualSkip?.remark ?? null,
    billing: billing ? {
      durationSeconds: billing.durationSeconds,
      durationMinutes: billing.durationMinutes,
      billableHours: billing.billableHours,
      suggestedAmountCents: billing.suggestedAmountCents,
      amountDueCents: billing.amountDueCents,
      amountPaidCents: billing.amountPaidCents,
      chargeSkipped: billing.chargeSkipped,
      skipReason: billing.skipReason ?? null,
      amountOverrideReason: billing.amountOverrideReason ?? null,
      passApplied: billing.passApplied,
    } : null,
    payment: payment ? {
      method: payment.method ?? null,
      status: payment.status,
      paidAt: payment.paidAt ?? null,
      note: payment.note ?? null,
      refundedAt: payment.refundedAt ?? null,
      refundReason: payment.refundReason ?? null,
    } : null,
    receipt: receipt ? {
      number: receipt.number,
      publicToken: receipt.publicToken,
      issuedAt: receipt.issuedAt,
    } : null,
    monthPass: extras?.monthPass ?? null,
    chargeHint: extras?.chargeHint ?? null,
    chargeHintTone: extras?.chargeHintTone ?? null,
  };
};

export const monthPassViewOf = (monthPass: { enabled: boolean; type: 'hotdesk_3' | 'hotdesk_5'; endDate: string } | null | undefined): MonthPassView | null => {
  if (!monthPass) {
    return null;
  }
  return {
    enabled: monthPass.enabled,
    type: monthPass.type,
    endDate: monthPass.endDate,
    typeLabel: monthPassTypeLabel(monthPass.type),
  };
};
