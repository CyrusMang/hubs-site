import type { PaymentMethod } from '@/types/billing';

export type TakingsMethodTotal = {
  method: PaymentMethod;
  count: number;
  amountPaidCents: number;
};

export type TakingsRow = {
  id: string;
  phone: string;
  method: PaymentMethod;
  amountPaidCents: number;
  paidAt: number;
  receiptNumber: string | null;
  receiptToken: string | null;
};

export type RefundRow = {
  id: string;
  phone: string;
  amountPaidCents: number;
  method: PaymentMethod;
  refundedAt: number;
  reason: string;
  receiptToken: string | null;
};

export type DailyTakings = {
  hkDate: string;
  methods: TakingsMethodTotal[];
  totalCount: number;
  totalAmountPaidCents: number;
  rows: TakingsRow[];
  refunds: RefundRow[];
  refundedAmountCents: number;
};
