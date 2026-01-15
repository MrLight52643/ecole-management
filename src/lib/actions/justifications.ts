'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import type { Tables } from '@/types/database.types';
import { getParentSubscriptionsForEleve, getAdminSubscriptionsForOrganisation } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
import { logger } from '@/lib/utils/logger';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

type Justification = Tables<'justifications'>;

// =====================================================
// Types étendus avec relations
// =====================================================

type JustificationAvecDetails = {
  id: string;
  presence_id: string;
  parent_account_id: string;
  eleve_id: string;
  motif: string;
  pieces_jointes: any;
  statut: string | null;
  date_demande: string | null;
  date_traitement: string | null;
  valideur_id: string | null;
  note_valideur: string | null;
  raison_refus: string | null;
  created_at: string;
  updated_at: string;
  presence: {
    id: string;
    date: string;
    statut: string;
    classe_id: string;
    classe: { nom: string } | null;
  } | null;
  eleve: {
    prenom: string;
    nom: string;
    classe_id: string | null;
    nom_tuteur?: string;
    prenom_tuteur?: string;
    telephone_tuteur?: string;
  } | null;
};

// =====================================================
// RÉCUPÉRATION JUSTIFICATIONS (Admin/Prof)
// =====================================================

/**
 * Récupère toutes les justifications avec filtres
 * Accessible par admin et professeur uniquement
 */
export async function getToutesJustifications(
  filters?: {
    statut?: 'en_attente' | 'valide' | 'refuse' | 'tous';
    eleveId?: string;
  }
): Promise<ActionResult<JustificationAvecDetails[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin' && role !== 'professeur') {
      return { success: false, error: 'Accès réservé aux administrateurs et professeurs' };
    }

    const supabase = await createClient();
    let query = supabase
      .from('justifications')
      .select(`
        id,
        presence_id,
        parent_account_id,
        eleve_id,
        motif,
        pieces_jointes,
        statut,
        date_demande,
        date_traitement,
        valideur_id,
        note_valideur,
        raison_refus,
        created_at,
        updated_at,
        presence:presences!presence_id (
          id,
          date,
          statut,
          classe_id,
          classe:classes!classe_id (nom)
        ),
        eleve:eleves!eleve_id (prenom, nom, classe_id, nom_tuteur, prenom_tuteur, telephone_tuteur)
      `)
      .order('date_demande', { ascending: false });

    // Appliquer filtres
    if (filters?.statut && filters.statut !== 'tous') {
      query = query.eq('statut', filters.statut);
    }

    if (filters?.eleveId) {
      query = query.eq('eleve_id', filters.eleveId);
    }

    const { data, error } = await query;

    if (error) throw error;

    return {
      success: true,
      data: (data || []) as JustificationAvecDetails[],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des justifications',
    };
  }
}

/**
 * Récupère les statistiques des justifications
 */
export async function getStatsJustifications(): Promise<ActionResult<{
  en_attente: number;
  validees: number;
  refusees: number;
  total: number;
}>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin' && role !== 'professeur') {
      return { success: false, error: 'Accès réservé aux administrateurs et professeurs' };
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from('justifications')
      .select('statut');

    if (error) throw error;

    const stats = {
      en_attente: data?.filter((j: any) => j.statut === 'en_attente').length || 0,
      validees: data?.filter((j: any) => j.statut === 'valide').length || 0,
      refusees: data?.filter((j: any) => j.statut === 'refuse').length || 0,
      total: data?.length || 0,
    };

    return {
      success: true,
      data: stats,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des statistiques',
    };
  }
}

// =====================================================
// RÉCUPÉRATION ABSENCES
// =====================================================

/**
 * Récupère TOUTES les absences (justifiées ou non)
 * Accessible par admin et professeur
 * - Admin : voit toutes les absences de l'organisation
 * - Professeur : voit uniquement les absences des élèves de ses classes
 */
export async function getToutesAbsencesProfesseur(): Promise<ActionResult<any[]>> {
  try {
    const role = await getCurrentUserRole();

    if (role !== 'admin' && role !== 'professeur') {
      return { success: false, error: 'Accès réservé aux administrateurs et professeurs' };
    }

    const supabase = await createClient();

    // Si professeur, récupérer ses classes affectées
    let classeIds: string[] | null = null;
    if (role === 'professeur') {
      const account = await getCurrentAccount();

      if (!account || !account.professeur_id) {
        return { success: false, error: 'Professeur non trouvé' };
      }

      const professeurId = account.professeur_id;

      const { data: affectations, error: affError } = await supabase
        .from('affectations_profs_classes')
        .select('classe_id')
        .eq('professeur_id', professeurId)
        .eq('actif', true)
        .is('date_fin', null);

      if (affError) throw affError;

      classeIds = affectations?.map((aff: any) => aff.classe_id) || [];

      // Si le prof n'a aucune classe affectée, retourner vide
      if (classeIds.length === 0) {
        return {
          success: true,
          data: [],
        };
      }
    }

    // Construire la requête - TOUTES les absences (pas de filtre sur justifie)
    let query = supabase
      .from('presences')
      .select(`
        id,
        eleve_id,
        classe_id,
        professeur_id,
        date,
        statut,
        justifie,
        classe:classes!classe_id (nom),
        eleve:eleves!eleve_id (prenom, nom, nom_tuteur, prenom_tuteur, telephone_tuteur, telephone_maman, whatsapp_pere, whatsapp_maman)
      `)
      .eq('statut', 'absent')
      .order('date', { ascending: false });

    // Si professeur, filtrer par ses classes
    if (role === 'professeur' && classeIds) {
      query = query.in('classe_id', classeIds);
    }

    const { data, error } = await query;

    if (error) throw error;

    return {
      success: true,
      data: data || [],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des absences',
    };
  }
}

/**
 * Récupère les absences non justifiées
 * Accessible par admin et professeur
 * - Admin : voit toutes les absences de l'organisation
 * - Professeur : voit uniquement les absences des élèves de ses classes
 */
export async function getAbsencesNonJustifiees(): Promise<ActionResult<any[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin' && role !== 'professeur') {
      return { success: false, error: 'Accès réservé aux administrateurs et professeurs' };
    }

    const supabase = await createClient();

    // Si professeur, récupérer ses classes affectées
    let classeIds: string[] | null = null;
    if (role === 'professeur') {
      const account = await getCurrentAccount();
      if (!account || !account.professeur_id) {
        return { success: false, error: 'Professeur non trouvé' };
      }

      const professeurId = account.professeur_id;

      const { data: affectations, error: affError } = await supabase
        .from('affectations_profs_classes')
        .select('classe_id')
        .eq('professeur_id', professeurId)
        .eq('actif', true)
        .is('date_fin', null);

      if (affError) throw affError;

      classeIds = affectations?.map((aff: any) => aff.classe_id) || [];

      // Si le prof n'a aucune classe affectée, retourner vide
      if (classeIds.length === 0) {
        return {
          success: true,
          data: [],
        };
      }
    }

    // Construire la requête
    let query = supabase
      .from('presences')
      .select(`
        id,
        eleve_id,
        classe_id,
        professeur_id,
        date,
        statut,
        justifie,
        classe:classes!classe_id (nom),
        eleve:eleves!eleve_id (prenom, nom, nom_tuteur, prenom_tuteur, telephone_tuteur)
      `)
      .eq('statut', 'absent')
      .eq('justifie', false)
      .order('date', { ascending: false });

    // Si professeur, filtrer par ses classes
    if (role === 'professeur' && classeIds) {
      query = query.in('classe_id', classeIds);
    }

    const { data, error } = await query;

    if (error) throw error;

    return {
      success: true,
      data: data || [],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des absences',
    };
  }
}

// =====================================================
// SOUMISSION JUSTIFICATION (Prof/Parent)
// =====================================================

/**
 * Soumettre une justification pour une absence
 * Accessible par professeur et parent
 */
export async function soumettreJustification(data: {
  presence_id: string;
  eleve_id: string;
  motif: string;
  pieces_jointes?: string[];
}): Promise<ActionResult<Justification>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'parent') {
      return { success: false, error: 'Accès réservé aux professeurs et parents' };
    }

    const supabase = await createClient();

    // Vérifier que la présence existe et est bien une absence
    const { data: presence, error: presenceError } = await supabase
      .from('presences')
      .select('id, statut, justifie, eleve_id, organisation_id')
      .eq('id', data.presence_id)
      .maybeSingle();

    if (presenceError) throw presenceError;

    const presenceData = presence as any;

    if (presenceData.statut !== 'absent') {
      return { success: false, error: 'Cette présence n\'est pas une absence' };
    }

    if (presenceData.justifie) {
      return { success: false, error: 'Cette absence est déjà justifiée' };
    }

    // Créer la justification
    const { data: justification, error: insertError } = await supabase
      .from('justifications')
      .insert({
        presence_id: data.presence_id,
        parent_account_id: account.id,
        eleve_id: data.eleve_id,
        motif: data.motif,
        pieces_jointes: data.pieces_jointes || null,
        statut: 'en_attente',
        organisation_id: presenceData.organisation_id,
      })
      .select()
      .maybeSingle();

    if (insertError) throw insertError;

    // Envoyer notification push aux admins
    if (presenceData.organisation_id) {
      try {
        // Récupérer le nom de l'élève
        const { data: eleve } = await supabase
          .from('eleves')
          .select('nom, prenom')
          .eq('id', data.eleve_id)
          .maybeSingle();

        if (eleve) {
          const eleveNom = `${eleve.prenom} ${eleve.nom}`;
          logger.log(`📤 [soumettreJustification] Envoi notification admin pour ${eleveNom}`);

          const adminSubscriptions = await getAdminSubscriptionsForOrganisation(presenceData.organisation_id);

          if (adminSubscriptions.length > 0) {
            await sendPushToSubscriptions(adminSubscriptions, {
              title: 'Nouvelle justification',
              body: `${eleveNom} - ${data.motif.substring(0, 50)}${data.motif.length > 50 ? '...' : ''}`,
              icon: '/icon-192x192.png',
              data: {
                type: 'absence',
                eleveId: data.eleve_id,
                url: '/admin/justifications',
              },
            }).catch((error) => {
              logger.error('❌ [soumettreJustification] Erreur envoi notification admin:', error);
            });

            logger.log(`✅ [soumettreJustification] Notification admin envoyée`);
          }
        }
      } catch (notifError) {
        logger.error('❌ [soumettreJustification] Erreur notification:', notifError);
        // Ne pas bloquer si la notification échoue
      }
    }

    // Revalidate paths
    revalidatePath('/admin/justifications');
    revalidatePath('/prof/presences');
    revalidatePath('/parent/justifications');

    return {
      success: true,
      data: justification as Justification,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la soumission',
    };
  }
}

// =====================================================
// VALIDATION JUSTIFICATIONS (Admin/Prof)
// =====================================================

/**
 * Valide une justification d'absence
 * Met à jour automatiquement presences.justifie = true
 */
export async function validerJustification(
  justificationId: string,
  noteValideur?: string
): Promise<ActionResult<Justification>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'admin' && role !== 'professeur') {
      return { success: false, error: 'Accès réservé aux administrateurs et professeurs' };
    }

    const supabase = await createClient();

    // Récupérer la justification pour avoir le presence_id
    const { data: justification, error: fetchError } = await supabase
      .from('justifications')
      .select('presence_id, statut')
      .eq('id', justificationId)
      .maybeSingle();

    if (fetchError) throw fetchError;

    const justifData = justification as any;

    if (justifData.statut !== 'en_attente') {
      return {
        success: false,
        error: 'Cette justification a déjà été traitée',
      };
    }

    // Update justification
    const { data: updatedJustification, error: updateError } = await supabase
      .from('justifications')
      .update({
        statut: 'valide',
        date_traitement: new Date().toISOString(),
        valideur_id: account.id,
        note_valideur: noteValideur || null,
        raison_refus: null,
      })
      .eq('id', justificationId)
      .select()
      .maybeSingle();

    if (updateError) throw updateError;

    // Update presence.justifie = true
    const { error: presenceError } = await supabase
      .from('presences')
      .update({ justifie: true })
      .eq('id', justifData.presence_id);

    if (presenceError) throw presenceError;

    // Envoyer notification push au parent
    logger.log('📤 [validerJustification] Préparation notification');

    // Récupérer l'élève depuis la présence
    const { data: presenceData } = await supabase
      .from('presences')
      .select('eleve:eleves!eleve_id(id, nom, prenom)')
      .eq('id', justifData.presence_id)
      .maybeSingle();

    if (presenceData?.eleve) {
      const eleve = presenceData.eleve as any;
      const eleveNom = `${eleve.prenom} ${eleve.nom}`;
      logger.log('📤 [validerJustification] Élève trouvé:', eleveNom);

      const subscriptions = await getParentSubscriptionsForEleve(eleve.id);
      logger.log(`📤 [validerJustification] ${subscriptions.length} subscription(s) trouvée(s)`);

      if (subscriptions.length > 0) {
        const notifBody = `Justification d'absence validée ✅`;

        const result = await sendPushToSubscriptions(subscriptions, {
          title: eleveNom,
          body: notifBody,
          icon: '/icon-192x192.png',
          data: {
            type: 'absence',
            eleveId: eleve.id,
            url: `/parent/enfants/${eleve.id}`,
          },
        }).catch((error) => {
          logger.error('❌ [validerJustification] Erreur envoi notification:', error);
          return { sent: 0, failed: subscriptions.length };
        });

        logger.log(`✅ [validerJustification] Résultat: ${result.sent} envoyées, ${result.failed} échouées`);
      }
    }

    // Revalidate paths
    revalidatePath('/admin/justifications');
    revalidatePath('/prof/presences');
    revalidatePath('/parent/justifications');
    revalidatePath('/admin/presences');

    return {
      success: true,
      data: updatedJustification as Justification,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la validation',
    };
  }
}

/**
 * Refuse une justification d'absence
 */
export async function refuserJustification(
  justificationId: string,
  raisonRefus: string
): Promise<ActionResult<Justification>> {
  try {
    if (!raisonRefus || raisonRefus.trim().length === 0) {
      return { success: false, error: 'La raison du refus est obligatoire' };
    }

    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'admin' && role !== 'professeur') {
      return { success: false, error: 'Accès réservé aux administrateurs et professeurs' };
    }

    const supabase = await createClient();

    // Vérifier que la justification est en attente
    const { data: justification, error: fetchError } = await supabase
      .from('justifications')
      .select('statut')
      .eq('id', justificationId)
      .maybeSingle();

    if (fetchError) throw fetchError;

    if ((justification as any).statut !== 'en_attente') {
      return {
        success: false,
        error: 'Cette justification a déjà été traitée',
      };
    }

    // Update justification
    const { data: updatedJustification, error: updateError } = await supabase
      .from('justifications')
      .update({
        statut: 'refuse',
        date_traitement: new Date().toISOString(),
        valideur_id: account.id,
        raison_refus: raisonRefus,
        note_valideur: null,
      })
      .eq('id', justificationId)
      .select()
      .maybeSingle();

    if (updateError) throw updateError;

    // Envoyer notification push au parent
    logger.log('📤 [refuserJustification] Préparation notification');

    // Récupérer la justification complète avec l'élève
    const { data: justifComplete } = await supabase
      .from('justifications')
      .select('presence:presences!presence_id(eleve:eleves!eleve_id(id, nom, prenom))')
      .eq('id', justificationId)
      .maybeSingle();

    if (justifComplete?.presence?.eleve) {
      const eleve = (justifComplete.presence as any).eleve;
      const eleveNom = `${eleve.prenom} ${eleve.nom}`;
      logger.log('📤 [refuserJustification] Élève trouvé:', eleveNom);

      const subscriptions = await getParentSubscriptionsForEleve(eleve.id);
      logger.log(`📤 [refuserJustification] ${subscriptions.length} subscription(s) trouvée(s)`);

      if (subscriptions.length > 0) {
        const notifBody = `Justification d'absence refusée ❌ - ${raisonRefus}`;

        const result = await sendPushToSubscriptions(subscriptions, {
          title: eleveNom,
          body: notifBody,
          icon: '/icon-192x192.png',
          data: {
            type: 'absence',
            eleveId: eleve.id,
            url: `/parent/enfants/${eleve.id}`,
          },
        }).catch((error) => {
          logger.error('❌ [refuserJustification] Erreur envoi notification:', error);
          return { sent: 0, failed: subscriptions.length };
        });

        logger.log(`✅ [refuserJustification] Résultat: ${result.sent} envoyées, ${result.failed} échouées`);
      }
    }

    // Revalidate paths
    revalidatePath('/admin/justifications');
    revalidatePath('/prof/presences');
    revalidatePath('/parent/justifications');

    return {
      success: true,
      data: updatedJustification as Justification,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors du refus',
    };
  }
}
