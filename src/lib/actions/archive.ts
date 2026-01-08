'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';
import { logger } from '@/lib/utils/logger';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
};

/**
 * Génère l'année scolaire actuelle (ex: "2024-2025")
 */
function getCurrentAnneeScolaire(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1; // 0-11 -> 1-12

  // Si on est entre septembre et décembre, année scolaire = année/année+1
  // Si on est entre janvier et août, année scolaire = année-1/année
  if (month >= 9) {
    return `${year}-${year + 1}`;
  } else {
    return `${year - 1}-${year}`;
  }
}

/**
 * Active/Désactive les inscriptions pour l'organisation
 * Si on active ET transfererEleves=true, archive tous les élèves actifs
 */
export async function toggleInscriptionsOuvertes(
  ouvert: boolean,
  transfererEleves: boolean = false
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const orgId = await getCurrentUserOrganisationId();

    if (!orgId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    // 1. Mettre à jour le statut inscriptions_ouvertes de l'organisation
    const { error: updateOrgError } = await supabase
      .from('organisations')
      .update({ inscriptions_ouvertes: ouvert })
      .eq('id', orgId);

    if (updateOrgError) throw updateOrgError;

    // 2. Si on OUVRE les inscriptions ET qu'on veut transférer les élèves
    if (ouvert && transfererEleves) {
      const anneeScolaire = getCurrentAnneeScolaire();

      // Récupérer tous les élèves actifs de cette organisation
      const { data: elevesActifs, error: elevesError } = await supabase
        .from('eleves')
        .select(`
          *,
          parent_eleves!inner(
            parent_account:parent_accounts(*)
          )
        `)
        .eq('organisation_id', orgId)
        .eq('actif', true);

      if (elevesError) throw elevesError;

      if (elevesActifs && elevesActifs.length > 0) {
        // Pour chaque élève actif
        for (const eleve of elevesActifs) {
          // a) Récupérer les infos parent
          const parentEleves = eleve.parent_eleves as any[];
          const parentAccount = parentEleves?.[0]?.parent_account;

          // b) Créer une inscription en attente
          await supabase.from('inscriptions').insert({
            nom: eleve.nom,
            prenom: eleve.prenom,
            date_naissance: eleve.date_naissance,
            lieu_naissance: eleve.lieu_naissance || '',
            sexe: eleve.sexe || '',
            adresse: eleve.adresse,
            ville: eleve.ville || '',
            code_postal: eleve.code_postal || '',
            nom_tuteur: parentAccount?.nom || '',
            prenom_tuteur: parentAccount?.prenom || '',
            email_tuteur: parentAccount?.email || '',
            telephone_tuteur: parentAccount?.telephone || '',
            telephone_maman: '',
            formule_inscription: eleve.formule_inscription || '', // Reprendre la formule actuelle ou vide
            statut: 'en_attente',
            organisation_id: orgId,
            photo_url: eleve.photo_url || null,
          });

          // c) Mettre à jour l'année scolaire sur toutes les données liées
          await supabase
            .from('presences')
            .update({ annee_scolaire: anneeScolaire })
            .eq('eleve_id', eleve.id)
            .is('annee_scolaire', null);

          await supabase
            .from('recitations_coran')
            .update({ annee_scolaire: anneeScolaire })
            .eq('eleve_id', eleve.id)
            .is('annee_scolaire', null);

          await supabase
            .from('deductions_points')
            .update({ annee_scolaire: anneeScolaire })
            .eq('eleve_id', eleve.id)
            .is('annee_scolaire', null);

          await supabase
            .from('punitions')
            .update({ annee_scolaire: anneeScolaire })
            .eq('eleve_id', eleve.id)
            .is('annee_scolaire', null);

          // d) Archiver l'élève
          await supabase
            .from('eleves')
            .update({
              actif: false,
              archived: true,
              annee_scolaire: anneeScolaire,
            })
            .eq('id', eleve.id);
        }

        revalidatePath('/admin/eleves');
        revalidatePath('/admin/inscriptions');
        revalidatePath('/admin/archives');

        return {
          success: true,
          message: `Inscriptions ouvertes. ${elevesActifs.length} élève(s) archivé(s) et transféré(s) en inscription.`,
        };
      }
    }

    revalidatePath('/admin/parametres');
    revalidatePath('/inscription');

    return {
      success: true,
      message: ouvert
        ? 'Inscriptions ouvertes'
        : 'Inscriptions fermées',
    };
  } catch (error) {
    logger.error('Erreur toggleInscriptionsOuvertes:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue',
    };
  }
}

/**
 * Vérifie si les inscriptions sont ouvertes (au moins une organisation)
 */
export async function areInscriptionsOuvertes(): Promise<boolean> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('organisations')
      .select('inscriptions_ouvertes')
      .eq('inscriptions_ouvertes', true)
      .limit(1);

    if (error) throw error;

    return data && data.length > 0;
  } catch (error) {
    logger.error('Erreur areInscriptionsOuvertes:', error);
    return false;
  }
}
