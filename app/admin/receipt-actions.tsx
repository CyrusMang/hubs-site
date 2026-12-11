'use client';

import { useState } from 'react';
import { quietButtonClass } from './ui';

export function ReceiptActions({ token, number }: { token: string; number: string }) {
  const [copied, setCopied] = useState(false);
  const path = `/r/${token}`;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <a href={path} target="_blank" rel="noreferrer" className="text-sm font-medium text-stone-900 underline">
        {number}
      </a>
      <button
        type="button"
        className={quietButtonClass}
        onClick={() => {
          const url = `${window.location.origin}${path}`;
          void navigator.clipboard.writeText(url).then(() => {
            setCopied(true);
          }).catch(() => {
            setCopied(false);
          });
        }}
      >
        {copied ? 'Copied' : 'Copy link'}
      </button>
    </div>
  );
}
