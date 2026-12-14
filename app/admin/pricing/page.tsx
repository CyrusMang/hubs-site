import { requireAdmin } from '@/auth/require-admin';
import Pricing from '@/models/pricing';
import User from '@/models/user';
import { FPS_PHONE_PROXY } from '@/types/pricing';
import { describePricingRules } from '@/utils/billing';
import { formatHkDateTime } from '@/utils/hk-time';
import { formatHkd } from '@/utils/money';
import { phoneOfIdentifiers } from '@/utils/phone';
import { AdminFrame } from '../admin-frame';
import { PricingForm } from './pricing-form';

export const metadata = {
  title: 'Pricing',
};

export default async function PricingPage() {
  await requireAdmin();
  const [current, history] = await Promise.all([Pricing.getCurrent(), Pricing.listHistory()]);
  const ids = history.flatMap((entry) => entry.changedByUserId ? [entry.changedByUserId] : []);
  if (current.updatedByUserId) {
    ids.push(current.updatedByUserId);
  }
  const users = await User.findByObjectIds(ids);
  const phones = new Map(users.map((user) => [user.data._id.toString(), phoneOfIdentifiers(user.data.identifiers)]));
  const updatedBy = current.updatedByUserId ? phones.get(current.updatedByUserId.toString()) ?? 'Unknown staff' : 'Starting prices';

  return (
    <AdminFrame>
      <h1 className="mt-8 text-2xl font-semibold">Pricing</h1>
      <p className="mt-3 text-sm leading-relaxed text-stone-700">{describePricingRules(current)}</p>
      <p className="mt-2 text-sm leading-relaxed text-stone-700">
        Hot Desk 3 days/week {formatHkd(current.hotDesk3PriceCents)} per month. Hot Desk 5 days/week {formatHkd(current.hotDesk5PriceCents)} per month. Month fees are collected by hand. The public homepage reads these prices.
      </p>
      <p className="mt-2 text-sm text-stone-600">
        Version {current.version}. Last saved {formatHkDateTime(current.updatedAt)} by {updatedBy}.
      </p>
      <p className="mt-2 text-sm text-stone-600">
        FPS QR uses {FPS_PHONE_PROXY}, includes the amount, and does not include a bill number or bank clearing code.
      </p>
      <PricingForm key={current.version} current={current} />

      <h2 className="mt-10 text-sm font-semibold uppercase tracking-[0.18em] text-stone-600">Price changes</h2>
      {history.length === 0 ? <p className="mt-3 text-sm text-stone-600">No price changes yet.</p> : (
        <ul className="mt-3 space-y-3">
          {history.map((entry) => {
            const who = entry.changedByUserId ? phones.get(entry.changedByUserId.toString()) ?? 'Unknown staff' : 'Starting prices';
            return (
              <li key={entry._id.toString()} className="rounded-2xl border border-white/60 bg-white/80 px-4 py-3 text-sm text-stone-800 shadow-sm">
                <p className="font-medium">{formatHkDateTime(entry.effectiveFrom)} · {who} · version {entry.snapshot.version}</p>
                <p className="mt-1">{describePricingRules(entry.snapshot)}</p>
                <p className="mt-1">Hot Desk 3 days/week {formatHkd(entry.snapshot.hotDesk3PriceCents)} / month. Hot Desk 5 days/week {formatHkd(entry.snapshot.hotDesk5PriceCents)} / month.</p>
                {entry.note ? <p className="mt-1 text-stone-600">{entry.note}</p> : null}
              </li>
            );
          })}
        </ul>
      )}
    </AdminFrame>
  );
}
