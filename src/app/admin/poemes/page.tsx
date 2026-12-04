import { getPoemes } from '@/lib/actions/poemes';
import AjouterPoemeButton from '@/components/poemes/ajouter-poeme-button';
import ListePoemes from '@/components/poemes/liste-poemes';

export const dynamic = 'force-dynamic';

export default async function PoemesAdminPage() {
  const result = await getPoemes();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Poèmes</h1>
          <p className="text-sm text-gray-500">
            Les poèmes communs sont visibles dans toutes les classes ; les profs peuvent ajouter les leurs.
          </p>
        </div>
        <AjouterPoemeButton />
      </div>

      {result.success ? (
        <ListePoemes poemes={result.data || []} base="/admin/poemes" />
      ) : (
        <p className="text-red-600">{result.error}</p>
      )}
    </div>
  );
}
