import type { ObjectId } from 'mongodb';
import type { VisitPricingSnapshot } from '@/types/pricing';

export type PaymentMethod = 'fps' | 'octopus' | 'cash' | 'other';
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded' | 'void';
export type PassApplied = 'hour' | 'day' | 'month_pass_skip' | 'manual_skip';

export const PAYMENT_METHODS: PaymentMethod[] = ['fps', 'octopus', 'cash', 'other'];

export type BillingRecord = {
  durationSeconds: number;
  durationMinutes: number;
  billableHours: number;
  suggestedAmountCents: number;
  amountDueCents: number;
  amountPaidCents: number;
  currency: 'HKD';
  chargeSkipped: boolean;
  skipReason?: string;
  amountOverrideReason?: string;
  pricingSnapshot: VisitPricingSnapshot;
  passApplied: PassApplied;
};

export type PaymentRecord = {
  method: PaymentMethod | null;
  status: PaymentStatus;
  paidAt?: number | null;
  recordedByUserId?: ObjectId | null;
  note?: string;
  refundedAt?: number | null;
  refundedByUserId?: ObjectId | null;
  refundReason?: string;
};

export type ReceiptRecord = {
  number: string;
  publicToken: string;
  issuedAt: number;
};

export const paymentMethodLabel = (method: PaymentMethod | null | undefined): string => {
  switch (method) {
    case 'fps':
      return 'FPS';
    case 'octopus':
      return 'Octopus';
    case 'cash':
      return 'Cash';
    case 'other':
      return 'Other';
    default:
      return 'No charge';
  }
};
