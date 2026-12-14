'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { checkIn, lookupCustomer, previewCheckInHint, undoCheckOut } from '@/actions/check-in';
import { refundVisit, voidVisit } from '@/actions/billing';
import { ensureCustomer } from '@/actions/customer';
import { paymentMethodLabel } from '@/types/billing';
import type { CheckInView, LookupCustomer } from '@/types/check-in';
import { UNDO_WINDOW_SECONDS } from '@/types/check-in';
import { formatStayMinutes } from '@/utils/billing';
import { localDateTimeToUnix, toDateTimeLocalValue } from '@/utils/datetime-local';
import { formatHkDate, formatHkDateTime } from '@/utils/hk-time';
import { formatHkd } from '@/utils/money';
import { ReceiptActions } from './receipt-actions';
import { SettlementDialog } from './settlement-dialog';
import { buttonClass, fieldClass, quietButtonClass } from './ui';

function firstError(errors: { message: string }[] | undefined): string {
  return errors?.[0]?.message ?? 'Unknown error';
}

function canUndo(visit: CheckInView): boolean {
  if (visit.checkedOutAt == null || visit.voidedAt != null) {
    return false;
  }
  if (Math.floor(Date.now() / 1000) - visit.checkedOutAt > UNDO_WINDOW_SECONDS) {
    return false;
  }
  const status = visit.payment?.status;
  return status !== 'paid' && status !== 'refunded' && status !== 'void';
}

function sectionOf(visit: CheckInView): 'open' | 'unpaid' | 'closed' {
  if (visit.voidedAt != null) {
    return 'closed';
  }
  if (visit.checkedOutAt == null) {
    return 'open';
  }
  if (visit.payment?.status === 'unpaid' && !visit.billing?.chargeSkipped) {
    return 'unpaid';
  }
  return 'closed';
}

export function CheckInBoard({ visits: initialVisits }: { visits: CheckInView[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const checkInTimeRef = useRef<HTMLInputElement>(null);
  const [visits, setVisits] = useState(initialVisits);
  const [query, setQuery] = useState('');
  const [phone, setPhone] = useState('+852');
  const [customer, setCustomer] = useState<LookupCustomer | null>(null);
  const [createChecked, setCreateChecked] = useState(false);
  const [showTime, setShowTime] = useState(false);
  const [checkInTime, setCheckInTime] = useState(toDateTimeLocalValue);
  const [manualSkip, setManualSkip] = useState(false);
  const [skipRemark, setSkipRemark] = useState('');
  const [dialogError, setDialogError] = useState('');
  const [dialogPending, setDialogPending] = useState(false);
  const [settlement, setSettlement] = useState<{ id: string; mode: 'checkout' | 'payment' } | null>(null);
  const [voidFor, setVoidFor] = useState<{ id: string; step: 1 | 2 } | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [refundFor, setRefundFor] = useState<string | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [rowError, setRowError] = useState<{ id: string; message: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const needle = query.replace(/\D/g, '');
  const matches = (visitPhone: string) => needle === '' || visitPhone.replace(/\D/g, '').includes(needle);
  const visible = visits.filter((visit) => matches(visit.phone));
  const openVisits = visible.filter((visit) => sectionOf(visit) === 'open').sort((a, b) => b.checkedInAt - a.checkedInAt);
  const unpaidVisits = visible.filter((visit) => sectionOf(visit) === 'unpaid').sort((a, b) => (b.checkedOutAt ?? 0) - (a.checkedOutAt ?? 0));
  const closedVisits = visible.filter((visit) => sectionOf(visit) === 'closed').sort((a, b) => (b.checkedOutAt ?? b.voidedAt ?? 0) - (a.checkedOutAt ?? a.voidedAt ?? 0));
  const settlementVisit = settlement ? visits.find((visit) => visit.id === settlement.id) ?? null : null;

  function replaceVisit(next: CheckInView) {
    setVisits((current) => {
      const exists = current.some((visit) => visit.id === next.id);
      if (!exists) {
        return [next, ...current];
      }
      return current.map((visit) => visit.id === next.id ? next : visit);
    });
  }

  function resetDialog() {
    setPhone('+852');
    setCustomer(null);
    setCreateChecked(false);
    setShowTime(false);
    setCheckInTime(toDateTimeLocalValue());
    setManualSkip(false);
    setSkipRemark('');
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

  useEffect(() => {
    if (!showTime || !customer?.userId) {
      return;
    }
    const checkedInAt = localDateTimeToUnix(checkInTime);
    if (checkedInAt == null) {
      return;
    }
    let ignore = false;
    const timer = window.setTimeout(() => {
      void previewCheckInHint({ userId: customer.userId!, checkedInAt }).then((result) => {
        if (ignore || !result.success) {
          return;
        }
        setCustomer((current) => current && current.userId === customer.userId ? {
          ...current,
          chargeHint: result.chargeHint,
          chargeHintTone: result.chargeHintTone,
          weekVisitDates: result.weekVisitDates,
        } : current);
      });
    }, 200);
    return () => {
      ignore = true;
      window.clearTimeout(timer);
    };
  }, [showTime, checkInTime, customer?.userId]);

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

  async function onCreateCustomer() {
    setDialogPending(true);
    setDialogError('');
    const created = await ensureCustomer(phone);
    if (!created.success) {
      setDialogPending(false);
      setDialogError(firstError(created.errors));
      return;
    }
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
      manualSkip,
      skipRemark,
    });
    setDialogPending(false);
    if (!result.success) {
      setDialogError(firstError(result.errors));
      return;
    }
    replaceVisit(result.visit);
    dialogRef.current?.close();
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
    replaceVisit(result.visit);
  }

  async function onVoid(id: string) {
    if (voidReason.trim().length === 0) {
      setRowError({ id, message: 'Enter a reason' });
      return;
    }
    setBusyId(id);
    setRowError(null);
    const result = await voidVisit({ id, reason: voidReason });
    setBusyId(null);
    if (!result.success) {
      setRowError({ id, message: firstError(result.errors) });
      return;
    }
    replaceVisit(result.visit);
    setVoidFor(null);
    setVoidReason('');
  }

  async function onRefund(id: string) {
    if (refundReason.trim().length === 0) {
      setRowError({ id, message: 'Enter a reason' });
      return;
    }
    setBusyId(id);
    setRowError(null);
    const result = await refundVisit({ id, reason: refundReason });
    setBusyId(null);
    if (!result.success) {
      setRowError({ id, message: firstError(result.errors) });
      return;
    }
    replaceVisit(result.visit);
    setRefundFor(null);
    setRefundReason('');
  }

  const canCheckIn = customer != null && !customer.hasOpenVisit && (customer.exists || createChecked);

  return (
    <>
      <div className="mt-6">
        <button type="button" onClick={openDialog} className={buttonClass}>New check-in</button>
      </div>

      <label className="mt-6 block text-sm font-medium text-stone-700">
        Search by phone number
        <input value={query} onChange={(event) => setQuery(event.target.value)} type="search" placeholder="Phone number" className={fieldClass} />
      </label>

      <VisitSection
        title="Checked in"
        empty={needle ? 'No matching visits' : 'No one is checked in'}
        visits={openVisits}
        rowError={rowError}
        renderActions={(visit) => (
          <>
            {voidFor?.id === visit.id ? (
              <VoidControls
                step={voidFor.step}
                reason={voidReason}
                busy={busyId === visit.id}
                onReason={setVoidReason}
                onAdvance={() => setVoidFor({ id: visit.id, step: 2 })}
                onConfirm={() => void onVoid(visit.id)}
                onCancel={() => { setVoidFor(null); setVoidReason(''); }}
              />
            ) : (
              <>
                <button type="button" className={quietButtonClass} onClick={() => { setSettlement({ id: visit.id, mode: 'checkout' }); setVoidFor(null); }}>Check out</button>
                <button type="button" className={quietButtonClass} onClick={() => { setVoidFor({ id: visit.id, step: 1 }); setVoidReason(''); setRowError(null); }}>Void</button>
              </>
            )}
          </>
        )}
      />

      <VisitSection
        title="Unpaid"
        empty={needle ? 'No matching unpaid visits' : 'No unpaid visits'}
        visits={unpaidVisits}
        rowError={rowError}
        renderActions={(visit) => (
          <>
            <button type="button" className={buttonClass} onClick={() => setSettlement({ id: visit.id, mode: 'payment' })}>Record payment</button>
            {canUndo(visit) ? <button type="button" className={quietButtonClass} disabled={busyId === visit.id} onClick={() => void onUndo(visit.id)}>{busyId === visit.id ? 'Undoing…' : 'Undo'}</button> : null}
            {voidFor?.id === visit.id ? (
              <VoidControls
                step={voidFor.step}
                reason={voidReason}
                busy={busyId === visit.id}
                onReason={setVoidReason}
                onAdvance={() => setVoidFor({ id: visit.id, step: 2 })}
                onConfirm={() => void onVoid(visit.id)}
                onCancel={() => { setVoidFor(null); setVoidReason(''); }}
              />
            ) : (
              <button type="button" className={quietButtonClass} onClick={() => { setVoidFor({ id: visit.id, step: 1 }); setVoidReason(''); }}>Void</button>
            )}
          </>
        )}
      />

      <VisitSection
        title="Checked out"
        empty={needle ? 'No matching visits' : 'No checkouts yet'}
        visits={closedVisits}
        muted
        rowError={rowError}
        renderActions={(visit) => (
          <>
            {visit.receipt ? <ReceiptActions token={visit.receipt.publicToken} number={visit.receipt.number} /> : null}
            {canUndo(visit) ? (
              <button
                type="button"
                className={quietButtonClass}
                disabled={busyId === visit.id}
                onClick={() => {
                  if (visit.receipt && !window.confirm('Undo this check-out? The receipt link will stop working.')) {
                    return;
                  }
                  void onUndo(visit.id);
                }}
              >
                {busyId === visit.id ? 'Undoing…' : 'Undo'}
              </button>
            ) : null}
            {visit.payment?.status === 'paid' && !visit.voidedAt ? (
              refundFor === visit.id ? (
                <div className="flex flex-wrap items-center gap-2">
                  <input aria-label="Refund reason" value={refundReason} onChange={(event) => setRefundReason(event.target.value)} placeholder="Refund reason" className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm" />
                  <button type="button" className={buttonClass} disabled={busyId === visit.id} onClick={() => void onRefund(visit.id)}>{busyId === visit.id ? 'Saving…' : 'Confirm refund'}</button>
                  <button type="button" className={quietButtonClass} onClick={() => setRefundFor(null)}>Cancel</button>
                </div>
              ) : (
                <button type="button" className={quietButtonClass} onClick={() => { setRefundFor(visit.id); setRefundReason(''); setVoidFor(null); }}>Refund</button>
              )
            ) : null}
            {!visit.voidedAt && voidFor?.id === visit.id ? (
              <VoidControls
                step={voidFor.step}
                reason={voidReason}
                busy={busyId === visit.id}
                onReason={setVoidReason}
                onAdvance={() => setVoidFor({ id: visit.id, step: 2 })}
                onConfirm={() => void onVoid(visit.id)}
                onCancel={() => { setVoidFor(null); setVoidReason(''); }}
              />
            ) : null}
            {!visit.voidedAt && voidFor?.id !== visit.id ? (
              <button type="button" className={quietButtonClass} onClick={() => { setVoidFor({ id: visit.id, step: 1 }); setVoidReason(''); setRefundFor(null); }}>Void</button>
            ) : null}
          </>
        )}
      />

      {settlement && settlementVisit ? (
        <SettlementDialog
          visit={settlementVisit}
          mode={settlement.mode}
          onClose={() => setSettlement(null)}
          onVisit={replaceVisit}
        />
      ) : null}

      <dialog ref={dialogRef} onClose={resetDialog} className="w-[calc(100%-2rem)] max-w-md rounded-3xl border border-stone-200 bg-white p-6 text-stone-900 shadow-[0_20px_60px_rgba(120,84,28,0.18)] backdrop:bg-stone-900/40">
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-lg font-semibold">New check-in</h2>
          <button type="button" className={quietButtonClass} onClick={() => dialogRef.current?.close()}>Close</button>
        </div>
        <form onSubmit={onLookup} className="mt-5">
          <label htmlFor="check-in-phone" className="block text-sm font-medium text-stone-700">Phone</label>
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
              <div className="space-y-3">
                <label className="flex items-start gap-2 text-sm text-stone-800">
                  <input type="checkbox" checked={createChecked} onChange={(event) => { setCreateChecked(event.target.checked); if (!event.target.checked) setShowTime(false); }} className="mt-0.5" />
                  Create one with the number
                </label>
                <button type="button" className={quietButtonClass} disabled={dialogPending} onClick={() => void onCreateCustomer()}>
                  Create customer for a month pass
                </button>
              </div>
            ) : null}
            {!customer.hasOpenVisit && !showTime ? (
              <button type="button" className={buttonClass} disabled={!canCheckIn} onClick={() => { setCheckInTime(toDateTimeLocalValue()); setShowTime(true); setDialogError(''); }}>
                Check in
              </button>
            ) : null}
            {canCheckIn && showTime ? (
              <form onSubmit={onCheckIn} className="space-y-4">
                <label htmlFor="check-in-time" className="block text-sm font-medium text-stone-700">
                  Check-in time
                  <input id="check-in-time" ref={checkInTimeRef} type="datetime-local" required value={checkInTime} onChange={(event) => setCheckInTime(event.target.value)} className={fieldClass} />
                </label>
                <label className="flex items-start gap-2 text-sm text-stone-800">
                  <input type="checkbox" checked={manualSkip} onChange={(event) => setManualSkip(event.target.checked)} className="mt-0.5" />
                  Skip the charge for this visit
                </label>
                {manualSkip ? (
                  <label className="block text-sm font-medium text-stone-700">
                    Remark
                    <input value={skipRemark} onChange={(event) => setSkipRemark(event.target.value)} className={fieldClass} />
                  </label>
                ) : null}
                <button type="submit" disabled={dialogPending} className={buttonClass}>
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
    <div className="space-y-2 text-sm text-stone-700">
      {customer.visitCount === 0 || customer.lastVisitAt == null ? (
        <p>This customer has not visited before.</p>
      ) : (
        <p>Visited {times}. Last visit <time dateTime={new Date(customer.lastVisitAt * 1000).toISOString()}>{formatHkDateTime(customer.lastVisitAt)}</time>.</p>
      )}
      {customer.hasOpenVisit ? <p>This customer is already checked in.</p> : null}
      {customer.monthPass ? (
        <p>{customer.monthPass.typeLabel} {customer.monthPass.enabled ? `until ${customer.monthPass.endDate}` : 'is turned off'}.</p>
      ) : (
        <p>No month pass.</p>
      )}
      {customer.userId ? <Link href={`/admin/customers/${customer.userId}`} className="inline-block font-medium text-stone-900 underline">Month pass settings</Link> : null}
      {customer.weekVisitDates.length > 0 ? (
        <p>This week: {customer.weekVisitDates.map((date) => formatHkDate(date)).join(', ')}.</p>
      ) : null}
      <ChargeHint hint={customer.chargeHint} tone={customer.chargeHintTone} />
    </div>
  );
}

function ChargeHint({ hint, tone }: { hint: string | null; tone: 'ok' | 'warn' | null }) {
  if (!hint) {
    return null;
  }
  const color = tone === 'warn' ? 'text-amber-800' : 'text-emerald-800';
  return <p className={`text-sm ${color}`}>{hint}</p>;
}

function VisitSection({
  title,
  empty,
  visits,
  muted = false,
  rowError,
  renderActions,
}: {
  title: string;
  empty: string;
  visits: CheckInView[];
  muted?: boolean;
  rowError: { id: string; message: string } | null;
  renderActions: (visit: CheckInView) => ReactNode;
}) {
  return (
    <section className="mt-8">
      <h2 className={`text-sm font-semibold uppercase tracking-[0.18em] ${muted ? 'text-stone-500' : 'text-stone-600'}`}>{title}</h2>
      {visits.length === 0 ? (
        <p className={`mt-3 text-sm ${muted ? 'text-stone-400' : 'text-stone-600'}`}>{empty}</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {visits.map((visit) => (
            <li key={visit.id} className={`rounded-2xl border px-4 py-3 ${muted ? 'border-stone-200 bg-stone-200/70 text-stone-600' : 'border-white/60 bg-white/80 text-stone-900 shadow-sm'}`}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1 text-sm">
                  <p className="font-medium">{visit.phone || 'Unknown number'}</p>
                  <p>Checked in <time dateTime={new Date(visit.checkedInAt * 1000).toISOString()}>{formatHkDateTime(visit.checkedInAt)}</time></p>
                  {visit.checkedOutAt != null ? (
                    <p>Checked out <time dateTime={new Date(visit.checkedOutAt * 1000).toISOString()}>{formatHkDateTime(visit.checkedOutAt)}</time> · stayed {visit.billing ? formatStayMinutes(visit.billing.durationMinutes) : formatStayMinutes(Math.floor((visit.checkedOutAt - visit.checkedInAt) / 60))}</p>
                  ) : null}
                  {visit.checkedOutAt == null && visit.monthPass?.enabled ? <p>{visit.monthPass.typeLabel} until {visit.monthPass.endDate}</p> : null}
                  {visit.checkedOutAt == null && visit.manualSkipRemark ? <p>Skip requested: {visit.manualSkipRemark}</p> : null}
                  <ChargeHint hint={visit.checkedOutAt == null ? visit.chargeHint : null} tone={visit.chargeHintTone} />
                  <BillingLine visit={visit} />
                </div>
                <div className="flex flex-wrap items-center gap-2">{renderActions(visit)}</div>
              </div>
              {rowError?.id === visit.id ? <p className="mt-2 text-sm text-red-700">{rowError.message}</p> : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function BillingLine({ visit }: { visit: CheckInView }) {
  if (visit.voidedAt != null) {
    return <p>Voided{visit.voidReason ? `: ${visit.voidReason}` : ''}</p>;
  }
  if (!visit.billing) {
    return visit.checkedOutAt != null ? <p>Earlier visit (no bill)</p> : null;
  }
  if (visit.billing.chargeSkipped) {
    return <p>No charge{visit.billing.skipReason ? ` · ${visit.billing.skipReason}` : ''}</p>;
  }
  const status = visit.payment?.status;
  return (
    <p>
      {formatHkd(visit.billing.amountDueCents)}
      {visit.billing.passApplied === 'day' ? ' · Day pass' : visit.billing.passApplied === 'hour' ? ' · Hour pass' : ''}
      {status === 'paid' ? ` · Paid ${formatHkd(visit.billing.amountPaidCents)} · ${paymentMethodLabel(visit.payment?.method)}` : null}
      {status === 'unpaid' ? ' · Unpaid' : null}
      {status === 'refunded' ? ` · Refunded${visit.payment?.refundReason ? `: ${visit.payment.refundReason}` : ''}` : null}
      {visit.billing.amountOverrideReason ? ` · Amount changed: ${visit.billing.amountOverrideReason}` : ''}
    </p>
  );
}

function VoidControls({
  step,
  reason,
  busy,
  onReason,
  onAdvance,
  onConfirm,
  onCancel,
}: {
  step: 1 | 2;
  reason: string;
  busy: boolean;
  onReason: (value: string) => void;
  onAdvance: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <p className="text-sm text-stone-700">{step === 1 ? 'Void this visit? The record is kept.' : 'Confirm again to void this visit.'}</p>
      {step === 2 ? <input aria-label="Void reason" value={reason} onChange={(event) => onReason(event.target.value)} placeholder="Reason" className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm" /> : null}
      <button type="button" className={buttonClass} disabled={busy} onClick={step === 1 ? onAdvance : onConfirm}>
        {busy ? 'Voiding…' : step === 1 ? 'Confirm' : 'Confirm again'}
      </button>
      <button type="button" className={quietButtonClass} onClick={onCancel}>Cancel</button>
    </div>
  );
}
