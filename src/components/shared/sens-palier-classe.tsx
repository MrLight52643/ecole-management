import { queryOne } from '@/lib/db';
import { getCurrentUserOrganisationType } from '@/lib/helpers/organisation';
import type { SensPalier1 } from '@/lib/helpers/paliers-coran';
import SensPalierSelect from './sens-palier-select';

// À rendre seulement après avoir validé l'accès à la classe
export default async function SensPalierClasse({ classeId }: { classeId: string }) {
  const orgType = await getCurrentUserOrganisationType();
  if (orgType === 'arabe') return null;

  const classe = await queryOne<{ sens_palier1: SensPalier1 | null }>(
    `SELECT sens_palier1 FROM classes WHERE id = $1`,
    [classeId]
  );

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm font-medium">Sens du palier 1 pour la classe</p>
        <p className="text-xs text-gray-500">
          Un élève peut avoir son propre sens, réglable dans sa fiche.
        </p>
      </div>
      <SensPalierSelect cible="classe" id={classeId} sens={classe?.sens_palier1 ?? null} />
    </div>
  );
}
