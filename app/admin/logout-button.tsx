import { redirect } from 'next/navigation';
import { logout } from '@/actions/auth';
import { quietButtonClass } from './ui';

export function LogoutButton() {
  async function logoutAndRedirect() {
    'use server';
    await logout();
    redirect('/admin/login');
  }

  return (
    <form action={logoutAndRedirect}>
      <button type="submit" className={quietButtonClass}>
        Log out
      </button>
    </form>
  );
}
