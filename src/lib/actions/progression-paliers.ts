'use server';

import { revalidatePath } from 'next/cache';
import { execute, queryOne } from '@/lib/db';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import { requireOrganisationId } from '@/lib/helpers/organisation';
import { chargerProgressionPaliers } from '@/lib/helpers/progression-eleve';
import { logger } from '@/lib/utils/logger';
import type { ActionResult } from '@/lib/actions/recitations';

async function verifierAcces(
  eleveId: string
): Promise<{ accountId: string; organisationId: string | null } | { erreur: string }> {
  const account = await getCurrentAccount();
  if (!account) return { erreur: 'Non authentifié' };

  const role = await getCurrentUserRole();
  if (role !== 'professeur' && role !== 'admin') {
    return { erreur: 'Accès réservé aux professeurs et aux administrateurs' };
  }

  const eleve = await queryOne<{ classe_id: string | null; organisation_id: string | null }>(
    `SELECT classe_id, organisation_id FROM eleves WHERE id = $1`,
    [eleveId]
  );
  if (!eleve) return { erreur: 'Élève introuvable' };

  if (role === 'admin') {
    if (eleve.organisation_id !== (await requireOrganisationId())) return { erreur: 'Accès refusé' };
  } else {
    const affectation = await queryOne<{ id: string }>(
      `SELECT id FROM affectations_profs_classes
       WHERE professeur_id = $1 AND classe_id = $2 AND actif = true`,
      [account.professeur_id, eleve.classe_id]
    );
    if (!affectation) return { erreur: "Vous n'êtes pas affecté à la classe de cet élève" };
  }

  return { accountId: account.id, organisationId: eleve.organisation_id };
}

async function appliquerCorrections(
  eleveId: string,
  palierNumero: number,
  etatSouhaite: (sourate: { numero: number; maitrisee: boolean; versetsRecites: number }) => boolean | null
): Promise<ActionResult<void>> {
  try {
    const acces = await verifierAcces(eleveId);
    if ('erreur' in acces) return { success: false, error: acces.erreur };

    const palier = (await chargerProgressionPaliers(eleveId)).find((p) => p.numero === palierNumero);
    if (!palier) return { success: false, error: 'Palier introuvable' };

    const changements = palier.sourates.flatMap((sourate) => {
      const maitrisee = etatSouhaite(sourate);
      return maitrisee === null ? [] : [{ numero: sourate.numero, maitrisee }];
    });

    if (changements.length > 0) {
      await execute(
        `INSERT INTO progression_sourates (eleve_id, sourate_numero, maitrisee, modifie_par, organisation_id)
         SELECT $1::uuid, sourate_numero, maitrisee, $4::uuid, $5::uuid
         FROM unnest($2::int[], $3::boolean[]) AS t(sourate_numero, maitrisee)
         ON CONFLICT (eleve_id, sourate_numero) DO UPDATE
         SET maitrisee = EXCLUDED.maitrisee,
             modifie_par = EXCLUDED.modifie_par,
             updated_at = now()`,
        [
          eleveId,
          changements.map((c) => c.numero),
          changements.map((c) => c.maitrisee),
          acces.accountId,
          acces.organisationId,
        ]
      );
    }

    revalidatePath(`/admin/eleves/${eleveId}`);
    revalidatePath(`/prof/eleves/${eleveId}`);
    revalidatePath(`/parent/enfants/${eleveId}`);

    return { success: true };
  } catch (error) {
    logger.error('Erreur correction progression palier:', error);
    return { success: false, error: 'Impossible de modifier la progression' };
  }
}

/**
 * Enregistre les sourates cochées. Seules celles dont l'état change sont écrites :
 * une sourate partiellement récitée et laissée décochée garde ses versets.
 */
export async function enregistrerSouratesMaitrisees(
  eleveId: string,
  palierNumero: number,
  souratesCochees: number[]
): Promise<ActionResult<void>> {
  const cochees = new Set(souratesCochees);
  return appliquerCorrections(eleveId, palierNumero, (sourate) => {
    const souhaitee = cochees.has(sourate.numero);
    return souhaitee === sourate.maitrisee ? null : souhaitee;
  });
}

/**
 * Remet le palier à 0 %. Les récitations restent dans l'historique et les autres
 * paliers ne changent pas ; les prochaines récitations recomptent normalement.
 */
export async function supprimerProgressionPalier(
  eleveId: string,
  palierNumero: number
): Promise<ActionResult<void>> {
  return appliquerCorrections(eleveId, palierNumero, (sourate) =>
    sourate.versetsRecites > 0 ? false : null
  );
}
