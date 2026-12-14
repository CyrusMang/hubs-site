import type { ObjectId } from 'mongodb';

export const FPS_PHONE_PROXY = '+852-69482874';

export type PricingRules = {
  hourPassPriceCents: number;
  dayPassPriceCents: number;
  hotDesk3PriceCents: number;
  hotDesk5PriceCents: number;
  graceMinutes: number;
  minimumBillableHours: number;
  switchToDayPassWhenCheaper: boolean;
};

export type VisitPricingSnapshot = {
  hourPassPriceCents: number;
  dayPassPriceCents: number;
  graceMinutes: number;
  minimumBillableHours: number;
  switchToDayPassWhenCheaper: boolean;
  pricingVersion: number;
};

export type PricingSettings = PricingRules & {
  _id: 'current';
  version: number;
  fpsPhoneProxy: string;
  updatedAt: number;
  updatedByUserId: ObjectId | null;
};

export type PricingHistoryEntry = {
  effectiveFrom: number;
  changedAt: number;
  changedByUserId: ObjectId | null;
  note: string;
  snapshot: PricingRules & { version: number };
};

export const DEFAULT_PRICING_RULES: PricingRules & { version: number } = {
  hourPassPriceCents: 3900,
  dayPassPriceCents: 9800,
  hotDesk3PriceCents: 98800,
  hotDesk5PriceCents: 158800,
  graceMinutes: 15,
  minimumBillableHours: 1,
  switchToDayPassWhenCheaper: true,
  version: 1,
};

export const snapshotFromRules = (rules: PricingRules & { version: number }): VisitPricingSnapshot => {
  return {
    hourPassPriceCents: rules.hourPassPriceCents,
    dayPassPriceCents: rules.dayPassPriceCents,
    graceMinutes: rules.graceMinutes,
    minimumBillableHours: rules.minimumBillableHours,
    switchToDayPassWhenCheaper: rules.switchToDayPassWhenCheaper,
    pricingVersion: rules.version,
  };
};
