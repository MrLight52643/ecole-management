import { notFound } from 'next/navigation';
import { requireOperateur } from '@/lib/auth/actions';
import { getTablesList } from '@/lib/actions/operateur-db';
import { DbBrowser } from './db-browser';

export default async function OperateurBasePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (token !== process.env.OPERATOR_ROUTE_SECRET) notFound();

  const user = await requireOperateur();
  if (!user) notFound();

  const tables = await getTablesList();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Base de Donnees</h1>
      <DbBrowser tables={tables} />
    </div>
  );
}
