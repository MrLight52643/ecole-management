import { redirect } from 'next/navigation';
import { requireOperateur } from '@/lib/auth/actions';
import { getAdminsList } from '@/lib/actions/operateur';
import { AdminsManager } from '@/app/op/[token]/admins/admins-manager';

export default async function AdminOpAdminsPage() {
  const user = await requireOperateur();
  if (!user) redirect('/login');

  const admins = await getAdminsList();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Gestion des Admins</h1>
      <AdminsManager admins={admins} token="" />
    </div>
  );
}
