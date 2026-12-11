import { listVisits } from '@/actions/check-in';
import { requireAdmin } from '@/auth/require-admin';
import { AdminFrame } from './admin-frame';
import { CheckInBoard } from './check-in-board';

export const metadata = {
  title: 'Check-ins',
};

export default async function AdminPage() {
  await requireAdmin();
  const visits = await listVisits();

  return (
    <AdminFrame>
      <CheckInBoard visits={visits} />
    </AdminFrame>
  );
}
