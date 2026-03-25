import { notFound } from 'next/navigation';
import { requireOperateur } from '@/lib/auth/actions';
import { getAdminsList } from '@/lib/actions/operateur';
import { AdminsManager } from './admins-manager';

export default async function OperateurAdminsPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (token !== process.env.OPERATOR_ROUTE_SECRET) notFound();

  const user = await requireOperateur();
  if (!user) notFound();

  const admins = await getAdminsList();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-100">Gestion des Admins</h1>
      <AdminsManager admins={admins} token={token} />
    </div>
  );
}
