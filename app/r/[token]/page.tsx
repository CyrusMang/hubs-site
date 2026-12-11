import Image from 'next/image';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import CheckIn from '@/models/check-in';
import User from '@/models/user';
import { paymentMethodLabel, type PassApplied } from '@/types/billing';
import { formatStayMinutes } from '@/utils/billing';
import { formatHkDateTime } from '@/utils/hk-time';
import { formatHkd } from '@/utils/money';
import { phoneLast4, phoneOfIdentifiers } from '@/utils/phone';
import { isReceiptToken } from '@/utils/receipt';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Receipt',
  robots: { index: false, follow: false },
};

const passLabel = (pass: PassApplied | undefined): string | null => {
  switch (pass) {
    case 'hour':
      return 'Hour pass';
    case 'day':
      return 'Day pass';
    case 'month_pass_skip':
      return 'Month pass';
    case 'manual_skip':
      return 'No charge';
    default:
      return null;
  }
};

export default async function ReceiptPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isReceiptToken(token)) {
    notFound();
  }
  const visit = await CheckIn.findByReceiptToken(token);
  if (!visit?.data.receipt) {
    notFound();
  }
  const user = await User.getByObjectId(visit.data.userId);
  const last4 = phoneLast4(phoneOfIdentifiers(user?.data.identifiers));
  const billing = visit.data.billing;
  const payment = visit.data.payment;
  const voided = visit.data.voidedAt != null;
  const refunded = !voided && payment?.status === 'refunded';
  const stayed = billing
    ? formatStayMinutes(billing.durationMinutes)
    : visit.data.checkedOutAt != null
      ? formatStayMinutes(Math.floor((visit.data.checkedOutAt - visit.data.checkedInAt) / 60))
      : null;
  const pass = passLabel(billing?.passApplied);

  return (
    <main className="relative flex min-h-screen justify-center overflow-hidden bg-[radial-gradient(circle_at_top,_#f5efe3_0%,_#efe6d6_42%,_#e8dcc8_100%)] px-4 py-12 text-stone-900">
      <article className="w-full max-w-lg rounded-3xl border border-white/60 bg-white/80 px-6 py-8 shadow-[0_20px_60px_rgba(120,84,28,0.18)] sm:px-10">
        {voided ? <p className="mb-4 rounded-xl bg-stone-900 px-3 py-2 text-center text-sm font-semibold text-white">Voided</p> : null}
        {refunded ? <p className="mb-4 rounded-xl bg-amber-100 px-3 py-2 text-center text-sm font-semibold text-amber-950">Refunded</p> : null}
        <Image src="/logo.svg" alt="HUBS" width={220} height={80} className="mx-auto h-auto w-40" priority />
        <h1 className="mt-4 text-center text-lg font-semibold">Receipt</h1>
        <p className="mt-1 text-center text-sm text-stone-600">HUBS · Hybrid Units for Business &amp; Study</p>
        <dl className="mt-8 space-y-3 text-sm">
          <Row label="Receipt number" value={visit.data.receipt.number} />
          <Row label="Phone" value={last4 ? `Ending ${last4}` : 'Not on file'} />
          <Row label="Check-in" value={formatHkDateTime(visit.data.checkedInAt)} />
          {visit.data.checkedOutAt != null ? <Row label="Check-out" value={formatHkDateTime(visit.data.checkedOutAt)} /> : null}
          {stayed ? <Row label="Time stayed" value={stayed} /> : null}
          {pass ? <Row label="Pass" value={pass} /> : null}
          <Row label="Amount" value={billing?.chargeSkipped ? 'HK$0 · No charge' : formatHkd(billing?.amountDueCents ?? 0)} />
          {payment?.status === 'paid' || payment?.status === 'refunded' ? (
            <Row label="Paid" value={formatHkd(billing?.amountPaidCents ?? 0)} />
          ) : null}
          <Row label="Payment" value={billing?.chargeSkipped ? 'No charge' : paymentMethodLabel(payment?.method)} />
        </dl>
        {billing?.chargeSkipped && billing.skipReason ? <p className="mt-4 text-sm text-stone-700">{billing.skipReason}</p> : null}
        {voided && visit.data.voidReason ? <p className="mt-4 text-sm text-stone-700">Voided: {visit.data.voidReason}</p> : null}
        {refunded && payment?.refundReason ? <p className="mt-4 text-sm text-stone-700">Refunded: {payment.refundReason}</p> : null}
      </article>
    </main>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-stone-200 pt-3">
      <dt className="text-stone-500">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}
