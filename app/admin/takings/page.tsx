import Link from 'next/link';
import { getDailyTakings } from '@/actions/takings';
import { requireAdmin } from '@/auth/require-admin';
import { paymentMethodLabel } from '@/types/billing';
import { formatHkDateTime, isIsoDate, todayHk } from '@/utils/hk-time';
import { formatHkd } from '@/utils/money';
import { AdminFrame } from '../admin-frame';
import { buttonClass, fieldClass } from '../ui';

export const metadata = {
  title: 'Takings',
};

export default async function TakingsPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  await requireAdmin();
  const { date } = await searchParams;
  const hkDate = date && isIsoDate(date) ? date : todayHk();
  const takings = await getDailyTakings(hkDate);

  return (
    <AdminFrame>
      <h1 className="mt-8 text-2xl font-semibold">Daily takings</h1>
      <p className="mt-3 text-sm leading-relaxed text-stone-700">
        Received is money marked paid on this Hong Kong day, including payments that were refunded later. Refunds are listed on the day they were recorded and are not subtracted here. Voided visits are left out.
      </p>
      <form method="get" className="mt-4 flex flex-wrap items-end gap-3">
        <label htmlFor="takings-date" className="text-sm font-medium text-stone-700">
          Date
          <input id="takings-date" type="date" name="date" defaultValue={hkDate} className={fieldClass} />
        </label>
        <button type="submit" className={buttonClass}>Show</button>
      </form>

      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {takings.methods.map((method) => (
          <li key={method.method} className="rounded-2xl border border-white/60 bg-white/80 px-4 py-3 shadow-sm">
            <p className="text-sm text-stone-600">{paymentMethodLabel(method.method)}</p>
            <p className="mt-1 text-xl font-semibold">{formatHkd(method.amountPaidCents)}</p>
            <p className="text-sm text-stone-600">{method.count === 1 ? '1 payment' : `${method.count} payments`}</p>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm font-medium text-stone-800">
        Total {formatHkd(takings.totalAmountPaidCents)} from {takings.totalCount === 1 ? '1 payment' : `${takings.totalCount} payments`}.
      </p>

      {takings.rows.length === 0 ? <p className="mt-6 text-sm text-stone-600">No payments on this day.</p> : (
        <ul className="mt-6 space-y-3">
          {takings.rows.map((row) => (
            <li key={row.id} className="rounded-2xl border border-white/60 bg-white/80 px-4 py-3 text-sm shadow-sm">
              <p className="font-medium">{row.phone || 'Unknown number'} · {paymentMethodLabel(row.method)} · {formatHkd(row.amountPaidCents)}</p>
              <p className="mt-1 text-stone-600">{formatHkDateTime(row.paidAt)}</p>
              {row.receiptToken && row.receiptNumber ? (
                <Link href={`/r/${row.receiptToken}`} className="mt-1 inline-block underline">{row.receiptNumber}</Link>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-10 text-sm font-semibold uppercase tracking-[0.18em] text-stone-600">Refunds recorded this day</h2>
      {takings.refunds.length === 0 ? <p className="mt-3 text-sm text-stone-600">No refunds.</p> : (
        <ul className="mt-3 space-y-3">
          {takings.refunds.map((row) => (
            <li key={row.id} className="rounded-2xl border border-stone-200 bg-stone-100 px-4 py-3 text-sm">
              <p className="font-medium">{row.phone || 'Unknown number'} · {paymentMethodLabel(row.method)} · {formatHkd(row.amountPaidCents)}</p>
              <p className="mt-1">{formatHkDateTime(row.refundedAt)}{row.reason ? ` · ${row.reason}` : ''}</p>
              {row.receiptToken ? <Link href={`/r/${row.receiptToken}`} className="mt-1 inline-block underline">Receipt</Link> : null}
            </li>
          ))}
        </ul>
      )}
    </AdminFrame>
  );
}
