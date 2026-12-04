import { query } from '@/lib/db';
import {
  calculerProgressionPaliers,
  type CorrectionSourate,
  type PalierProgression,
  type RecitationProgression,
} from '@/lib/helpers/paliers-coran';

// Pas de contrôle d'accès ici : à appeler seulement après avoir validé l'accès à l'élève
export async function chargerProgressionPaliers(eleveId: string): Promise<PalierProgression[]> {
  const [recitations, corrections] = await Promise.all([
    query<RecitationProgression>(
      `SELECT sourate_debut_numero, sourate_fin_numero, verset_debut, verset_fin, note, created_at
       FROM recitations_coran
       WHERE eleve_id = $1 AND type_seance = 'recitation'`,
      [eleveId]
    ),
    query<CorrectionSourate>(
      `SELECT sourate_numero, maitrisee, updated_at
       FROM progression_sourates
       WHERE eleve_id = $1`,
      [eleveId]
    ),
  ]);

  return calculerProgressionPaliers(recitations, corrections);
}
