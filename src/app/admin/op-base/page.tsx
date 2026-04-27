import { redirect } from 'next/navigation';
import { requireOperateur } from '@/lib/auth/actions';
import { getTablesList } from '@/lib/actions/operateur-db';
import { DbBrowser } from '@/app/op/[token]/base/db-browser';

export default async function AdminOpBasePage() {
  const user = await requireOperateur();
  if (!user) redirect('/login');

  const tables = await getTablesList();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Base de Données</h1>
      <DbBrowser tables={tables} />
    </div>
  );
}
