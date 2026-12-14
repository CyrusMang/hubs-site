'use server';

import { unstable_rethrow } from 'next/navigation';
import { requireAdmin } from '@/auth/require-admin';
import { issuesFrom, unknownError } from '@/lib/action-errors';
import Pricing from '@/models/pricing';
import { pricingUpdateSchema } from '@/schemas/pricing';
import type { ActionError } from '@/types/check-in';
import type { PricingRules } from '@/types/pricing';

export type PricingUpdateResult =
  | { success: true; version: number }
  | { success: false; errors: ActionError[] };

export const updatePricingSettings = async (input: PricingRules & { note?: string }): Promise<PricingUpdateResult> => {
  const admin = await requireAdmin();
  const parsed = pricingUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, errors: issuesFrom(parsed.error) };
  }
  try {
    const updated = await Pricing.update({
      hourPassPriceCents: parsed.data.hourPassPriceCents,
      dayPassPriceCents: parsed.data.dayPassPriceCents,
      hotDesk3PriceCents: parsed.data.hotDesk3PriceCents,
      hotDesk5PriceCents: parsed.data.hotDesk5PriceCents,
      graceMinutes: parsed.data.graceMinutes,
      minimumBillableHours: parsed.data.minimumBillableHours,
      switchToDayPassWhenCheaper: parsed.data.switchToDayPassWhenCheaper,
    }, admin.data._id, parsed.data.note);
    if (!updated) {
      return { success: false, errors: [{ path: '.', message: 'Pricing was updated by someone else. Reload and try again.' }] };
    }
    return { success: true, version: updated.version };
  } catch (error) {
    unstable_rethrow(error);
    console.error(error);
    return { success: false, errors: unknownError() };
  }
};
