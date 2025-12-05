import { getElevesArchives } from '@/lib/actions/archives';
import { ArchivesTable } from './archives-table';
import { Archive } from 'lucide-react';

export default async function ArchivesPage() {
  const elevesResult = await getElevesArchives();
  const elevesData = elevesResult.success && elevesResult.data ? elevesResult.data : [];

  // Transform data to match ArchivesTable expected type
  const eleves = elevesData.map((eleve) => ({
    id: eleve.id,
    nom: eleve.nom,
    prenom: eleve.prenom,
    date_naissance: eleve.date_naissance,
    sexe: eleve.sexe || 'M', // Default to 'M' if null
    formule_inscription: eleve.formule_inscription,
    classe_id: eleve.classe_id,
    classe: eleve.classe,
    date_inscription: eleve.date_inscription,
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
            <Archive className="h-8 w-8" />
            Archives
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            Consultez les élèves archivés. Vous pouvez les désarchiver à tout moment.
          </p>
        </div>
      </div>

      {/* Statistiques */}
      <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-600">Total d'élèves archivés</p>
            <p className="text-2xl font-bold text-gray-900">{eleves.length}</p>
          </div>
          <Archive className="h-12 w-12 text-gray-400" />
        </div>
      </div>

      {/* Table des élèves archivés */}
      <ArchivesTable eleves={eleves} />
    </div>
  );
}
