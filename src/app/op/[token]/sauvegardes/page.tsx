import { notFound } from 'next/navigation';
import { requireOperateur } from '@/lib/auth/actions';
import { listBackups } from '@/lib/actions/operateur-backups';
import { BackupsManager } from './backups-manager';

export default async function OperateurSauvegardesPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (token !== process.env.OPERATOR_ROUTE_SECRET) notFound();

  const user = await requireOperateur();
  if (!user) notFound();

  const backups = await listBackups();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-100">Sauvegardes</h1>
      <BackupsManager backups={backups} />
    </div>
  );
}
