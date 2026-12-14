import type { PricingRules, VisitPricingSnapshot } from '@/types/pricing';
import { formatHkd } from './money';

export type HourlyQuote = {
  durationMinutes: number;
  billableHours: number;
  hourlyAmountCents: number;
  amountCents: number;
  passApplied: 'hour' | 'day';
};

export const durationFromRange = (checkedInAt: number, checkedOutAt: number): { durationSeconds: number; durationMinutes: number } => {
  const durationSeconds = Math.max(0, checkedOutAt - checkedInAt);
  return {
    durationSeconds,
    durationMinutes: Math.floor(durationSeconds / 60),
  };
};

export const billableHoursFor = (durationMinutes: number, graceMinutes: number, minimumBillableHours: number): number => {
  const safeMinutes = Math.max(0, Math.floor(durationMinutes));
  const remainder = Math.max(0, safeMinutes - graceMinutes);
  const raw = remainder === 0 ? 0 : Math.floor((remainder + 59) / 60);
  return Math.max(minimumBillableHours, raw);
};

export const quoteStay = (
  durationMinutes: number,
  pricing: Pick<VisitPricingSnapshot, 'hourPassPriceCents' | 'dayPassPriceCents' | 'graceMinutes' | 'minimumBillableHours' | 'switchToDayPassWhenCheaper'>,
): HourlyQuote => {
  const hours = billableHoursFor(durationMinutes, pricing.graceMinutes, pricing.minimumBillableHours);
  const hourlyAmountCents = hours * pricing.hourPassPriceCents;
  const useDayPass = pricing.switchToDayPassWhenCheaper && hourlyAmountCents > pricing.dayPassPriceCents;
  return {
    durationMinutes,
    billableHours: hours,
    hourlyAmountCents,
    amountCents: useDayPass ? pricing.dayPassPriceCents : hourlyAmountCents,
    passApplied: useDayPass ? 'day' : 'hour',
  };
};

export const formatStayMinutes = (totalMinutes: number): string => {
  const minutes = Math.max(0, Math.floor(totalMinutes));
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const hourLabel = hours === 1 ? 'hour' : 'hours';
  const minLabel = mins === 1 ? 'min' : 'mins';
  return `${hours} ${hourLabel} ${mins} ${minLabel}`;
};

export const describePricingRules = (rules: PricingRules): string => {
  const hour = formatHkd(rules.hourPassPriceCents);
  const day = formatHkd(rules.dayPassPriceCents);
  const hourLabel = rules.minimumBillableHours === 1 ? 'hour' : 'hours';
  const switchText = rules.switchToDayPassWhenCheaper
    ? `If the hourly total is more than ${day}, the visit is charged once as a day pass. An overnight stay is still one day pass.`
    : 'Hourly totals stay on the hour pass even when they cost more than a day pass.';
  return `Hour pass ${hour} per hour, minimum ${rules.minimumBillableHours} ${hourLabel}, ${rules.graceMinutes} minutes of grace per hour. Day pass ${day}. ${switchText}`;
};

export const describeHourlyQuote = (quote: HourlyQuote): string => {
  if (quote.passApplied === 'day') {
    return 'Day pass. The hourly total is higher than the day pass, so this stay is charged once as a day pass.';
  }
  const hourLabel = quote.billableHours === 1 ? 'hour' : 'hours';
  return `${quote.billableHours} billable ${hourLabel} at the hour pass rate.`;
};
