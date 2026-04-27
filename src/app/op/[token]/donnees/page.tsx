import { notFound } from 'next/navigation';
import { requireOperateur } from '@/lib/auth/actions';
import { getEntityCounts } from '@/lib/actions/operateur-donnees';
import { DonneesManager } from './donnees-manager';

export default async function OperateurDonneesPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (token !== process.env.OPERATOR_ROUTE_SECRET) notFound();

  const user = await requireOperateur();
  if (!user) notFound();

  const counts = await getEntityCounts();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Gestion des Donnees</h1>
      <DonneesManager counts={counts} basePath={`/op/${token}/donnees`} />
    </div>
  );
}
