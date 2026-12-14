import type { ObjectId, WithId } from 'mongodb';
import type { BillingRecord, PassApplied, PaymentMethod, PaymentRecord, PaymentStatus, ReceiptRecord } from '@/types/billing';
import type { MonthPassType } from '@/types/user';

export const FUTURE_TOLERANCE_SECONDS = 60;
export const UNDO_WINDOW_SECONDS = 5 * 60 * 60;

export type ManualSkip = {
  remark: string;
};

export type CheckInProps = {
  userId: ObjectId;
  checkedInAt: number;
  checkedOutAt: number | null;
  createdAt: number;
  updatedAt: number;
  voidedAt?: number | null;
  voidedByUserId?: ObjectId | null;
  voidReason?: string;
  manualSkip?: ManualSkip | null;
  billing?: BillingRecord | null;
  payment?: PaymentRecord | null;
  receipt?: ReceiptRecord | null;
};

export type CheckInType = WithId<CheckInProps>;

export type MonthPassView = {
  enabled: boolean;
  type: MonthPassType;
  endDate: string;
  typeLabel: string;
};

export type BillingView = {
  durationSeconds: number;
  durationMinutes: number;
  billableHours: number;
  suggestedAmountCents: number;
  amountDueCents: number;
  amountPaidCents: number;
  chargeSkipped: boolean;
  skipReason: string | null;
  amountOverrideReason: string | null;
  passApplied: PassApplied;
};

export type PaymentView = {
  method: PaymentMethod | null;
  status: PaymentStatus;
  paidAt: number | null;
  note: string | null;
  refundedAt: number | null;
  refundReason: string | null;
};

export type ReceiptView = {
  number: string;
  publicToken: string;
  issuedAt: number;
};

export type CheckInView = {
  id: string;
  userId: string;
  phone: string;
  checkedInAt: number;
  checkedOutAt: number | null;
  voidedAt: number | null;
  voidReason: string | null;
  manualSkipRemark: string | null;
  billing: BillingView | null;
  payment: PaymentView | null;
  receipt: ReceiptView | null;
  monthPass: MonthPassView | null;
  chargeHint: string | null;
  chargeHintTone: 'ok' | 'warn' | null;
};

export type ChargePreview = {
  durationSeconds: number;
  durationMinutes: number;
  stayLabel: string;
  billableHours: number;
  suggestedAmountCents: number;
  amountDueCents: number;
  chargeSkipped: boolean;
  passApplied: PassApplied;
  reason: string | null;
  summary: string;
  hourPassPriceCents: number;
  dayPassPriceCents: number;
  graceMinutes: number;
  minimumBillableHours: number;
};

export type LookupCustomer = {
  phone: string;
  exists: boolean;
  userId: string | null;
  visitCount: number;
  lastVisitAt: number | null;
  hasOpenVisit: boolean;
  monthPass: MonthPassView | null;
  weekVisitDates: string[];
  chargeHint: string | null;
  chargeHintTone: 'ok' | 'warn' | null;
};

export type ActionError = {
  path: string;
  message: string;
};

export type LookupResult =
  | { success: true; customer: LookupCustomer }
  | { success: false; errors: ActionError[] };

export type VisitResult =
  | { success: true; visit: CheckInView }
  | { success: false; errors: ActionError[] };

export type PreviewResult =
  | { success: true; preview: ChargePreview }
  | { success: false; errors: ActionError[] };

export type HintResult =
  | { success: true; chargeHint: string | null; chargeHintTone: 'ok' | 'warn' | null; weekVisitDates: string[] }
  | { success: false; errors: ActionError[] };

export type RemoveResult =
  | { success: true; id: string }
  | { success: false; errors: ActionError[] };
