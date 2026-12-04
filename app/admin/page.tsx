import { redirect } from 'next/navigation';
import { logout } from '@/actions/auth';
import { requireAdmin } from '@/auth/require-admin';

export const metadata = {
  title: 'Admin',
};

export default async function AdminPage() {
  await requireAdmin();

  async function logoutAndRedirect() {
    'use server';
    await logout();
    redirect('/admin/login');
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top,_#f5efe3_0%,_#efe6d6_42%,_#e8dcc8_100%)] text-stone-900">
      <div className="pointer-events-none absolute -left-24 top-16 h-64 w-64 rounded-full bg-amber-200/40 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-16 h-72 w-72 rounded-full bg-orange-300/30 blur-3xl" />

      <header className="absolute top-0 right-0 z-10 p-4 sm:p-6">
        <form action={logoutAndRedirect}>
          <button
            type="submit"
            className="rounded-xl border border-stone-300 bg-white/80 px-4 py-2 text-sm font-medium text-stone-900 shadow-sm backdrop-blur-sm transition hover:bg-white"
          >
            Log out
          </button>
        </form>
      </header>

      <div className="flex min-h-screen items-center justify-center px-6">
        <p className="text-center text-xl font-medium tracking-tight sm:text-2xl">
          You are logged in admin panel
        </p>
      </div>
    </main>
  );
}
