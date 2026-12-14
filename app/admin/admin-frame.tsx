import Link from 'next/link';
import type { ReactNode } from 'react';
import { LogoutButton } from './logout-button';
import { navClass } from './ui';

export function AdminFrame({ children }: { children: ReactNode }) {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top,_#f5efe3_0%,_#efe6d6_42%,_#e8dcc8_100%)] text-stone-900">
      <div className="pointer-events-none absolute -left-24 top-16 h-64 w-64 rounded-full bg-amber-200/40 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-16 h-72 w-72 rounded-full bg-orange-300/30 blur-3xl" />
      <div className="relative mx-auto w-full max-w-4xl px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav className="flex flex-wrap gap-2">
            <Link href="/admin" className={navClass}>Check-ins</Link>
            <Link href="/admin/pricing" className={navClass}>Pricing</Link>
            <Link href="/admin/takings" className={navClass}>Takings</Link>
          </nav>
          <LogoutButton />
        </div>
        {children}
      </div>
    </main>
  );
}
