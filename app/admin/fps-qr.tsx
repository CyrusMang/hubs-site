'use client';

import { QRCodeSVG } from 'qrcode.react';
import { FPS_PHONE_PROXY } from '@/types/pricing';
import { fpsPayload } from '@/utils/fps-qr';
import { formatHkd } from '@/utils/money';

export function FpsQr({ amountCents }: { amountCents: number }) {
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    return null;
  }
  const payload = fpsPayload(amountCents);
  return (
    <figure className="mt-4 flex flex-col items-center rounded-2xl border border-stone-200 bg-white px-4 py-5">
      <QRCodeSVG
        value={payload}
        size={220}
        level="M"
        marginSize={4}
        title={`FPS payment QR for ${formatHkd(amountCents)}`}
      />
      <figcaption className="mt-3 max-w-xs text-center">
        <p className="text-2xl font-semibold text-stone-900">{formatHkd(amountCents)}</p>
        <p className="mt-2 text-sm leading-relaxed text-stone-600">
          FPS to {FPS_PHONE_PROXY}. This code includes the amount and has no bill number or bank clearing code. When it appears in the Hang Seng app, mark it as paid.
        </p>
      </figcaption>
    </figure>
  );
}
