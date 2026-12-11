'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { updateMonthPass } from '@/actions/customer';
import type { MonthPassType } from '@/types/user';
import { buttonClass, fieldClass } from '../../ui';

export function MonthPassForm({
  userId,
  enabled,
  type,
  endDate,
  hotDesk3Price,
  hotDesk5Price,
}: {
  userId: string;
  enabled: boolean;
  type: MonthPassType;
  endDate: string;
  hotDesk3Price: string;
  hotDesk5Price: string;
}) {
  const router = useRouter();
  const [isEnabled, setEnabled] = useState(enabled);
  const [passType, setPassType] = useState<MonthPassType>(type);
  const [end, setEnd] = useState(endDate);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError('');
    setSaved(false);
    const result = await updateMonthPass({
      userId,
      enabled: isEnabled,
      type: passType,
      endDate: end,
    });
    setPending(false);
    if (!result.success) {
      setError(result.errors[0]?.message ?? 'Unknown error');
      return;
    }
    setSaved(true);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4">
      <label className="flex items-start gap-2 text-sm text-stone-800">
        <input type="checkbox" checked={isEnabled} onChange={(event) => setEnabled(event.target.checked)} className="mt-0.5" />
        Month pass enabled
      </label>
      <fieldset>
        <legend className="text-sm font-medium text-stone-700">Type</legend>
        <div className="mt-2 space-y-2 text-sm">
          <label className="flex items-center gap-2">
            <input type="radio" name="pass-type" checked={passType === 'hotdesk_3'} onChange={() => setPassType('hotdesk_3')} />
            Hot Desk 3 days/week ({hotDesk3Price}/month)
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="pass-type" checked={passType === 'hotdesk_5'} onChange={() => setPassType('hotdesk_5')} />
            Hot Desk 5 days/week ({hotDesk5Price}/month)
          </label>
        </div>
      </fieldset>
      <label htmlFor="end-date" className="block text-sm font-medium text-stone-700">
        End date
        <input id="end-date" type="date" required value={end} onChange={(event) => setEnd(event.target.value)} className={fieldClass} />
      </label>
      <p className="text-sm text-stone-600">The pass is still valid on this date. Weekend visits are charged. A 3-day pass is charged from the 4th distinct check-in day in a Monday to Sunday week. A visit that crosses midnight follows the check-in day in Hong Kong.</p>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {saved ? <p className="text-sm text-emerald-800">Saved. Checkout uses this pass.</p> : null}
      <button type="submit" disabled={pending} className={buttonClass}>{pending ? 'Saving…' : 'Save month pass'}</button>
    </form>
  );
}
