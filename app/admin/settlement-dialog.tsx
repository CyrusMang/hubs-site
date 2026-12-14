'use client';

import { useEffect, useRef, useState } from 'react';
import { checkOut, confirmPayment, previewCheckoutCharge, updateUnpaidAmount } from '@/actions/billing';
import type { PaymentMethod } from '@/types/billing';
import { paymentMethodLabel } from '@/types/billing';
import type { ChargePreview, CheckInView } from '@/types/check-in';
import { formatStayMinutes } from '@/utils/billing';
import { localDateTimeToUnix, toDateTimeLocalValue } from '@/utils/datetime-local';
import { formatHkDateTime } from '@/utils/hk-time';
import { centsToDollarInput, formatHkd, parseDollarToCents } from '@/utils/money';
import { FpsQr } from './fps-qr';
import { ReceiptActions } from './receipt-actions';
import { buttonClass, fieldClass, quietButtonClass } from './ui';

const methods: PaymentMethod[] = ['fps', 'octopus', 'cash', 'other'];

function firstError(errors: { message: string }[] | undefined): string {
  return errors?.[0]?.message ?? 'Unknown error';
}

export function SettlementDialog({
  visit,
  mode,
  onClose,
  onVisit,
}: {
  visit: CheckInView;
  mode: 'checkout' | 'payment';
  onClose: () => void;
  onVisit: (visit: CheckInView) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const amountDirty = useRef(mode === 'payment');
  const receivedDirty = useRef(false);
  const [workingMode, setWorkingMode] = useState(mode);
  const [phase, setPhase] = useState<'edit' | 'receipt'>(visit.receipt && mode === 'payment' ? 'edit' : 'edit');
  const [checkoutTime, setCheckoutTime] = useState(toDateTimeLocalValue);
  const [preview, setPreview] = useState<ChargePreview | null>(null);
  const [previewKey, setPreviewKey] = useState('');
  const [previewError, setPreviewError] = useState('');
  const [amountInput, setAmountInput] = useState(visit.billing ? centsToDollarInput(visit.billing.amountDueCents) : '');
  const [overrideReason, setOverrideReason] = useState(visit.billing?.amountOverrideReason ?? '');
  const [manualSkip, setManualSkip] = useState(Boolean(visit.manualSkipRemark));
  const [skipRemark, setSkipRemark] = useState(visit.manualSkipRemark ?? '');
  const [method, setMethod] = useState<PaymentMethod>('fps');
  const [receivedInput, setReceivedInput] = useState(visit.billing ? centsToDollarInput(visit.billing.amountDueCents) : '');
  const [paymentNote, setPaymentNote] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [receiptVisit, setReceiptVisit] = useState<CheckInView | null>(null);

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  const requestKey = `${checkoutTime}|${manualSkip ? '1' : '0'}|${skipRemark}`;

  const checkedOutAt = workingMode === 'checkout' ? localDateTimeToUnix(checkoutTime) : null;
  const timeInvalid = workingMode === 'checkout' && checkedOutAt == null;

  useEffect(() => {
    if (workingMode !== 'checkout' || checkedOutAt == null) {
      return;
    }
    let ignore = false;
    const timer = window.setTimeout(() => {
      void previewCheckoutCharge({
        id: visit.id,
        checkedOutAt,
        manualSkip,
        skipRemark,
      }).then((result) => {
        if (ignore) {
          return;
        }
        if (!result.success) {
          setPreview(null);
          setPreviewKey('');
          setPreviewError(firstError(result.errors));
          return;
        }
        setPreview(result.preview);
        setPreviewKey(`${checkoutTime}|${manualSkip ? '1' : '0'}|${skipRemark}`);
        setPreviewError('');
        if (!amountDirty.current) {
          const nextAmount = centsToDollarInput(result.preview.suggestedAmountCents);
          setAmountInput(nextAmount);
          if (!receivedDirty.current) {
            setReceivedInput(nextAmount);
          }
        }
      });
    }, 200);
    return () => {
      ignore = true;
      window.clearTimeout(timer);
    };
  }, [workingMode, checkedOutAt, checkoutTime, manualSkip, skipRemark, visit.id]);

  const shownPreview = timeInvalid ? null : preview;
  const shownPreviewError = timeInvalid ? 'Enter a valid time' : previewError;
  const monthPassSkip = workingMode === 'checkout' && !manualSkip && shownPreview?.passApplied === 'month_pass_skip';
  const skipping = workingMode === 'checkout' && (manualSkip || monthPassSkip);
  const dueCents = skipping ? 0 : parseDollarToCents(amountInput);
  const suggestedCents = workingMode === 'checkout' ? shownPreview?.suggestedAmountCents ?? null : visit.billing?.suggestedAmountCents ?? null;
  const amountChanged = dueCents != null && suggestedCents != null && dueCents !== suggestedCents;
  const receivedCents = parseDollarToCents(receivedInput);
  const previewReady = workingMode !== 'checkout' || (!timeInvalid && shownPreview != null && previewKey === requestKey && shownPreviewError === '');
  const storedDue = visit.billing?.amountDueCents ?? null;

  function applyAmount(value: string) {
    amountDirty.current = true;
    setAmountInput(value);
    if (!receivedDirty.current) {
      setReceivedInput(value);
    }
  }

  async function payVisit(current: CheckInView): Promise<CheckInView | null> {
    const due = parseDollarToCents(amountInput);
    const received = parseDollarToCents(receivedInput);
    if (due == null || due <= 0 || received == null || received <= 0) {
      setError('Enter the amount to charge and the amount received');
      return null;
    }
    let payable = current;
    if (payable.billing && due !== payable.billing.amountDueCents) {
      if (due !== payable.billing.suggestedAmountCents && overrideReason.trim().length === 0) {
        setError('Enter a reason for the different amount');
        return null;
      }
      const adjusted = await updateUnpaidAmount({
        id: payable.id,
        amountDueCents: due,
        reason: overrideReason,
      });
      if (!adjusted.success) {
        setError(firstError(adjusted.errors));
        return null;
      }
      payable = adjusted.visit;
      onVisit(adjusted.visit);
    }
    if (received !== due && paymentNote.trim().length === 0) {
      setError('Enter a note when the amount received differs from the amount due');
      return null;
    }
    const paid = await confirmPayment({
      id: payable.id,
      method,
      amountPaidCents: received,
      note: paymentNote,
    });
    if (!paid.success) {
      setError(firstError(paid.errors));
      setWorkingMode('payment');
      return null;
    }
    onVisit(paid.visit);
    return paid.visit;
  }

  async function onCheckOut(markPaid: boolean) {
    const checkedOutAt = localDateTimeToUnix(checkoutTime);
    if (checkedOutAt == null) {
      setError('Enter a valid time');
      return;
    }
    if (manualSkip && skipRemark.trim().length === 0) {
      setError('Enter a remark to skip the charge');
      return;
    }
    if (!skipping && (dueCents == null || dueCents <= 0)) {
      setError('Enter an amount, or skip the charge with a remark');
      return;
    }
    if (!skipping && amountChanged && overrideReason.trim().length === 0) {
      setError('Enter a reason for the different amount');
      return;
    }
    if (markPaid && (receivedCents == null || receivedCents <= 0)) {
      setError('Enter the amount received');
      return;
    }
    if (markPaid && receivedCents !== dueCents && paymentNote.trim().length === 0) {
      setError('Enter a note when the amount received differs from the amount due');
      return;
    }
    setPending(true);
    setError('');
    const result = await checkOut({
      id: visit.id,
      checkedOutAt,
      amountDueCents: skipping ? 0 : dueCents ?? 0,
      amountOverrideReason: overrideReason,
      manualSkip,
      skipRemark,
    });
    if (!result.success) {
      setPending(false);
      setError(firstError(result.errors));
      return;
    }
    onVisit(result.visit);
    if (!markPaid || result.visit.billing?.chargeSkipped) {
      setPending(false);
      if (result.visit.receipt) {
        setReceiptVisit(result.visit);
        setPhase('receipt');
        return;
      }
      dialogRef.current?.close();
      return;
    }
    const paid = await payVisit(result.visit);
    setPending(false);
    if (!paid) {
      setWorkingMode('payment');
      return;
    }
    setReceiptVisit(paid);
    setPhase('receipt');
  }

  async function onMarkPaid() {
    if (storedDue != null && dueCents !== storedDue && amountChanged && overrideReason.trim().length === 0) {
      setError('Enter a reason for the different amount');
      return;
    }
    setPending(true);
    setError('');
    const paid = await payVisit(visit);
    setPending(false);
    if (!paid) {
      return;
    }
    setReceiptVisit(paid);
    setPhase('receipt');
  }

  const title = phase === 'receipt' ? 'Receipt' : workingMode === 'checkout' ? 'Check out' : 'Record payment';

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      className="w-[calc(100%-2rem)] max-h-[calc(100vh-2rem)] max-w-lg overflow-y-auto rounded-3xl border border-stone-200 bg-white p-6 text-stone-900 shadow-[0_20px_60px_rgba(120,84,28,0.18)] backdrop:bg-stone-900/40"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="mt-1 text-sm text-stone-600">{visit.phone || 'Unknown number'}</p>
        </div>
        <button type="button" className={quietButtonClass} onClick={() => dialogRef.current?.close()}>Close</button>
      </div>

      {phase === 'receipt' && receiptVisit?.receipt ? (
        <div className="mt-5 space-y-3">
          <p className="text-sm text-stone-700">
            {receiptVisit.billing?.chargeSkipped ? 'No charge recorded.' : `${formatHkd(receiptVisit.billing?.amountPaidCents ?? 0)} received by ${paymentMethodLabel(receiptVisit.payment?.method)}.`}
          </p>
          <ReceiptActions token={receiptVisit.receipt.publicToken} number={receiptVisit.receipt.number} />
          <p className="text-sm text-stone-600">Copy the link and send it to the guest. Nothing is sent automatically.</p>
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          <p className="text-sm text-stone-600">
            Checked in <time dateTime={new Date(visit.checkedInAt * 1000).toISOString()}>{formatHkDateTime(visit.checkedInAt)}</time>
            {visit.checkedOutAt != null ? <> · out <time dateTime={new Date(visit.checkedOutAt * 1000).toISOString()}>{formatHkDateTime(visit.checkedOutAt)}</time></> : null}
          </p>

          {workingMode === 'checkout' ? (
            <label className="block text-sm font-medium text-stone-700">
              Check-out time
              <input
                type="datetime-local"
                required
                value={checkoutTime}
                onChange={(event) => {
                  setCheckoutTime(event.target.value);
                  setError('');
                }}
                className={fieldClass}
              />
            </label>
          ) : null}

          {workingMode === 'checkout' && !previewReady ? <p className="text-sm text-stone-500">Calculating the charge…</p> : null}
          {shownPreviewError ? <p className="text-sm text-red-700">{shownPreviewError}</p> : null}

          {workingMode === 'checkout' && previewReady && shownPreview ? (
            <div className="rounded-2xl bg-stone-50 px-4 py-3 text-sm text-stone-800">
              <p>Stayed {shownPreview.stayLabel}.</p>
              <p className="mt-1">{shownPreview.summary}</p>
              <p className="mt-1 text-stone-600">
                {formatHkd(shownPreview.hourPassPriceCents)} per hour, {shownPreview.graceMinutes} minutes of grace, minimum {shownPreview.minimumBillableHours} {shownPreview.minimumBillableHours === 1 ? 'hour' : 'hours'}. Day pass {formatHkd(shownPreview.dayPassPriceCents)}.
              </p>
              {shownPreview.reason ? <p className={`mt-2 ${shownPreview.chargeSkipped ? 'text-emerald-800' : 'text-amber-800'}`}>{shownPreview.reason}</p> : null}
              <p className="mt-2 text-2xl font-semibold">{skipping ? 'No charge' : formatHkd(shownPreview.suggestedAmountCents)}</p>
              {skipping && shownPreview.suggestedAmountCents > 0 ? (
                <p className="mt-1 text-stone-600">Usual rate for this stay: {formatHkd(shownPreview.suggestedAmountCents)}.</p>
              ) : null}
            </div>
          ) : null}

          {workingMode === 'payment' && visit.billing ? (
            <div className="rounded-2xl bg-stone-50 px-4 py-3 text-sm text-stone-800">
              <p>Stayed {formatStayMinutes(visit.billing.durationMinutes)}.</p>
              <p className="mt-1">Suggested {formatHkd(visit.billing.suggestedAmountCents)}. Due {formatHkd(visit.billing.amountDueCents)}.</p>
              {visit.billing.amountOverrideReason ? <p className="mt-1">Amount changed: {visit.billing.amountOverrideReason}</p> : null}
            </div>
          ) : null}

          {workingMode === 'checkout' && previewReady && !monthPassSkip ? (
            <label className="flex items-start gap-2 text-sm text-stone-800">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={manualSkip}
                onChange={(event) => {
                  setManualSkip(event.target.checked);
                  setError('');
                }}
              />
              Skip this charge
            </label>
          ) : null}

          {manualSkip && workingMode === 'checkout' ? (
            <label className="block text-sm font-medium text-stone-700">
              Remark
              <input value={skipRemark} onChange={(event) => setSkipRemark(event.target.value)} className={fieldClass} />
            </label>
          ) : null}

          {!skipping ? (
            <>
              <label className="block text-sm font-medium text-stone-700">
                Amount to charge
                <input
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(event) => {
                    applyAmount(event.target.value);
                    setError('');
                  }}
                  className={fieldClass}
                />
              </label>
              {amountChanged ? (
                <label className="block text-sm font-medium text-stone-700">
                  Reason for the different amount
                  <input value={overrideReason} onChange={(event) => setOverrideReason(event.target.value)} className={fieldClass} />
                </label>
              ) : null}
              <fieldset>
                <legend className="text-sm font-medium text-stone-700">Payment method</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {methods.map((item) => (
                    <label key={item} className="flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm">
                      <input type="radio" name="payment-method" checked={method === item} onChange={() => setMethod(item)} />
                      {paymentMethodLabel(item)}
                    </label>
                  ))}
                </div>
              </fieldset>
              {method === 'fps' && dueCents != null && dueCents > 0 ? <FpsQr amountCents={dueCents} /> : null}
              {method === 'octopus' ? <p className="text-sm text-stone-600">Type this amount into the Octopus reader. The reader adds its own fee.</p> : null}
              <label className="block text-sm font-medium text-stone-700">
                Amount received
                <input
                  inputMode="decimal"
                  value={receivedInput}
                  onChange={(event) => {
                    receivedDirty.current = true;
                    setReceivedInput(event.target.value);
                  }}
                  className={fieldClass}
                />
              </label>
              <label className="block text-sm font-medium text-stone-700">
                Payment note
                <input value={paymentNote} onChange={(event) => setPaymentNote(event.target.value)} className={fieldClass} />
              </label>
            </>
          ) : null}

          {error ? <p className="text-sm text-red-700">{error}</p> : null}

          <div className="flex flex-wrap gap-2">
            {workingMode === 'checkout' ? (
              <>
                <button type="button" className={buttonClass} disabled={pending || !previewReady} onClick={() => void onCheckOut(false)}>
                  {pending ? 'Saving…' : skipping ? 'Check out, no charge' : 'Check out, pay later'}
                </button>
                {!skipping ? (
                  <button type="button" className={buttonClass} disabled={pending || !previewReady} onClick={() => void onCheckOut(true)}>
                    {pending ? 'Saving…' : 'Check out and mark paid'}
                  </button>
                ) : null}
              </>
            ) : (
              <button type="button" className={buttonClass} disabled={pending} onClick={() => void onMarkPaid()}>
                {pending ? 'Saving…' : 'Mark as paid'}
              </button>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
