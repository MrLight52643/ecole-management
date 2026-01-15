'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getCurrentUserRole } from '@/lib/auth/actions';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';
import { getParentSubscriptionsForEleve } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
import { logger } from '@/lib/utils/logger';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

/**
 * Forcer la réinitialisation mensuelle du comportement (ADMIN uniquement)
 * Utile pour les tests ou si le trigger automatique a un problème
 */
export async function forcerResetComportementMensuel(): Promise<ActionResult<{ affectes: number }>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    // Appeler la fonction PostgreSQL
    const { error } = await (supabase as any).rpc('reinitialiser_comportement_mensuel');

    if (error) throw error;

    // Compter les élèves affectés (réinitialisés à 100 points)
    const { count } = await supabase
      .from('solde_points_eleves')
      .select('*', { count: 'exact', head: true })
      .eq('points_actuels', 100);

    revalidatePath('/admin/eleves');

    return {
      success: true,
      data: { affectes: count || 0 },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la réinitialisation',
    };
  }
}

// =====================================================
// Types
// =====================================================

export type DeductionAvecDetails = {
  id: string;
  eleve_id: string;
  professeur_id: string;
  classe_id: string;
  motif: string;
  points_deduits: number;
  remarque: string | null;
  punition?: string | null;
  date_deduction: string;
  created_at: string;
};

export type PunitionAvecDetails = {
  id: string;
  eleve_id: string;
  type_punition: string;
  seuil_atteint: number;
  description: string;
  statut: string;
  date_punition: string;
  date_execution: string | null;
  note_execution: string | null;
};

// =====================================================
// Récupération de données
// =====================================================

/**
 * Récupérer le solde de comportement d'un élève
 */
export async function getSoldeEleve(
  eleveId: string
): Promise<ActionResult<{ points_actuels: number; total_deduit: number }>> {
  try {
    const supabase = await createClient();

    // Récupérer le solde actuel depuis la table dédiée
    const { data: soldeDataRaw, error: soldeError } = await supabase
      .from('solde_points_eleves')
      .select('points_actuels, total_deduit')
      .eq('eleve_id', eleveId)
      .maybeSingle();

    if (soldeError) throw soldeError;

    const soldeData = soldeDataRaw as { points_actuels: number; total_deduit: number } | null;

    // Si pas de ligne pour cet élève, retourner les valeurs par défaut
    if (!soldeData) {
      return {
        success: true,
        data: {
          points_actuels: 100,
          total_deduit: 0,
        },
      };
    }

    return {
      success: true,
      data: {
        points_actuels: soldeData.points_actuels,
        total_deduit: soldeData.total_deduit,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération du solde',
    };
  }
}

/**
 * Récupérer les déductions de points d'un élève
 */
export async function getDeductionsEleve(
  eleveId: string,
  options: { limit?: number } = {}
): Promise<ActionResult<DeductionAvecDetails[]>> {
  try {
    const supabase = await createClient();

    let query = supabase
      .from('deductions_points')
      .select('*')
      .eq('eleve_id', eleveId)
      .order('date_deduction', { ascending: false });

    if (options.limit) {
      query = query.limit(options.limit);
    }

    const { data, error } = await query;

    if (error) throw error;

    return { success: true, data: data as DeductionAvecDetails[] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des déductions',
    };
  }
}

/**
 * Récupérer les punitions d'un élève
 */
export async function getPunitionsEleve(
  eleveId: string,
  options: { limit?: number } = {}
): Promise<ActionResult<PunitionAvecDetails[]>> {
  try {
    const supabase = await createClient();

    let query = supabase
      .from('punitions')
      .select('*')
      .eq('eleve_id', eleveId)
      .order('date_punition', { ascending: false });

    if (options.limit) {
      query = query.limit(options.limit);
    }

    const { data, error } = await query;

    if (error) throw error;

    return { success: true, data: data as PunitionAvecDetails[] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des punitions',
    };
  }
}

// =====================================================
// Type pour barème comportement
// =====================================================

export type MotifComportement = {
  id: string;
  motif: string;
  points_deduits: number;
  categorie: string | null;
  description: string | null;
  actif: boolean;
  organisation_id: string | null;
};

export type SoldeAvecEleve = {
  eleve_id: string;
  points_actuels: number;
  total_deduit: number;
  eleve: {
    nom: string;
    prenom: string;
  };
};

// =====================================================
// Bareme & Deductions
// =====================================================

/**
 * Récupérer les motifs de comportement (pour professeurs)
 */
export async function getMotifsComportement(): Promise<ActionResult<MotifComportement[]>> {
  try {
    const supabase = await createClient();
    const orgId = await getCurrentUserOrganisationId();

    let query = supabase
      .from('motifs_comportement')
      .select('*')
      .eq('actif', true)
      .order('categorie', { ascending: true })
      .order('motif', { ascending: true });

    if (orgId) {
      query = query.or(`organisation_id.eq.${orgId},organisation_id.is.null`);
    }

    const { data, error } = await query;

    if (error) throw error;

    return { success: true, data: data as MotifComportement[] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des motifs',
    };
  }
}

// Alias pour compatibilité
export const getBaremeComportement = getMotifsComportement;

/**
 * Créer une déduction de points
 * motifId: null pour cause libre, UUID pour motif prédéfini
 */
export async function creerDeduction(data: {
  eleveId: string;
  classeId: string;
  motifId: string | null;  // Changé de baremeId à motifId
  motif: string;           // Texte libre OU nom du motif sélectionné
  pointsDeduits: number;
  remarque?: string;
  punition?: string;        // Punition optionnelle définie par le prof/admin
}): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs et admins' };
    }

    const supabase = await createClient();
    const account = await supabase.auth.getUser();

    if (!account.data.user) {
      return { success: false, error: 'Non authentifié' };
    }

    // Récupérer le professeur_id si c'est un prof
    const { data: profAccountData } = await supabase
      .from('professeur_accounts')
      .select('professeur_id')
      .eq('user_id', account.data.user.id)
      .maybeSingle();

    const profAccount = profAccountData as { professeur_id: string | null } | null

    // Récupérer l'organisation
    const organisationId = await getCurrentUserOrganisationId();

    // Créer la déduction
    const { error } = await (supabase.from('deductions_points') as any).insert({
      eleve_id: data.eleveId,
      professeur_id: profAccount?.professeur_id || null,
      classe_id: data.classeId,
      motif_id: data.motifId,  // Changé de bareme_id à motif_id
      motif: data.motif,
      points_deduits: data.pointsDeduits,
      remarque: data.remarque || null,
      punition: data.punition || null,  // Punition optionnelle
      date_deduction: new Date().toISOString().split('T')[0],
      organisation_id: organisationId || undefined,
    });

    if (error) throw error;

    // Envoyer notification push aux parents
    logger.log('📤 [creerDeduction] Préparation notification pour élève:', data.eleveId);

    const { data: eleve } = await supabase
      .from('eleves')
      .select('nom, prenom')
      .eq('id', data.eleveId)
      .maybeSingle();

    if (eleve) {
      const eleveNom = `${eleve.prenom} ${eleve.nom}`;
      logger.log('📤 [creerDeduction] Élève trouvé:', eleveNom);

      const subscriptions = await getParentSubscriptionsForEleve(data.eleveId);
      logger.log(`📤 [creerDeduction] ${subscriptions.length} subscription(s) trouvée(s)`);

      if (subscriptions.length > 0) {
        let notifBody = `a perdu ${data.pointsDeduits} point(s) - ${data.motif}`;
        if (data.punition) {
          notifBody += ` (Punition: ${data.punition})`;
        }

        logger.log('📤 [creerDeduction] Envoi notification...');
        logger.log('📤 [creerDeduction] Title:', eleveNom);
        logger.log('📤 [creerDeduction] Body:', notifBody);

        const result = await sendPushToSubscriptions(subscriptions, {
          title: eleveNom,
          body: notifBody,
          icon: '/icon-192x192.png',
          data: {
            type: 'deduction',
            eleveId: data.eleveId,
            url: `/parent/enfants/${data.eleveId}`,
          },
        }).catch((error) => {
          logger.error('❌ [creerDeduction] Erreur envoi notification:', error);
          return { sent: 0, failed: subscriptions.length };
        });

        logger.log(`✅ [creerDeduction] Résultat: ${result.sent} envoyées, ${result.failed} échouées`);
      } else {
        logger.log('⚠️ [creerDeduction] Aucune subscription, notification non envoyée');
      }
    } else {
      logger.log('⚠️ [creerDeduction] Élève non trouvé, notification non envoyée');
    }

    revalidatePath('/prof/comportement');
    revalidatePath(`/admin/eleves/${data.eleveId}`);
    revalidatePath('/admin/comportements');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la création de la déduction',
    };
  }
}

/**
 * Récupérer les soldes d'une classe
 */
export async function getSoldesClasse(classeId: string): Promise<ActionResult<SoldeAvecEleve[]>> {
  try {
    const supabase = await createClient();

    // Récupérer les élèves de la classe avec leurs soldes
    const { data: elevesData, error: elevesError } = await supabase
      .from('eleves')
      .select(`
        id,
        nom,
        prenom
      `)
      .eq('classe_id', classeId)
      .eq('actif', true)
      .order('nom', { ascending: true });

    if (elevesError) throw elevesError;

    if (!elevesData || elevesData.length === 0) {
      return { success: true, data: [] };
    }

    // Récupérer les soldes pour ces élèves
    const eleveIds = elevesData.map((e) => e.id);
    const { data: soldesData, error: soldesError } = await supabase
      .from('solde_points_eleves')
      .select('eleve_id, points_actuels, total_deduit')
      .in('eleve_id', eleveIds);

    if (soldesError) throw soldesError;

    // Créer un map des soldes par eleve_id
    const soldesMap = new Map(
      (soldesData || []).map((s) => [s.eleve_id, s])
    );

    // Combiner les données
    const result: SoldeAvecEleve[] = elevesData.map((eleve) => {
      const solde = soldesMap.get(eleve.id);
      return {
        eleve_id: eleve.id,
        points_actuels: solde?.points_actuels ?? 100,
        total_deduit: solde?.total_deduit ?? 0,
        eleve: {
          nom: eleve.nom,
          prenom: eleve.prenom,
        },
      };
    });

    return { success: true, data: result };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des soldes',
    };
  }
}

// =====================================================
// ADMIN: Gestion des motifs prédéfinis
// =====================================================

/**
 * Créer un motif prédéfini (ADMIN uniquement)
 */
export async function creerMotif(data: {
  motif: string;
  pointsDeduits: number;
  categorie?: string;
  description?: string;
}): Promise<ActionResult<MotifComportement>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();
    const orgId = await getCurrentUserOrganisationId();

    const { data: motif, error } = await supabase
      .from('motifs_comportement')
      .insert({
        motif: data.motif,
        points_deduits: data.pointsDeduits,
        categorie: data.categorie || null,
        description: data.description || null,
        organisation_id: orgId,
        actif: true,
      })
      .select()
      .maybeSingle();

    if (error) throw error;

    revalidatePath('/admin/comportements');
    revalidatePath('/prof/comportement');

    return { success: true, data: motif as MotifComportement };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la création du motif',
    };
  }
}

/**
 * Modifier un motif prédéfini (ADMIN uniquement)
 */
export async function modifierMotif(
  motifId: string,
  data: {
    motif?: string;
    pointsDeduits?: number;
    categorie?: string | null;
    description?: string | null;
    actif?: boolean;
  }
): Promise<ActionResult<MotifComportement>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    const { data: motif, error } = await supabase
      .from('motifs_comportement')
      .update(data)
      .eq('id', motifId)
      .select()
      .maybeSingle();

    if (error) throw error;

    revalidatePath('/admin/comportements');
    revalidatePath('/prof/comportement');

    return { success: true, data: motif as MotifComportement };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la modification du motif',
    };
  }
}

/**
 * Supprimer un motif prédéfini (ADMIN uniquement)
 */
export async function supprimerMotif(motifId: string): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    const { error } = await supabase
      .from('motifs_comportement')
      .delete()
      .eq('id', motifId);

    if (error) throw error;

    revalidatePath('/admin/comportements');
    revalidatePath('/prof/comportement');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression du motif',
    };
  }
}

/**
 * Récupérer tous les motifs (actifs et inactifs) pour l'admin
 */
export async function getTousLesMotifs(): Promise<ActionResult<MotifComportement[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();
    const orgId = await getCurrentUserOrganisationId();

    let query = supabase
      .from('motifs_comportement')
      .select('*')
      .order('categorie', { ascending: true })
      .order('motif', { ascending: true });

    if (orgId) {
      query = query.or(`organisation_id.eq.${orgId},organisation_id.is.null`);
    }

    const { data, error } = await query;

    if (error) throw error;

    return { success: true, data: data as MotifComportement[] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des motifs',
    };
  }
}

// =====================================================
// ADMIN: Historique complet des déductions
// =====================================================

export type DeductionHistorique = {
  id: string;
  eleve_id: string;
  professeur_id: string | null;
  classe_id: string;
  motif_id: string | null;
  motif: string;
  points_deduits: number;
  remarque: string | null;
  date_deduction: string;
  created_at: string;
  eleve: {
    nom: string;
    prenom: string;
  } | null;
  professeur: {
    nom: string;
    prenom: string;
  } | null;
  classe: {
    nom: string;
  } | null;
};

/**
 * Récupérer tout l'historique des déductions (ADMIN uniquement)
 */
export async function getHistoriqueComplet(options?: {
  limit?: number;
  offset?: number;
}): Promise<ActionResult<DeductionHistorique[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();
    const orgId = await getCurrentUserOrganisationId();

    let query = supabase
      .from('deductions_points')
      .select(`
        *,
        eleve:eleves!left(nom, prenom),
        professeur:professeurs!left(nom, prenom),
        classe:classes!left(nom)
      `)
      .order('date_deduction', { ascending: false })
      .order('created_at', { ascending: false });

    if (orgId) {
      query = query.eq('organisation_id', orgId);
    }

    if (options?.limit) {
      query = query.limit(options.limit);
    }

    if (options?.offset) {
      query = query.range(options.offset, options.offset + (options.limit || 50) - 1);
    }

    const { data, error } = await query;

    if (error) throw error;

    return { success: true, data: data as any };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération de l\'historique',
    };
  }
}

/**
 * Supprimer une déduction de l'historique (ADMIN uniquement)
 */
export async function supprimerDeduction(deductionId: string): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    const { error } = await supabase
      .from('deductions_points')
      .delete()
      .eq('id', deductionId);

    if (error) throw error;

    revalidatePath('/admin/comportements');
    revalidatePath('/prof/comportement');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression de la déduction',
    };
  }
}

/**
 * Supprimer plusieurs déductions (ADMIN uniquement)
 */
export async function supprimerDeductionsMultiples(deductionIds: string[]): Promise<ActionResult<{ count: number }>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    const { error, count } = await supabase
      .from('deductions_points')
      .delete({ count: 'exact' })
      .in('id', deductionIds);

    if (error) throw error;

    revalidatePath('/admin/comportements');
    revalidatePath('/prof/comportement');

    return { success: true, data: { count: count || 0 } };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression des déductions',
    };
  }
}

// =====================================================
// ADMIN: Ajustement manuel des points
// =====================================================

/**
 * Ajuster manuellement les points d'un élève (ADMIN uniquement)
 * Type 'ajout' : ajoute des points (ex: récompense, correction erreur)
 * Type 'retrait' : retire des points (déduction administrative)
 */
export async function ajusterPointsAdmin(data: {
  eleveId: string;
  type: 'ajout' | 'retrait';
  points: number;
  motif: string;
  remarque?: string;
}): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    if (data.points < 0) {
      return { success: false, error: 'Le nombre de points ne peut pas être négatif' };
    }

    if (!data.motif.trim()) {
      return { success: false, error: 'Le motif est obligatoire' };
    }

    const supabase = await createClient();
    const account = await supabase.auth.getUser();

    if (!account.data.user) {
      return { success: false, error: 'Non authentifié' };
    }

    // Récupérer l'élève pour obtenir sa classe
    const { data: eleveData, error: eleveError } = await supabase
      .from('eleves')
      .select('classe_id')
      .eq('id', data.eleveId)
      .maybeSingle();

    if (eleveError) throw eleveError;

    const eleve = eleveData as { classe_id: string | null };

    if (!eleve.classe_id) {
      return { success: false, error: 'L\'élève n\'est pas affecté à une classe' };
    }

    // Récupérer le professeur_id de l'admin (peut être null)
    const { data: profAccountData } = await supabase
      .from('professeur_accounts')
      .select('professeur_id')
      .eq('user_id', account.data.user.id)
      .maybeSingle();

    const profAccount = profAccountData as { professeur_id: string | null } | null;

    // Récupérer l'organisation
    const organisationId = await getCurrentUserOrganisationId();

    // Créer la déduction avec points négatifs pour ajout
    const pointsDeduits = data.type === 'ajout' ? -data.points : data.points;
    const motifComplet = `[ADMIN ${data.type.toUpperCase()}] ${data.motif}`;

    const { error } = await (supabase.from('deductions_points') as any).insert({
      eleve_id: data.eleveId,
      professeur_id: profAccount?.professeur_id || null,
      classe_id: eleve.classe_id,
      motif_id: null, // Pas de motif prédéfini pour ajustements admin
      motif: motifComplet,
      points_deduits: pointsDeduits,
      remarque: data.remarque || null,
      date_deduction: new Date().toISOString().split('T')[0],
      organisation_id: organisationId || undefined,
    });

    if (error) throw error;

    // Envoyer notification push aux parents (comme dans creerDeduction)
    logger.log('📤 [ajusterPointsAdmin] Préparation notification pour élève:', data.eleveId);

    const { data: eleveNotif } = await supabase
      .from('eleves')
      .select('nom, prenom')
      .eq('id', data.eleveId)
      .maybeSingle();

    if (eleveNotif) {
      const eleveNom = `${eleveNotif.prenom} ${eleveNotif.nom}`;
      logger.log('📤 [ajusterPointsAdmin] Élève trouvé:', eleveNom);

      const subscriptions = await getParentSubscriptionsForEleve(data.eleveId);
      logger.log(`📤 [ajusterPointsAdmin] ${subscriptions.length} subscription(s) trouvée(s)`);

      if (subscriptions.length > 0) {
        const notifBody =
          data.type === 'ajout'
            ? `a reçu ${data.points} point(s) - ${data.motif}`
            : `a perdu ${data.points} point(s) - ${data.motif}`;

        logger.log('📤 [ajusterPointsAdmin] Envoi notification...');
        logger.log('📤 [ajusterPointsAdmin] Title:', eleveNom);
        logger.log('📤 [ajusterPointsAdmin] Body:', notifBody);

        const result = await sendPushToSubscriptions(subscriptions, {
          title: eleveNom,
          body: notifBody,
          icon: '/icon-192x192.png',
          data: {
            type: 'deduction',
            eleveId: data.eleveId,
            url: `/parent/enfants/${data.eleveId}`,
          },
        }).catch((error) => {
          logger.error('❌ [ajusterPointsAdmin] Erreur envoi notification:', error);
          return { sent: 0, failed: subscriptions.length };
        });

        logger.log(`✅ [ajusterPointsAdmin] Résultat: ${result.sent} envoyées, ${result.failed} échouées`);
      } else {
        logger.log('⚠️ [ajusterPointsAdmin] Aucune subscription, notification non envoyée');
      }
    } else {
      logger.log('⚠️ [ajusterPointsAdmin] Élève non trouvé pour notification');
    }

    revalidatePath('/admin/comportements');
    revalidatePath(`/admin/eleves/${data.eleveId}`);
    revalidatePath('/prof/comportement');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de l\'ajustement des points',
    };
  }
}
