import 'server-only';

import { redirect, unstable_rethrow } from 'next/navigation';
import { getSessionCookie } from '@/auth/session-cookie';
import type User from '@/models/user';

export const requireAdmin = async (): Promise<User> => {
  try {
    const { user } = await getSessionCookie();
    if (!user || !user.data.isAdmin) {
      redirect('/admin/login');
    }
    return user;
  } catch (error) {
    unstable_rethrow(error);
    redirect('/admin/login');
  }
};
