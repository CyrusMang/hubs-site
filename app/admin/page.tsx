import { redirect } from 'next/navigation';
import { logout } from '@/actions/auth';
import { listVisits } from '@/actions/check-in';
import { requireAdmin } from '@/auth/require-admin';
import { CheckInBoard } from './check-in-board';

export const metadata = {
  title: 'Check-ins',
};

export default async function AdminPage() {
  await requireAdmin();
  const visits = await listVisits();

  async function logoutAndRedirect() {
    'use server';
    await logout();
    redirect('/admin/login');
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top,_#f5efe3_0%,_#efe6d6_42%,_#e8dcc8_100%)] text-stone-900">
      <div className="pointer-events-none absolute -left-24 top-16 h-64 w-64 rounded-full bg-amber-200/40 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-16 h-72 w-72 rounded-full bg-orange-300/30 blur-3xl" />

      <div className="relative mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
        <CheckInBoard
          visits={visits}
          logoutButton={(
            <form action={logoutAndRedirect}>
              <button
                type="submit"
                className="rounded-xl border border-stone-300 bg-white/80 px-4 py-2 text-sm font-medium text-stone-900 shadow-sm backdrop-blur-sm transition hover:bg-white"
              >
                Log out
              </button>
            </form>
          )}
        />
      </div>
    </main>
  );
}
