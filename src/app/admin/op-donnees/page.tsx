import { redirect } from 'next/navigation';
import { requireOperateur } from '@/lib/auth/actions';
import { getEntityCounts } from '@/lib/actions/operateur-donnees';
import { DonneesManager } from '@/app/op/[token]/donnees/donnees-manager';

export default async function AdminOpDonneesPage() {
  const user = await requireOperateur();
  if (!user) redirect('/login');

  const counts = await getEntityCounts();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Gestion des Données</h1>
      <DonneesManager counts={counts} basePath="/admin/op-donnees" />
    </div>
  );
}
