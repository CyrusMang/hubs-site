import Link from 'next/link';
import moment from 'moment';
import { ObjectId } from 'mongodb';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/auth/require-admin';
import { hintFor, monthPassStateOf, weekDatesFor } from '@/lib/prepare-charge';
import Pricing from '@/models/pricing';
import User from '@/models/user';
import { formatHkDate, hkWeekRange, todayHk } from '@/utils/hk-time';
import { formatHkd } from '@/utils/money';
import { phoneOfIdentifiers } from '@/utils/phone';
import { AdminFrame } from '../../admin-frame';
import { MonthPassForm } from './month-pass-form';

export const metadata = {
  title: 'Month pass',
};

export default async function CustomerPage({ params }: { params: Promise<{ userId: string }> }) {
  await requireAdmin();
  const { userId } = await params;
  if (!ObjectId.isValid(userId)) {
    notFound();
  }
  const user = await User.getByObjectId(new ObjectId(userId));
  if (!user || user.data.status === 'deleted') {
    notFound();
  }
  const pricing = await Pricing.getCurrent();
  const now = moment().unix();
  const dates = await weekDatesFor(user.data._id, now);
  const distinctDates = [...new Set(dates)].sort();
  const outcome = hintFor(monthPassStateOf(user), now, dates);
  const week = hkWeekRange(now);
  const phone = phoneOfIdentifiers(user.data.identifiers);

  return (
    <AdminFrame>
      <p className="mt-8"><Link href="/admin" className="text-sm font-medium underline">Back to check-ins</Link></p>
      <h1 className="mt-4 text-2xl font-semibold">Month pass</h1>
      <p className="mt-2 text-sm text-stone-700">{phone || 'No phone number'}</p>
      <p className="mt-4 text-sm text-stone-700">
        This week, {formatHkDate(week.monday)} to {formatHkDate(week.sunday)}: {distinctDates.length === 0 ? 'no check-ins yet' : distinctDates.map((date) => formatHkDate(date)).join(', ')}.
        {' '}{distinctDates.length === 1 ? '1 distinct day' : `${distinctDates.length} distinct days`}.
      </p>
      {outcome.reason ? (
        <p className={`mt-2 text-sm ${outcome.skip ? 'text-emerald-800' : 'text-amber-800'}`}>
          If they check in now: {outcome.reason}
        </p>
      ) : (
        <p className="mt-2 text-sm text-stone-600">If they check in now, the visit is charged at the usual rate.</p>
      )}
      <MonthPassForm
        key={`${user.data.monthPass?.updatedAt ?? 0}`}
        userId={userId}
        enabled={user.data.monthPass?.enabled ?? false}
        type={user.data.monthPass?.type ?? 'hotdesk_3'}
        endDate={user.data.monthPass?.endDate ?? todayHk()}
        hotDesk3Price={formatHkd(pricing.hotDesk3PriceCents)}
        hotDesk5Price={formatHkd(pricing.hotDesk5PriceCents)}
      />
    </AdminFrame>
  );
}
