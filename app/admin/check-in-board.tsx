'use client';

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { checkIn, checkOut, lookupCustomer, removeCheckIn, undoCheckOut } from '@/actions/check-in';
import type { CheckInView, LookupCustomer } from '@/types/check-in';
import { UNDO_WINDOW_SECONDS } from '@/types/check-in';

type BoardVisit = CheckInView & {
  holdInOpenList: boolean;
};

const buttonClass = 'rounded-xl bg-stone-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-60';
const quietButtonClass = 'rounded-xl border border-stone-300 bg-white/80 px-4 py-2 text-sm font-medium text-stone-900 shadow-sm backdrop-blur-sm transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-60';
const fieldClass = 'mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-stone-900 outline-none ring-amber-700/30 focus:ring-2';

function toDateTimeLocalValue(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function localDateTimeToUnix(value: string): number | null {
  const ms = new Date(value).getTime();
  if (!Number.isFinite(ms)) {
    return null;
  }
  return Math.floor(ms / 1000);
}

function formatWhen(unix: number): string {
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(unix * 1000));
}

function formatStay(checkedInAt: number, checkedOutAt: number): string {
  const totalMinutes = Math.max(0, Math.round((checkedOutAt - checkedInAt) / 60));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const hourLabel = hours === 1 ? 'hour' : 'hours';
  const minLabel = mins === 1 ? 'min' : 'mins';
  return `${hours} ${hourLabel} ${mins} ${minLabel}`;
}

function canUndo(checkedOutAt: number): boolean {
  return Math.floor(Date.now() / 1000) - checkedOutAt <= UNDO_WINDOW_SECONDS;
}

function digits(value: string): string {
  return value.replace(/\D/g, '');
}

function firstError(errors: { message: string }[] | undefined): string {
  return errors?.[0]?.message ?? 'Unknown error';
}

export function CheckInBoard({
  visits: initialVisits,
  logoutButton,
}: {
  visits: CheckInView[];
  logoutButton: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const checkInTimeRef = useRef<HTMLInputElement>(null);
  const [visits, setVisits] = useState<BoardVisit[]>(() => {
    return initialVisits.map((visit) => ({ ...visit, holdInOpenList: false }));
  });
  const [query, setQuery] = useState('');
  const [phone, setPhone] = useState('+852');
  const [customer, setCustomer] = useState<LookupCustomer | null>(null);
  const [createChecked, setCreateChecked] = useState(false);
  const [showTime, setShowTime] = useState(false);
  const [checkInTime, setCheckInTime] = useState(toDateTimeLocalValue);
  const [dialogError, setDialogError] = useState('');
  const [dialogPending, setDialogPending] = useState(false);
  const [checkoutFor, setCheckoutFor] = useState<string | null>(null);
  const [removeFor, setRemoveFor] = useState<{ id: string; step: 1 | 2 } | null>(null);
  const [checkoutTime, setCheckoutTime] = useState(toDateTimeLocalValue);
  const [rowError, setRowError] = useState<{ id: string; message: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const needle = digits(query);
  const matches = (visitPhone: string) => needle === '' || digits(visitPhone).includes(needle);
  const openVisits = visits
    .filter((visit) => matches(visit.phone) && (visit.checkedOutAt == null || visit.holdInOpenList))
    .sort((a, b) => b.checkedInAt - a.checkedInAt);
  const closedVisits = visits
    .filter((visit) => matches(visit.phone) && visit.checkedOutAt != null && !visit.holdInOpenList)
    .sort((a, b) => (b.checkedOutAt ?? 0) - (a.checkedOutAt ?? 0));

  function resetDialog() {
    setPhone('+852');
    setCustomer(null);
    setCreateChecked(false);
    setShowTime(false);
    setCheckInTime(toDateTimeLocalValue());
    setDialogError('');
    setDialogPending(false);
  }

  function openDialog() {
    resetDialog();
    dialogRef.current?.showModal();
    phoneRef.current?.focus();
  }

  useEffect(() => {
    if (showTime) {
      checkInTimeRef.current?.focus();
    }
  }, [showTime]);

  async function onLookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDialogPending(true);
    setDialogError('');
    setCustomer(null);
    setShowTime(false);
    setCreateChecked(false);
    const result = await lookupCustomer(phone);
    setDialogPending(false);
    if (!result.success) {
      setDialogError(firstError(result.errors));
      return;
    }
    setCustomer(result.customer);
    setPhone(result.customer.phone);
  }

  async function onCheckIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!customer) {
      return;
    }
    const checkedInAt = localDateTimeToUnix(checkInTime);
    if (checkedInAt == null) {
      setDialogError('Enter a valid time');
      return;
    }
    setDialogPending(true);
    setDialogError('');
    const result = await checkIn({
      phone: customer.phone,
      checkedInAt,
      createIfMissing: !customer.exists && createChecked,
    });
    setDialogPending(false);
    if (!result.success) {
      setDialogError(firstError(result.errors));
      return;
    }
    setVisits((current) => [...current, { ...result.visit, holdInOpenList: false }]);
    dialogRef.current?.close();
  }

  async function onCheckOut(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    const checkedOutAt = localDateTimeToUnix(checkoutTime);
    if (checkedOutAt == null) {
      setRowError({ id, message: 'Enter a valid time' });
      return;
    }
    setBusyId(id);
    setRowError(null);
    const result = await checkOut({ id, checkedOutAt });
    setBusyId(null);
    if (!result.success) {
      setRowError({ id, message: firstError(result.errors) });
      return;
    }
    setVisits((current) => current.map((visit) => {
      if (visit.id !== result.visit.id) {
        return visit;
      }
      return { ...visit, ...result.visit, holdInOpenList: true };
    }));
    setCheckoutFor(null);
  }

  async function onUndo(id: string) {
    setBusyId(id);
    setRowError(null);
    const result = await undoCheckOut(id);
    setBusyId(null);
    if (!result.success) {
      setRowError({ id, message: firstError(result.errors) });
      return;
    }
    setVisits((current) => current.map((visit) => {
      if (visit.id !== result.visit.id) {
        return visit;
      }
      return { ...visit, ...result.visit, checkedOutAt: null, holdInOpenList: false };
    }));
    setCheckoutFor(null);
    setRemoveFor(null);
  }

  async function onRemove(id: string) {
    setBusyId(id);
    setRowError(null);
    const result = await removeCheckIn(id);
    setBusyId(null);
    if (!result.success) {
      setRowError({ id, message: firstError(result.errors) });
      return;
    }
    setVisits((current) => current.filter((visit) => visit.id !== result.id));
    setRemoveFor(null);
    setCheckoutFor(null);
  }

  const canCheckIn = customer != null && !customer.hasOpenVisit && (customer.exists || createChecked);

  return (
    <>
      <header className="flex items-center justify-between gap-4">
        <button type="button" onClick={openDialog} className={buttonClass}>
          New check-in
        </button>
        {logoutButton}
      </header>

      <label className="mt-6 block text-sm font-medium text-stone-700">
        Search by phone number
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          type="search"
          placeholder="Phone number"
          className={fieldClass}
        />
      </label>

      <VisitSection
        title="Checked in"
        empty={needle ? 'No matching visits' : 'No one is checked in'}
        visits={openVisits}
        muted={false}
        checkoutFor={checkoutFor}
        checkoutTime={checkoutTime}
        rowError={rowError}
        busyId={busyId}
        onCheckoutTime={setCheckoutTime}
        onStartCheckout={(id) => {
          setCheckoutFor(id);
          setCheckoutTime(toDateTimeLocalValue());
          setRemoveFor(null);
          setRowError(null);
        }}
        onCancelCheckout={() => setCheckoutFor(null)}
        onCheckOut={onCheckOut}
        onUndo={onUndo}
        removeFor={removeFor}
        onStartRemove={(id) => {
          setRemoveFor({ id, step: 1 });
          setCheckoutFor(null);
          setRowError(null);
        }}
        onAdvanceRemove={(id) => setRemoveFor({ id, step: 2 })}
        onCancelRemove={() => setRemoveFor(null)}
        onRemove={onRemove}
      />

      <VisitSection
        title="Checked out"
        empty={needle ? 'No matching visits' : 'No checkouts yet'}
        visits={closedVisits}
        muted
        checkoutFor={null}
        checkoutTime={checkoutTime}
        rowError={rowError}
        busyId={busyId}
        onCheckoutTime={setCheckoutTime}
        onStartCheckout={() => {}}
        onCancelCheckout={() => {}}
        onCheckOut={onCheckOut}
        onUndo={onUndo}
        removeFor={null}
        onStartRemove={() => {}}
        onAdvanceRemove={() => {}}
        onCancelRemove={() => {}}
        onRemove={async () => {}}
      />

      <dialog
        ref={dialogRef}
        onClose={resetDialog}
        className="w-[calc(100%-2rem)] max-w-md rounded-3xl border border-stone-200 bg-white p-6 text-stone-900 shadow-[0_20px_60px_rgba(120,84,28,0.18)] backdrop:bg-stone-900/40"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-lg font-semibold">New check-in</h2>
          <button type="button" className={quietButtonClass} onClick={() => dialogRef.current?.close()}>
            Close
          </button>
        </div>

        <form onSubmit={onLookup} className="mt-5">
          <label htmlFor="check-in-phone" className="block text-sm font-medium text-stone-700">
            Phone
          </label>
          <input
            id="check-in-phone"
            value={phone}
            onChange={(event) => {
              setPhone(event.target.value);
              setCustomer(null);
              setShowTime(false);
              setCreateChecked(false);
              setDialogError('');
            }}
            type="tel"
            autoComplete="tel"
            ref={phoneRef}
            required
            placeholder="+852 9123 4567"
            className={fieldClass}
          />
          <button type="submit" disabled={dialogPending} className={`${buttonClass} mt-4`}>
            {dialogPending && !showTime ? 'Looking up…' : 'Look up'}
          </button>
        </form>

        {customer ? (
          <div className="mt-5 space-y-4 border-t border-stone-200 pt-5">
            <CustomerSummary customer={customer} />
            {!customer.exists ? (
              <label className="flex items-start gap-2 text-sm text-stone-800">
                <input
                  type="checkbox"
                  checked={createChecked}
                  onChange={(event) => {
                    setCreateChecked(event.target.checked);
                    if (!event.target.checked) {
                      setShowTime(false);
                    }
                  }}
                  className="mt-0.5"
                />
                Create one with the number
              </label>
            ) : null}
            {!customer.hasOpenVisit && !showTime ? (
              <button
                type="button"
                className={buttonClass}
                disabled={!canCheckIn}
                onClick={() => {
                  setCheckInTime(toDateTimeLocalValue());
                  setShowTime(true);
                  setDialogError('');
                }}
              >
                Check in
              </button>
            ) : null}
            {canCheckIn && showTime ? (
              <form onSubmit={onCheckIn}>
                <label htmlFor="check-in-time" className="block text-sm font-medium text-stone-700">
                  Check-in time
                </label>
                <input
                  id="check-in-time"
                  ref={checkInTimeRef}
                  type="datetime-local"
                  required
                  value={checkInTime}
                  onChange={(event) => setCheckInTime(event.target.value)}
                  className={fieldClass}
                />
                <button type="submit" disabled={dialogPending} className={`${buttonClass} mt-4`}>
                  {dialogPending ? 'Checking in…' : 'Confirm check-in'}
                </button>
              </form>
            ) : null}
          </div>
        ) : null}

        {dialogError ? <p className="mt-4 text-sm text-red-700">{dialogError}</p> : null}
      </dialog>
    </>
  );
}

function CustomerSummary({ customer }: { customer: LookupCustomer }) {
  if (!customer.exists) {
    return <p className="text-sm text-stone-700">No customer uses this number yet.</p>;
  }
  const times = customer.visitCount === 1 ? '1 time' : `${customer.visitCount} times`;
  return (
    <div className="space-y-1 text-sm text-stone-700">
      {customer.visitCount === 0 || customer.lastVisitAt == null ? (
        <p>This customer has not visited before.</p>
      ) : (
        <p>
          Visited {times}. Last visit <time dateTime={new Date(customer.lastVisitAt * 1000).toISOString()} suppressHydrationWarning>{formatWhen(customer.lastVisitAt)}</time>.
        </p>
      )}
      {customer.hasOpenVisit ? <p>This customer is already checked in.</p> : null}
    </div>
  );
}

function VisitSection({
  title,
  empty,
  visits,
  muted,
  checkoutFor,
  checkoutTime,
  rowError,
  busyId,
  onCheckoutTime,
  onStartCheckout,
  onCancelCheckout,
  onCheckOut,
  onUndo,
  removeFor,
  onStartRemove,
  onAdvanceRemove,
  onCancelRemove,
  onRemove,
}: {
  title: string;
  empty: string;
  visits: BoardVisit[];
  muted: boolean;
  checkoutFor: string | null;
  checkoutTime: string;
  rowError: { id: string; message: string } | null;
  busyId: string | null;
  onCheckoutTime: (value: string) => void;
  onStartCheckout: (id: string) => void;
  onCancelCheckout: () => void;
  onCheckOut: (event: FormEvent<HTMLFormElement>, id: string) => void;
  onUndo: (id: string) => void;
  removeFor: { id: string; step: 1 | 2 } | null;
  onStartRemove: (id: string) => void;
  onAdvanceRemove: (id: string) => void;
  onCancelRemove: () => void;
  onRemove: (id: string) => void;
}) {
  return (
    <section className="mt-8">
      <h2 className={`text-sm font-semibold uppercase tracking-[0.18em] ${muted ? 'text-stone-500' : 'text-stone-600'}`}>
        {title}
      </h2>
      {visits.length === 0 ? (
        <p className={`mt-3 text-sm ${muted ? 'text-stone-400' : 'text-stone-600'}`}>{empty}</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {visits.map((visit) => {
            const checkedOut = visit.checkedOutAt != null;
            const showCheckout = !muted && !checkedOut;
            return (
              <li
                key={visit.id}
                className={`rounded-2xl border px-4 py-3 ${muted ? 'border-stone-200 bg-stone-200/70 text-stone-500' : 'border-white/60 bg-white/80 text-stone-900 shadow-sm'}`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-medium">{visit.phone || 'Unknown number'}</p>
                    <p className={`text-sm ${muted ? 'text-stone-500' : 'text-stone-600'}`}>
                      Checked in <time dateTime={new Date(visit.checkedInAt * 1000).toISOString()} suppressHydrationWarning>{formatWhen(visit.checkedInAt)}</time>
                    </p>
                    {checkedOut ? (
                      <p className={`text-sm ${muted ? 'text-stone-500' : 'text-stone-800'}`}>
                        Stayed {formatStay(visit.checkedInAt, visit.checkedOutAt!)}
                      </p>
                    ) : null}
                    {muted && visit.checkedOutAt != null ? (
                      <p className="text-sm text-stone-500">
                        Checked out <time dateTime={new Date(visit.checkedOutAt * 1000).toISOString()} suppressHydrationWarning>{formatWhen(visit.checkedOutAt)}</time>
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {showCheckout && checkoutFor === visit.id ? (
                      <form onSubmit={(event) => onCheckOut(event, visit.id)} className="flex flex-wrap items-center gap-2">
                        <input
                          type="datetime-local"
                          required
                          aria-label="Checkout time"
                          value={checkoutTime}
                          onChange={(event) => onCheckoutTime(event.target.value)}
                          className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
                        />
                        <button type="submit" disabled={busyId === visit.id} className={buttonClass}>
                          {busyId === visit.id ? 'Saving…' : 'Confirm'}
                        </button>
                        <button type="button" onClick={onCancelCheckout} className={quietButtonClass}>
                          Cancel
                        </button>
                      </form>
                    ) : null}
                    {showCheckout && checkoutFor !== visit.id && removeFor?.id !== visit.id ? (
                      <>
                        <button type="button" onClick={() => onStartCheckout(visit.id)} className={quietButtonClass}>
                          Check out
                        </button>
                        <button type="button" onClick={() => onStartRemove(visit.id)} className={quietButtonClass}>
                          Remove
                        </button>
                      </>
                    ) : null}
                    {showCheckout && removeFor?.id === visit.id ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm text-stone-700">
                          {removeFor.step === 1 ? 'Remove this check-in?' : 'Confirm again to remove this check-in.'}
                        </p>
                        <button
                          type="button"
                          disabled={busyId === visit.id}
                          onClick={() => removeFor.step === 1 ? onAdvanceRemove(visit.id) : onRemove(visit.id)}
                          className={buttonClass}
                        >
                          {busyId === visit.id ? 'Removing…' : removeFor.step === 1 ? 'Confirm' : 'Confirm again'}
                        </button>
                        <button type="button" onClick={onCancelRemove} className={quietButtonClass}>
                          Cancel
                        </button>
                      </div>
                    ) : null}
                    {checkedOut && canUndo(visit.checkedOutAt!) ? (
                      <button type="button" disabled={busyId === visit.id} onClick={() => onUndo(visit.id)} className={quietButtonClass}>
                        {busyId === visit.id ? 'Undoing…' : 'Undo'}
                      </button>
                    ) : null}
                  </div>
                </div>
                {rowError?.id === visit.id ? <p className="mt-2 text-sm text-red-700">{rowError.message}</p> : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
