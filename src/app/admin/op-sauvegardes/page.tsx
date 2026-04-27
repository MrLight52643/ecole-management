import { redirect } from 'next/navigation';
import { requireOperateur } from '@/lib/auth/actions';
import { listBackups } from '@/lib/actions/operateur-backups';
import { BackupsManager } from '@/app/op/[token]/sauvegardes/backups-manager';

export default async function AdminOpSauvegardesPage() {
  const user = await requireOperateur();
  if (!user) redirect('/login');

  const backups = await listBackups();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Sauvegardes</h1>
      <BackupsManager backups={backups} />
    </div>
  );
}
