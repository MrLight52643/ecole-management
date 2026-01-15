'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';
import type { Tables } from '@/types/database.types';
import { getParentSubscriptionsForEleve, getUserSubscriptions } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
import { logger } from '@/lib/utils/logger';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

type PriseEnCharge = Tables<'prises_en_charge'>;
type Eleve = Tables<'eleves'>;
type ProfesseurAccount = Tables<'professeur_accounts'>;

// =====================================================
// Types étendus avec relations
// =====================================================

type PriseEnChargeAvecDetails = PriseEnCharge & {
  eleve: Pick<Eleve, 'id' | 'nom' | 'prenom' | 'date_naissance' | 'formule_inscription' | 'classe_id'> & {
    classe: { nom: string; niveau: string | null } | null;
  };
  parent_eleve?: Pick<Eleve, 'id' | 'nom' | 'prenom'> | null;
};

type ParentDisponible = {
  id: string;
  user_id: string;
  accepte_prise_en_charge: boolean | null;
  email?: string;
  nom?: string;
  prenom?: string;
  nombre_prises_en_charge?: number;
};

// =====================================================
// ACTIONS ADMIN - GESTION DES PRISES EN CHARGE
// =====================================================

/**
 * Marquer un élève comme ayant besoin d'une prise en charge
 */
export async function marquerBesoinPriseEnCharge(
  eleveId: string,
  besoin: boolean
): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    const { error } = await (supabase
      .from('eleves') as any)
      .update({ besoin_prise_en_charge: besoin })
      .eq('id', eleveId);

    if (error) throw error;

    revalidatePath('/admin/eleves');
    revalidatePath(`/admin/eleves/${eleveId}`);
    revalidatePath('/admin/prises-en-charge');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la mise à jour',
    };
  }
}

/**
 * Récupérer les élèves marqués comme ayant besoin d'une prise en charge
 */
export async function getElevesNecessitantPriseEnCharge(): Promise<ActionResult<Array<{
  id: string;
  nom: string;
  prenom: string;
  date_naissance: string;
  formule_inscription: string;
  classe_id: string | null;
  classe: { nom: string; niveau: string | null } | null;
  a_prise_en_charge_active: boolean;
}>>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    // Récupérer uniquement les élèves marqués comme ayant besoin d'une prise en charge
    // Note: besoin_prise_en_charge est automatiquement mis à false lors de l'assignation
    const { data: eleves, error: elevesError } = await supabase
      .from('eleves')
      .select(`
        id,
        nom,
        prenom,
        date_naissance,
        formule_inscription,
        classe_id,
        classe:classes!eleves_classe_id_fkey (nom, niveau)
      `)
      .eq('actif', true)
      .eq('besoin_prise_en_charge', true);

    if (elevesError) throw elevesError;
    if (!eleves) return { success: true, data: [] };

    // Ajouter le flag a_prise_en_charge_active (toujours false car besoin_prise_en_charge = true)
    const elevesAvecStatut = eleves.map((eleve: any) => ({
      ...eleve,
      a_prise_en_charge_active: false, // Toujours false car si assigné, besoin_prise_en_charge serait false
    }));

    return {
      success: true,
      data: elevesAvecStatut,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des élèves',
    };
  }
}

/**
 * Récupérer tous les parents volontaires (depuis les inscriptions validées)
 */
export async function getParentsDisponibles(): Promise<ActionResult<Array<{
  inscription_id: string;
  eleve_id: string;
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  nombre_prises_en_charge: number;
}>>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    // Récupérer les inscriptions validées dont les tuteurs acceptent de prendre en charge
    const { data: inscriptions, error } = await supabase
      .from('inscriptions')
      .select('id, eleve_id, nom_tuteur, prenom_tuteur, email_tuteur, telephone_tuteur')
      .eq('statut', 'valide')
      .eq('accepte_prise_en_charge', true)
      .not('eleve_id', 'is', null);

    if (error) throw error;

    if (!inscriptions || inscriptions.length === 0) {
      return { success: true, data: [] };
    }

    // Pour chaque parent, compter les prises en charge actives
    const parentsAvecStats = await Promise.all(
      inscriptions.map(async (inscription: any) => {
        // Compter les prises en charge actives via parent_eleve_id (simplified system)
        const { count } = await supabase
          .from('prises_en_charge')
          .select('id', { count: 'exact', head: true })
          .eq('parent_eleve_id', inscription.eleve_id)
          .in('statut', ['en_attente', 'accepte']);

        const nombrePrisesEnCharge = count || 0;

        return {
          inscription_id: inscription.id,
          eleve_id: inscription.eleve_id,
          nom: inscription.nom_tuteur,
          prenom: inscription.prenom_tuteur,
          email: inscription.email_tuteur || '',
          telephone: inscription.telephone_tuteur,
          nombre_prises_en_charge: nombrePrisesEnCharge,
        };
      })
    );

    return {
      success: true,
      data: parentsAvecStats,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des parents disponibles',
    };
  }
}

/**
 * Assigner un élève nécessitant une prise en charge à un parent volontaire (ADMIN uniquement)
 * Version simplifiée : on enregistre juste l'élève du parent volontaire (prise en charge financière)
 */
export async function assignerPriseEnCharge(data: {
  eleveId: string;
  parentEleveId: string; // ID de l'élève dont le parent est volontaire
  noteAdmin?: string;
}): Promise<ActionResult<PriseEnCharge>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    // Vérifier que l'élève à prendre en charge existe et besoin prise en charge
    const { data: eleve, error: eleveError } = await supabase
      .from('eleves')
      .select('id, nom, prenom, besoin_prise_en_charge')
      .eq('id', data.eleveId)
      .maybeSingle();

    const eleveData = eleve as any;
    if (eleveError || !eleveData) {
      return { success: false, error: 'Élève non trouvé' };
    }

    if (!eleveData.besoin_prise_en_charge) {
      return { success: false, error: 'Cet élève n\'est pas marqué comme nécessitant une prise en charge' };
    }

    // Vérifier que l'élève du parent volontaire existe
    const { data: parentEleve, error: parentEleveError } = await supabase
      .from('eleves')
      .select('id, nom, prenom')
      .eq('id', data.parentEleveId)
      .maybeSingle();

    if (parentEleveError || !parentEleve) {
      return { success: false, error: 'Élève du parent volontaire non trouvé' };
    }

    // Vérifier que l'inscription du parent accepte les prises en charge
    const { data: inscription, error: inscriptionError } = await supabase
      .from('inscriptions')
      .select('id, accepte_prise_en_charge')
      .eq('eleve_id', data.parentEleveId)
      .eq('statut', 'valide')
      .maybeSingle();

    const inscriptionData = inscription as any;
    if (inscriptionError || !inscriptionData || !inscriptionData.accepte_prise_en_charge) {
      return { success: false, error: 'Ce parent n\'a pas accepté de prendre en charge des élèves' };
    }

    // Vérifier qu'il n'y a pas déjà une prise en charge active pour cet élève
    const { data: existante, error: existanteError } = await supabase
      .from('prises_en_charge')
      .select('id, statut')
      .eq('eleve_id', data.eleveId)
      .in('statut', ['en_attente', 'accepte'])
      .maybeSingle();

    if (existanteError) throw existanteError;

    const existanteData = existante as any;
    if (existanteData) {
      return {
        success: false,
        error: `Une prise en charge ${existanteData.statut === 'en_attente' ? 'en attente' : 'active'} existe déjà pour cet élève`,
      };
    }

    // Récupérer l'organisation
    const organisationId = await getCurrentUserOrganisationId();

    // Créer la prise en charge (simplified - just record the parent's child ID)
    const { data: priseEnCharge, error: createError } = await (supabase
      .from('prises_en_charge') as any)
      .insert({
        eleve_id: data.eleveId,
        parent_eleve_id: data.parentEleveId,
        statut: 'accepte', // Directement accepté car c'est l'admin qui assigne
        note_admin: data.noteAdmin || null,
        actif: true,
        date_reponse: new Date().toISOString(),
        organisation_id: organisationId || undefined,
      })
      .select()
      .maybeSingle();

    if (createError) {
      logger.error('Erreur création prise en charge:', createError);
      throw createError;
    }

    // Marquer automatiquement l'élève comme pris en charge (besoin_prise_en_charge = false)
    const { error: updateEleveError } = await (supabase
      .from('eleves') as any)
      .update({ besoin_prise_en_charge: false })
      .eq('id', data.eleveId);

    if (updateEleveError) {
      logger.error('Erreur mise à jour élève:', updateEleveError);
      // Ne pas bloquer l'opération si cette mise à jour échoue
    }

    // Envoyer notification au parent de l'enfant
    logger.log('📤 [assignerPriseEnCharge] Préparation notification pour élève:', data.eleveId);

    const { data: eleveNotif } = await supabase
      .from('eleves')
      .select('nom, prenom')
      .eq('id', data.eleveId)
      .maybeSingle();

    if (eleveNotif) {
      const eleveNom = `${eleveNotif.prenom} ${eleveNotif.nom}`;
      const subscriptions = await getParentSubscriptionsForEleve(data.eleveId);

      if (subscriptions.length > 0) {
        const notifBody = `Un parent bénévole a été assigné pour la prise en charge`;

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
          logger.error('❌ [assignerPriseEnCharge] Erreur envoi notification:', error);
          return { sent: 0, failed: subscriptions.length };
        });

        logger.log(`✅ [assignerPriseEnCharge] Résultat: ${result.sent} envoyées`);
      }
    }

    revalidatePath('/admin/prises-en-charge');
    revalidatePath(`/admin/eleves/${data.eleveId}`);

    return {
      success: true,
      data: priseEnCharge,
    };
  } catch (error) {
    logger.error('Erreur assignerPriseEnCharge:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de l\'assignation',
    };
  }
}

/**
 * Supprimer une prise en charge (ADMIN uniquement)
 * Note: On supprime complètement, pas d'historique
 */
export async function terminerPriseEnCharge(
  priseEnChargeId: string,
  noteAdmin?: string
): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    // Récupérer l'élève concerné avant de supprimer la prise en charge
    const { data: priseEnCharge, error: fetchError } = await supabase
      .from('prises_en_charge')
      .select('eleve_id')
      .eq('id', priseEnChargeId)
      .maybeSingle();

    const priseData = priseEnCharge as any;
    if (fetchError || !priseData) {
      return { success: false, error: 'Prise en charge non trouvée' };
    }

    // Supprimer complètement la prise en charge (pas d'historique)
    const { error } = await supabase
      .from('prises_en_charge')
      .delete()
      .eq('id', priseEnChargeId);

    if (error) throw error;

    // Remettre l'élève en état "besoin_prise_en_charge = true" pour pouvoir le réassigner
    const { error: updateEleveError } = await (supabase
      .from('eleves') as any)
      .update({ besoin_prise_en_charge: true })
      .eq('id', priseData.eleve_id);

    if (updateEleveError) {
      logger.error('Erreur mise à jour élève:', updateEleveError);
      // Ne pas bloquer l'opération si cette mise à jour échoue
    }

    revalidatePath('/admin/prises-en-charge');
    revalidatePath(`/admin/eleves/${priseData.eleve_id}`);

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression de la prise en charge',
    };
  }
}

/**
 * Récupérer toutes les prises en charge (ADMIN)
 */
export async function getAllPrisesEnCharge(): Promise<ActionResult<PriseEnChargeAvecDetails[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    const { data: prisesEnCharge, error } = await supabase
      .from('prises_en_charge')
      .select(`
        *,
        eleve:eleves!eleve_id (
          id,
          nom,
          prenom,
          date_naissance,
          formule_inscription,
          classe_id,
          classe:classes!eleves_classe_id_fkey (nom, niveau)
        ),
        parent_eleve:eleves!parent_eleve_id (
          id,
          nom,
          prenom
        )
      `)
      .order('date_demande', { ascending: false });

    if (error) throw error;

    return {
      success: true,
      data: prisesEnCharge as unknown as PriseEnChargeAvecDetails[],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

// =====================================================
// ACTIONS PARENT - GÉRER SES PRISES EN CHARGE
// =====================================================

/**
 * Mettre à jour son profil pour accepter/refuser les prises en charge
 */
export async function updateAcceptePriseEnCharge(accepte: boolean): Promise<ActionResult<void>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'parent') {
      return { success: false, error: 'Accès réservé aux parents' };
    }

    const supabase = await createClient();

    const { error } = await (supabase
      .from('professeur_accounts') as any)
      .update({ accepte_prise_en_charge: accepte })
      .eq('id', account.id);

    if (error) throw error;

    revalidatePath('/parent/profil');
    revalidatePath('/parent/dashboard');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la mise à jour',
    };
  }
}

/**
 * Récupérer les prises en charge du parent connecté
 */
export async function getMesPrisesEnCharge(): Promise<ActionResult<PriseEnChargeAvecDetails[]>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'parent') {
      return { success: false, error: 'Accès réservé aux parents' };
    }

    const supabase = await createClient();

    const { data: prisesEnCharge, error } = await supabase
      .from('prises_en_charge')
      .select(`
        *,
        eleve:eleves!eleve_id (
          id,
          nom,
          prenom,
          date_naissance,
          formule_inscription,
          classe_id,
          classe:classes!eleves_classe_id_fkey (nom, niveau)
        )
      `)
      .eq('parent_responsable_id', account.id)
      .order('date_demande', { ascending: false });

    if (error) throw error;

    // Note: Les parents ne voient PAS les infos du parent biologique (RLS)
    return {
      success: true,
      data: prisesEnCharge as unknown as PriseEnChargeAvecDetails[],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

/**
 * Répondre à une demande de prise en charge (accepter/refuser)
 */
export async function repondrePriseEnCharge(
  priseEnChargeId: string,
  accepte: boolean,
  noteParent?: string
): Promise<ActionResult<void>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'parent') {
      return { success: false, error: 'Accès réservé aux parents' };
    }

    const supabase = await createClient();

    // Vérifier que cette prise en charge appartient au parent
    const { data: priseEnCharge, error: checkError } = await supabase
      .from('prises_en_charge')
      .select('statut, parent_responsable_id')
      .eq('id', priseEnChargeId)
      .maybeSingle();

    const priseData2 = priseEnCharge as any;
    if (checkError || !priseData2) {
      return { success: false, error: 'Prise en charge non trouvée' };
    }

    if (priseData2.parent_responsable_id !== account.id) {
      return { success: false, error: 'Accès refusé' };
    }

    if (priseData2.statut !== 'en_attente') {
      return { success: false, error: 'Vous avez déjà répondu à cette demande' };
    }

    // Mettre à jour le statut
    const { error: updateError } = await (supabase
      .from('prises_en_charge') as any)
      .update({
        statut: accepte ? 'accepte' : 'refuse',
        date_reponse: new Date().toISOString(),
        note_parent: noteParent || null,
        actif: accepte, // Active seulement si accepté
      })
      .eq('id', priseEnChargeId);

    if (updateError) throw updateError;

    // Notifier le parent de l'élève pris en charge
    logger.log('📤 [repondrePriseEnCharge] Préparation notification');

    // Récupérer les infos de la prise en charge
    const { data: priseEnChargeNotif } = await supabase
      .from('prises_en_charge')
      .select('eleve_id, eleve:eleves!eleve_id(id, nom, prenom)')
      .eq('id', priseEnChargeId)
      .maybeSingle();

    if (priseEnChargeNotif?.eleve_id) {
      const eleve = (priseEnChargeNotif.eleve as any);
      const eleveNom = `${eleve.prenom} ${eleve.nom}`;

      const subscriptions = await getParentSubscriptionsForEleve(priseEnChargeNotif.eleve_id);

      if (subscriptions.length > 0) {
        const notifBody = accepte
          ? `Prise en charge acceptée pour ${eleveNom} ✅`
          : `Prise en charge refusée pour ${eleveNom} ❌`;

        const result = await sendPushToSubscriptions(subscriptions, {
          title: 'Réponse prise en charge',
          body: notifBody,
          icon: '/icon-192x192.png',
          data: {
            type: 'deduction',
            eleveId: eleve.id,
            url: '/parent/dashboard',
          },
        }).catch((error) => {
          logger.error('❌ [repondrePriseEnCharge] Erreur envoi notification:', error);
          return { sent: 0, failed: subscriptions.length };
        });

        logger.log(`✅ [repondrePriseEnCharge] Résultat: ${result.sent} envoyées`);
      }
    }

    revalidatePath('/parent/prises-en-charge');
    revalidatePath('/parent/dashboard');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la réponse',
    };
  }
}

/**
 * Vérifier si un parent biologique a un enfant pris en charge
 */
export async function getEnfantsPrisEnCharge(): Promise<ActionResult<Array<{
  eleve_id: string;
  eleve_nom: string;
  eleve_prenom: string;
  statut_prise_en_charge: string;
  date_debut?: string;
}>>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'parent') {
      return { success: false, error: 'Accès réservé aux parents' };
    }

    const supabase = await createClient();

    // Récupérer les enfants du parent
    const { data: liaisons, error: liaisonsError } = await supabase
      .from('parent_eleves')
      .select('eleve_id')
      .eq('parent_account_id', account.id)
      .eq('actif', true);

    if (liaisonsError) throw liaisonsError;
    if (!liaisons || liaisons.length === 0) {
      return { success: true, data: [] };
    }

    const eleveIds = liaisons.map((l: any) => l.eleve_id);

    // Vérifier si ces enfants ont des prises en charge actives
    const { data: prisesEnCharge, error: prisesError } = await supabase
      .from('prises_en_charge')
      .select(`
        eleve_id,
        statut,
        date_reponse,
        eleve:eleves!eleve_id (nom, prenom)
      `)
      .in('eleve_id', eleveIds)
      .in('statut', ['en_attente', 'accepte']);

    if (prisesError) throw prisesError;

    const result = prisesEnCharge?.map((pc: any) => ({
      eleve_id: pc.eleve_id,
      eleve_nom: pc.eleve?.nom || '',
      eleve_prenom: pc.eleve?.prenom || '',
      statut_prise_en_charge: pc.statut,
      date_debut: pc.date_reponse || undefined,
    })) || [];

    return {
      success: true,
      data: result,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la vérification',
    };
  }
}
