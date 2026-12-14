'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { updatePricingSettings } from '@/actions/pricing';
import type { PricingRules } from '@/types/pricing';
import { centsToDollarInput, parseDollarToCents } from '@/utils/money';
import { buttonClass, fieldClass } from '../ui';

type PricingFormValues = PricingRules & { version: number };

export function PricingForm({ current }: { current: PricingFormValues }) {
  const router = useRouter();
  const [hour, setHour] = useState(centsToDollarInput(current.hourPassPriceCents));
  const [day, setDay] = useState(centsToDollarInput(current.dayPassPriceCents));
  const [hotDesk3, setHotDesk3] = useState(centsToDollarInput(current.hotDesk3PriceCents));
  const [hotDesk5, setHotDesk5] = useState(centsToDollarInput(current.hotDesk5PriceCents));
  const [grace, setGrace] = useState(String(current.graceMinutes));
  const [minimum, setMinimum] = useState(String(current.minimumBillableHours));
  const [switchToDay, setSwitchToDay] = useState(current.switchToDayPassWhenCheaper);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const hourPassPriceCents = parseDollarToCents(hour);
    const dayPassPriceCents = parseDollarToCents(day);
    const hotDesk3PriceCents = parseDollarToCents(hotDesk3);
    const hotDesk5PriceCents = parseDollarToCents(hotDesk5);
    const graceMinutes = Number(grace);
    const minimumBillableHours = Number(minimum);
    if (hourPassPriceCents == null || dayPassPriceCents == null || hotDesk3PriceCents == null || hotDesk5PriceCents == null) {
      setError('Enter prices in dollars, with at most two decimal places');
      return;
    }
    if (!Number.isInteger(graceMinutes) || graceMinutes < 0 || graceMinutes > 180) {
      setError('Grace minutes must be a whole number from 0 to 180');
      return;
    }
    if (!Number.isInteger(minimumBillableHours) || minimumBillableHours < 1 || minimumBillableHours > 24) {
      setError('Minimum billable hours must be a whole number from 1 to 24');
      return;
    }
    setPending(true);
    setError('');
    setSaved(false);
    const result = await updatePricingSettings({
      hourPassPriceCents,
      dayPassPriceCents,
      hotDesk3PriceCents,
      hotDesk5PriceCents,
      graceMinutes,
      minimumBillableHours,
      switchToDayPassWhenCheaper: switchToDay,
      note,
    });
    setPending(false);
    if (!result.success) {
      setError(result.errors[0]?.message ?? 'Unknown error');
      return;
    }
    setSaved(true);
    setNote('');
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4">
      <PriceField id="hour-pass" label="Hour pass, HK$ per hour" value={hour} onChange={setHour} />
      <PriceField id="day-pass" label="Day pass, HK$" value={day} onChange={setDay} />
      <PriceField id="hot-desk-3" label="Hot Desk 3 days/week, HK$ per month" value={hotDesk3} onChange={setHotDesk3} />
      <PriceField id="hot-desk-5" label="Hot Desk 5 days/week, HK$ per month" value={hotDesk5} onChange={setHotDesk5} />
      <label htmlFor="grace" className="block text-sm font-medium text-stone-700">
        Grace minutes per hour
        <input id="grace" inputMode="numeric" value={grace} onChange={(event) => setGrace(event.target.value)} className={fieldClass} />
      </label>
      <label htmlFor="minimum-hours" className="block text-sm font-medium text-stone-700">
        Minimum billable hours
        <input id="minimum-hours" inputMode="numeric" value={minimum} onChange={(event) => setMinimum(event.target.value)} className={fieldClass} />
      </label>
      <label className="flex items-start gap-2 text-sm text-stone-800">
        <input type="checkbox" checked={switchToDay} onChange={(event) => setSwitchToDay(event.target.checked)} className="mt-0.5" />
        Charge a day pass when the hourly total is higher. A long or overnight stay is still one day pass.
      </label>
      <label htmlFor="pricing-note" className="block text-sm font-medium text-stone-700">
        Note
        <input id="pricing-note" value={note} onChange={(event) => setNote(event.target.value)} className={fieldClass} />
      </label>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {saved ? <p className="text-sm text-emerald-800">Saved. New checkouts use these prices. Completed bills keep the prices from their checkout.</p> : null}
      <button type="submit" disabled={pending} className={buttonClass}>{pending ? 'Saving…' : 'Save prices'}</button>
    </form>
  );
}

function PriceField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label htmlFor={id} className="block text-sm font-medium text-stone-700">
      {label}
      <input id={id} inputMode="decimal" value={value} onChange={(event) => onChange(event.target.value)} className={fieldClass} />
    </label>
  );
}
