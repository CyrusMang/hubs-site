import type { PassApplied } from '@/types/billing';
import type { VisitPricingSnapshot } from '@/types/pricing';
import { describeHourlyQuote, durationFromRange, quoteStay, type HourlyQuote } from './billing';
import { evaluateMonthPass, type MonthPassOutcome, type MonthPassState } from './month-pass';

export type ChargeQuote = {
  durationSeconds: number;
  durationMinutes: number;
  hourly: HourlyQuote;
  monthPass: MonthPassOutcome;
  chargeSkipped: boolean;
  passApplied: PassApplied;
  reason: string | null;
  suggestedAmountCents: number;
  amountDueCents: number;
  summary: string;
  pricingSnapshot: VisitPricingSnapshot;
};

export const evaluateCharge = (input: {
  checkedInAt: number;
  checkedOutAt: number;
  pricing: VisitPricingSnapshot & {
    hotDesk3PriceCents?: number;
    hotDesk5PriceCents?: number;
    version?: number;
  };
  monthPass: MonthPassState;
  visitDatesThisWeek: string[];
  manualSkip: { enabled: boolean; remark: string } | null;
}): ChargeQuote => {
  const duration = durationFromRange(input.checkedInAt, input.checkedOutAt);
  const hourly = quoteStay(duration.durationMinutes, input.pricing);
  const monthPass = evaluateMonthPass({
    monthPass: input.monthPass,
    checkInAt: input.checkedInAt,
    visitDatesThisWeek: input.visitDatesThisWeek,
  });
  const pricingSnapshot: VisitPricingSnapshot = {
    hourPassPriceCents: input.pricing.hourPassPriceCents,
    dayPassPriceCents: input.pricing.dayPassPriceCents,
    graceMinutes: input.pricing.graceMinutes,
    minimumBillableHours: input.pricing.minimumBillableHours,
    switchToDayPassWhenCheaper: input.pricing.switchToDayPassWhenCheaper,
    pricingVersion: input.pricing.pricingVersion,
  };
  const summary = describeHourlyQuote(hourly);
  if (input.manualSkip?.enabled) {
    return {
      ...duration,
      hourly,
      monthPass,
      chargeSkipped: true,
      passApplied: 'manual_skip',
      reason: input.manualSkip.remark.trim(),
      suggestedAmountCents: hourly.amountCents,
      amountDueCents: 0,
      summary,
      pricingSnapshot,
    };
  }
  if (monthPass.skip) {
    return {
      ...duration,
      hourly,
      monthPass,
      chargeSkipped: true,
      passApplied: 'month_pass_skip',
      reason: monthPass.reason,
      suggestedAmountCents: hourly.amountCents,
      amountDueCents: 0,
      summary,
      pricingSnapshot,
    };
  }
  return {
    ...duration,
    hourly,
    monthPass,
    chargeSkipped: false,
    passApplied: hourly.passApplied,
    reason: monthPass.reason,
    suggestedAmountCents: hourly.amountCents,
    amountDueCents: hourly.amountCents,
    summary,
    pricingSnapshot,
  };
};
