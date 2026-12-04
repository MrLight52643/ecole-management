'use server';

import { revalidatePath } from 'next/cache';
import { execute, query, queryOne } from '@/lib/db';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import { requireOrganisationId } from '@/lib/helpers/organisation';
import { chargerProgressionPaliers } from '@/lib/helpers/progression-eleve';
import {
  souratesPrecedentesPalier1,
  type RecitationProgression,
  type SensPalier1,
} from '@/lib/helpers/paliers-coran';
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

// Ne décoche ni n'écrase jamais une sourate déjà corrigée
async function cocherSouratesPrecedentes(
  eleves: { id: string; organisation_id: string | null }[],
  sens: SensPalier1,
  accountId: string
): Promise<void> {
  if (eleves.length === 0) return;

  const recitations = await query<RecitationProgression & { eleve_id: string }>(
    `SELECT eleve_id, sourate_debut_numero, sourate_fin_numero, verset_debut, verset_fin, note, created_at
     FROM recitations_coran
     WHERE eleve_id = ANY($1::uuid[]) AND type_seance = 'recitation'`,
    [eleves.map((e) => e.id)]
  );

  const lignes = eleves.flatMap((eleve) =>
    souratesPrecedentesPalier1(
      recitations.filter((r) => r.eleve_id === eleve.id),
      sens
    ).map((numero) => ({ eleve, numero }))
  );
  if (lignes.length === 0) return;

  await execute(
    `INSERT INTO progression_sourates (eleve_id, sourate_numero, maitrisee, modifie_par, organisation_id)
     SELECT eleve_id, sourate_numero, true, $3::uuid, organisation_id
     FROM unnest($1::uuid[], $2::int[], $4::uuid[]) AS t(eleve_id, sourate_numero, organisation_id)
     ON CONFLICT (eleve_id, sourate_numero) DO NOTHING`,
    [
      lignes.map((l) => l.eleve.id),
      lignes.map((l) => l.numero),
      accountId,
      lignes.map((l) => l.eleve.organisation_id),
    ]
  );
}

/**
 * Sens du palier 1 propre à l'élève ; null le fait suivre celui de sa classe.
 * Seul le premier choix coche les sourates précédentes : changer un sens déjà défini
 * ne modifie que les suggestions, sinon on cocherait tout l'autre côté du palier.
 */
export async function definirSensEleve(
  eleveId: string,
  sens: SensPalier1 | null
): Promise<ActionResult<void>> {
  try {
    const acces = await verifierAcces(eleveId);
    if ('erreur' in acces) return { success: false, error: acces.erreur };

    const avant = await queryOne<{ sens: SensPalier1 | null }>(
      `SELECT COALESCE(e.sens_palier1, c.sens_palier1) AS sens
       FROM eleves e LEFT JOIN classes c ON c.id = e.classe_id
       WHERE e.id = $1`,
      [eleveId]
    );

    await execute(`UPDATE eleves SET sens_palier1 = $2 WHERE id = $1`, [eleveId, sens]);

    if (sens && !avant?.sens) {
      await cocherSouratesPrecedentes(
        [{ id: eleveId, organisation_id: acces.organisationId }],
        sens,
        acces.accountId
      );
    }

    revalidatePath(`/admin/eleves/${eleveId}`);
    revalidatePath(`/prof/eleves/${eleveId}`);
    revalidatePath(`/parent/enfants/${eleveId}`);

    return { success: true };
  } catch (error) {
    logger.error('Erreur choix du sens de l\'élève:', error);
    return { success: false, error: 'Impossible de modifier le sens' };
  }
}

/**
 * Sens du palier 1 de la classe, sans effet sur les élèves qui ont leur propre sens.
 * Seul le premier choix pour la classe coche les sourates précédentes.
 */
export async function definirSensClasse(
  classeId: string,
  sens: SensPalier1
): Promise<ActionResult<void>> {
  try {
    const account = await getCurrentAccount();
    if (!account) return { success: false, error: 'Non authentifié' };

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs et aux administrateurs' };
    }

    const classe = await queryOne<{ organisation_id: string | null; sens_palier1: SensPalier1 | null }>(
      `SELECT organisation_id, sens_palier1 FROM classes WHERE id = $1`,
      [classeId]
    );
    if (!classe) return { success: false, error: 'Classe introuvable' };

    if (role === 'admin') {
      if (classe.organisation_id !== (await requireOrganisationId())) {
        return { success: false, error: 'Accès refusé' };
      }
    } else {
      const affectation = await queryOne<{ id: string }>(
        `SELECT id FROM affectations_profs_classes
         WHERE professeur_id = $1 AND classe_id = $2 AND actif = true`,
        [account.professeur_id, classeId]
      );
      if (!affectation) return { success: false, error: "Vous n'êtes pas affecté à cette classe" };
    }

    await execute(`UPDATE classes SET sens_palier1 = $2 WHERE id = $1`, [classeId, sens]);

    if (!classe.sens_palier1) {
      const eleves = await query<{ id: string; organisation_id: string | null }>(
        `SELECT id, organisation_id FROM eleves
         WHERE classe_id = $1 AND actif = true AND sens_palier1 IS NULL`,
        [classeId]
      );
      await cocherSouratesPrecedentes(eleves, sens, account.id);
    }

    revalidatePath('/prof/eleves');
    revalidatePath(`/admin/groupes/${classeId}`);

    return { success: true };
  } catch (error) {
    logger.error('Erreur choix du sens de la classe:', error);
    return { success: false, error: 'Impossible de modifier le sens' };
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
