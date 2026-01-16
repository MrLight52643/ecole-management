'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import { getCurrentUserOrganisationId, getCurrentUserOrganisationType } from '@/lib/helpers/organisation';
import { getParentSubscriptionsForEleve } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
import { logger } from '@/lib/utils/logger';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

// Types pour les récitations
export type NoteRecitation = 'a_refaire' | 'assez_bien' | 'bien' | 'tres_bien' | 'excellent';

export type Recitation = {
  id: string;
  eleve_id: string;
  professeur_id: string;
  classe_id: string;
  sourate_debut_numero: number;
  sourate_debut_nom: string;
  sourate_fin_numero: number;
  sourate_fin_nom: string;
  verset_debut: number;
  verset_fin: number;
  note: NoteRecitation;
  remarque: string | null;
  date_recitation: string;
  created_at: string;
  updated_at: string;
};

export type RecitationAvecDetails = Recitation & {
  eleve: { prenom: string; nom: string } | null;
  professeur: { nom: string; prenom: string } | null;
  classe: { nom: string } | null;
};

export type DerniereProgression = {
  sourate_debut_numero: number;
  sourate_debut_nom: string;
  sourate_fin_numero: number;
  sourate_fin_nom: string;
  dernier_verset_fin: number;
};

// Types pour les évaluations arabe
export type EvaluationArabe = {
  id: string;
  eleve_id: string;
  professeur_id: string;
  classe_id: string;
  date_evaluation: string;
  appreciation: string;
  commentaire: string | null;
  created_at: string;
  updated_at: string;
  organisation_id: string | null;
};

export type EvaluationArabeAvecDetails = EvaluationArabe & {
  eleve: { prenom: string; nom: string } | null;
  professeur: { nom: string; prenom: string } | null;
  classe: { nom: string } | null;
};

// Type unifié pour affichage
export type RecitationOuEvaluation =
  | (RecitationAvecDetails & { type: 'coran' })
  | (EvaluationArabeAvecDetails & { type: 'arabe' });

// =====================================================
// CRÉATION RÉCITATION (Professeur)
// =====================================================

/**
 * Créer une nouvelle récitation pour un élève
 */
export async function creerRecitation(data: {
  eleveId: string;
  classeId: string;
  sourateDebutNumero: number;
  sourateDebutNom: string;
  sourateFinNumero: number;
  sourateFinNom: string;
  versetDebut: number;
  versetFin: number;
  note: NoteRecitation;
  remarque?: string;
}): Promise<ActionResult<Recitation>> {
  try {
    logger.log('🚀 [creerRecitation] Début création récitation:', data);

    const account = await getCurrentAccount();
    if (!account) {
      logger.error('❌ [creerRecitation] Non authentifié');
      return { success: false, error: 'Non authentifié' };
    }
    logger.log('🔍 [creerRecitation] Account:', account);

    const role = await getCurrentUserRole();
    logger.log('🔍 [creerRecitation] Role:', role);

    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    const supabase = await createClient();

    // Utiliser directement professeur_id de professeur_accounts
    const professeurId = account.professeur_id;
    logger.log('🔍 [creerRecitation] Professeur ID (depuis account):', professeurId);

    if (!professeurId && role === 'professeur') {
      logger.error('❌ [creerRecitation] professeur_id manquant dans professeur_accounts');
      return { success: false, error: 'Profil professeur non trouvé' };
    }

    // Vérifier que le professeur est bien affecté à cette classe (si professeur)
    if (role === 'professeur') {
      const { data: affectation } = await supabase
        .from('affectations_profs_classes')
        .select('id')
        .eq('professeur_id', professeurId)
        .eq('classe_id', data.classeId)
        .eq('actif', true)
        .maybeSingle();

      logger.log('🔍 [creerRecitation] Affectation:', affectation);

      if (!affectation) {
        logger.error('❌ [creerRecitation] Pas affecté à cette classe');
        return { success: false, error: 'Vous n\'êtes pas affecté à cette classe' };
      }
    }

    // Validations
    if (data.sourateDebutNumero < 1 || data.sourateDebutNumero > 114) {
      return { success: false, error: 'Numéro de sourate de début invalide (1-114)' };
    }

    if (data.sourateFinNumero < 1 || data.sourateFinNumero > 114) {
      return { success: false, error: 'Numéro de sourate de fin invalide (1-114)' };
    }

    if (data.sourateFinNumero < data.sourateDebutNumero) {
      return { success: false, error: 'La sourate de fin doit être >= à la sourate de début' };
    }

    if (data.versetDebut < 1) {
      return { success: false, error: 'Verset de début invalide' };
    }

    if (data.versetFin < 1) {
      return { success: false, error: 'Verset de fin invalide' };
    }

    // Si même sourate, vérifier que verset_fin >= verset_debut
    if (data.sourateDebutNumero === data.sourateFinNumero && data.versetFin < data.versetDebut) {
      return { success: false, error: 'Verset de fin doit être >= verset de début pour une même sourate' };
    }

    // Récupérer l'organisation
    const organisationId = await getCurrentUserOrganisationId();
    logger.log('🔍 [creerRecitation] Organisation ID:', organisationId);

    const insertData = {
      eleve_id: data.eleveId,
      professeur_id: professeurId || account.professeur_id!,
      classe_id: data.classeId,
      sourate_debut_numero: data.sourateDebutNumero,
      sourate_debut_nom: data.sourateDebutNom,
      sourate_fin_numero: data.sourateFinNumero,
      sourate_fin_nom: data.sourateFinNom,
      verset_debut: data.versetDebut,
      verset_fin: data.versetFin,
      note: data.note,
      remarque: data.remarque || null,
      organisation_id: organisationId || undefined,
    };
    logger.log('📝 [creerRecitation] Données à insérer:', insertData);

    // Créer la récitation
    logger.log('⏳ [creerRecitation] Insertion dans Supabase...');
    const { data: recitation, error } = await (supabase
      .from('recitations_coran') as any)
      .insert(insertData)
      .select()
      .maybeSingle();

    if (error) {
      logger.error('❌ [creerRecitation] Erreur insertion:', error);
      throw error;
    }

    logger.log('✅ [creerRecitation] Récitation créée:', recitation);

    // Envoyer notification push aux parents
    const { data: eleve } = await supabase
      .from('eleves')
      .select('nom, prenom')
      .eq('id', data.eleveId)
      .maybeSingle();

    if (eleve) {
      const eleveNom = `${eleve.prenom} ${eleve.nom}`;
      const subscriptions = await getParentSubscriptionsForEleve(data.eleveId);

      if (subscriptions.length > 0) {
        const notifBody = `a récité ${data.sourateDebutNom} (v.${data.versetDebut}-${data.versetFin}) - Note: ${data.note}`;

        await sendPushToSubscriptions(subscriptions, {
          title: `Nouvelle récitation - ${eleveNom}`,
          body: notifBody,
          icon: '/icon-192x192.png',
          data: {
            type: 'recitation',
            eleveId: data.eleveId,
            url: `/parent/enfants/${data.eleveId}`,
          },
        }).catch((error) => {
          logger.error('[creerRecitation] Erreur envoi notification:', error);
        });
      }
    }

    revalidatePath('/prof/recitations');
    revalidatePath(`/prof/eleves/${data.eleveId}`);
    revalidatePath(`/parent/enfants/${data.eleveId}`);

    return {
      success: true,
      data: recitation as Recitation,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la création',
    };
  }
}

// =====================================================
// LECTURE RÉCITATIONS
// =====================================================

/**
 * Récupérer les récitations d'un élève (Professeur ou Parent)
 */
export async function getRecitationsEleve(
  eleveId: string,
  options?: {
    limit?: number;
    sourateNumero?: number;
  }
): Promise<ActionResult<RecitationAvecDetails[]>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (!role) {
      return { success: false, error: 'Rôle non défini' };
    }

    const supabase = await createClient();

    // Vérifier accès selon le rôle
    if (role === 'parent') {
      const { data: liaison } = await supabase
        .from('parent_eleves')
        .select('id')
        .eq('parent_account_id', account.id)
        .eq('eleve_id', eleveId)
        .eq('actif', true)
        .maybeSingle();

      if (!liaison) {
        return { success: false, error: 'Accès refusé' };
      }
    } else if (role === 'professeur') {
      // Vérifier que l'élève est dans une classe du professeur
      const { data: affectation } = await supabase
        .from('eleves')
        .select('classe_id')
        .eq('id', eleveId)
        .maybeSingle();

      const affData = affectation as any;
      if (!affData?.classe_id) {
        return { success: false, error: 'Élève sans classe' };
      }

      const { data: profAffectation } = await supabase
        .from('affectations_profs_classes')
        .select('id')
        .eq('professeur_id', account.professeur_id!)
        .eq('classe_id', affData.classe_id)
        .eq('actif', true)
        .maybeSingle();

      if (!profAffectation) {
        return { success: false, error: 'Accès refusé' };
      }
    }

    // Construire la query
    let query = supabase
      .from('recitations_coran')
      .select(`
        *,
        eleve:eleves!eleve_id (prenom, nom),
        professeur:professeurs!professeur_id (nom, prenom),
        classe:classes!classe_id (nom)
      `)
      .eq('eleve_id', eleveId)
      .order('date_recitation', { ascending: false });

    if (options?.sourateNumero) {
      query = query.eq('sourate_numero', options.sourateNumero);
    }

    if (options?.limit) {
      query = query.limit(options.limit);
    }

    const { data: recitations, error } = await query;

    if (error) throw error;

    return {
      success: true,
      data: recitations as RecitationAvecDetails[],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

/**
 * Récupérer les récitations d'une classe (Professeur)
 */
export async function getRecitationsClasse(
  classeId: string,
  options?: {
    dateDebut?: string;
    dateFin?: string;
  }
): Promise<ActionResult<RecitationAvecDetails[]>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    const supabase = await createClient();

    // Vérifier affectation si professeur
    if (role === 'professeur') {
      const { data: affectation } = await supabase
        .from('affectations_profs_classes')
        .select('id')
        .eq('professeur_id', account.professeur_id!)
        .eq('classe_id', classeId)
        .eq('actif', true)
        .maybeSingle();

      if (!affectation) {
        return { success: false, error: 'Accès refusé' };
      }
    }

    let query = supabase
      .from('recitations_coran')
      .select(`
        *,
        eleve:eleves!eleve_id (prenom, nom),
        professeur:professeurs!professeur_id (nom, prenom),
        classe:classes!classe_id (nom)
      `)
      .eq('classe_id', classeId)
      .order('date_recitation', { ascending: false });

    if (options?.dateDebut) {
      query = query.gte('date_recitation', options.dateDebut);
    }
    if (options?.dateFin) {
      query = query.lte('date_recitation', options.dateFin);
    }

    const { data: recitations, error } = await query;

    if (error) throw error;

    return {
      success: true,
      data: recitations as RecitationAvecDetails[],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

// =====================================================
// MÉMOIRE PROGRESSION
// =====================================================

/**
 * Récupérer la dernière progression d'un élève pour suggérer la suite
 */
export async function getDerniereProgression(
  eleveId: string
): Promise<ActionResult<DerniereProgression | null>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    const supabase = await createClient();

    // Appeler la fonction PostgreSQL
    const { data, error } = await (supabase as any)
      .rpc('get_derniere_progression_eleve', { p_eleve_id: eleveId });

    if (error) throw error;

    // Si aucune progression trouvée, retourner null
    if (!data || data.length === 0) {
      return { success: true, data: null };
    }

    return {
      success: true,
      data: data[0] as DerniereProgression,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

// =====================================================
// MODIFICATION / SUPPRESSION
// =====================================================

/**
 * Modifier une récitation existante
 */
export async function modifierRecitation(
  recitationId: string,
  data: {
    note?: NoteRecitation;
    remarque?: string;
  }
): Promise<ActionResult<Recitation>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    const supabase = await createClient();

    // Vérifier que la récitation appartient au professeur (si professeur)
    if (role === 'professeur') {
      const { data: recitation } = await supabase
        .from('recitations_coran')
        .select('professeur_id, eleve_id')
        .eq('id', recitationId)
        .maybeSingle();

      const recData = recitation as any;
      if (!recData || recData.professeur_id !== account.professeur_id) {
        return { success: false, error: 'Accès refusé' };
      }
    }

    const updateData: any = {};
    if (data.note) updateData.note = data.note;
    if (data.remarque !== undefined) updateData.remarque = data.remarque;

    const { data: updated, error } = await (supabase
      .from('recitations_coran') as any)
      .update(updateData)
      .eq('id', recitationId)
      .select()
      .maybeSingle();

    if (error) throw error;

    revalidatePath('/prof/recitations');

    return {
      success: true,
      data: updated as Recitation,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la modification',
    };
  }
}

/**
 * Supprimer une récitation
 */
export async function supprimerRecitation(recitationId: string): Promise<ActionResult<void>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    const supabase = await createClient();

    // Vérifier appartenance si professeur
    if (role === 'professeur') {
      const { data: recitation } = await supabase
        .from('recitations_coran')
        .select('professeur_id')
        .eq('id', recitationId)
        .maybeSingle();

      const recData2 = recitation as any;
      if (!recData2 || recData2.professeur_id !== account.professeur_id) {
        return { success: false, error: 'Accès refusé' };
      }
    }

    const { error } = await supabase
      .from('recitations_coran')
      .delete()
      .eq('id', recitationId);

    if (error) throw error;

    revalidatePath('/prof/recitations');
    revalidatePath('/admin/recitations');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression',
    };
  }
}

// =====================================================
// ÉVALUATIONS ARABE - CRUD
// =====================================================

/**
 * Créer une évaluation arabe
 */
export async function creerEvaluationArabe(data: {
  eleveId: string;
  classeId: string;
  appreciation: string;
  commentaire?: string;
  dateEvaluation?: string;
}): Promise<ActionResult<EvaluationArabe>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    const supabase = await createClient();
    const professeurId = account.professeur_id;

    if (!professeurId && role === 'professeur') {
      return { success: false, error: 'Profil professeur non trouvé' };
    }

    // Vérifier affectation si professeur
    if (role === 'professeur') {
      const { data: affectation } = await supabase
        .from('affectations_profs_classes')
        .select('id')
        .eq('professeur_id', professeurId)
        .eq('classe_id', data.classeId)
        .eq('actif', true)
        .maybeSingle();

      if (!affectation) {
        return { success: false, error: 'Vous n\'êtes pas affecté à cette classe' };
      }
    }

    const organisationId = await getCurrentUserOrganisationId();

    const insertData = {
      eleve_id: data.eleveId,
      professeur_id: professeurId || account.professeur_id!,
      classe_id: data.classeId,
      appreciation: data.appreciation,
      commentaire: data.commentaire || '',
      date_evaluation: data.dateEvaluation || new Date().toISOString().split('T')[0],
      organisation_id: organisationId!,
    };

    const { data: evaluation, error } = await supabase
      .from('evaluations_arabe')
      .insert(insertData)
      .select()
      .maybeSingle();

    if (error) throw error;

    // Envoyer notification push aux parents
    const { data: eleve } = await supabase
      .from('eleves')
      .select('nom, prenom')
      .eq('id', data.eleveId)
      .maybeSingle();

    if (eleve) {
      const eleveNom = `${eleve.prenom} ${eleve.nom}`;
      const subscriptions = await getParentSubscriptionsForEleve(data.eleveId);

      if (subscriptions.length > 0) {
        logger.log(`📤 [creerEvaluationArabe] Envoi notification pour ${eleveNom}`);

        const notifBody = `Évaluation arabe: ${data.appreciation}${data.commentaire ? ` - ${data.commentaire.substring(0, 30)}...` : ''}`;

        await sendPushToSubscriptions(subscriptions, {
          title: `Évaluation - ${eleveNom}`,
          body: notifBody,
          icon: '/icon-192x192.png',
          data: {
            type: 'recitation',
            eleveId: data.eleveId,
            url: `/parent/enfants/${data.eleveId}`,
          },
        }).catch((error) => {
          logger.error('[creerEvaluationArabe] Erreur envoi notification:', error);
        });

        logger.log(`✅ [creerEvaluationArabe] Notification envoyée`);
      } else {
        logger.log(`⚠️ [creerEvaluationArabe] Aucune subscription pour ${eleveNom}`);
      }
    }

    revalidatePath('/admin/recitations');
    revalidatePath(`/parent/enfants/${data.eleveId}`);

    return {
      success: true,
      data: evaluation as EvaluationArabe,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la création',
    };
  }
}

/**
 * Modifier une évaluation arabe
 */
export async function modifierEvaluationArabe(
  evaluationId: string,
  data: {
    appreciation?: string;
    commentaire?: string;
    dateEvaluation?: string;
  }
): Promise<ActionResult<EvaluationArabe>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    const supabase = await createClient();

    // Vérifier appartenance si professeur
    if (role === 'professeur') {
      const { data: evaluation } = await supabase
        .from('evaluations_arabe')
        .select('professeur_id')
        .eq('id', evaluationId)
        .maybeSingle();

      const evalData = evaluation as any;
      if (!evalData || evalData.professeur_id !== account.professeur_id) {
        return { success: false, error: 'Accès refusé' };
      }
    }

    const updateData: any = {};
    if (data.appreciation) updateData.appreciation = data.appreciation;
    if (data.commentaire !== undefined) updateData.commentaire = data.commentaire;
    if (data.dateEvaluation) updateData.date_evaluation = data.dateEvaluation;

    const { data: updated, error } = await supabase
      .from('evaluations_arabe')
      .update(updateData)
      .eq('id', evaluationId)
      .select()
      .maybeSingle();

    if (error) throw error;

    revalidatePath('/admin/recitations');

    return {
      success: true,
      data: updated as EvaluationArabe,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la modification',
    };
  }
}

/**
 * Supprimer une évaluation arabe
 */
export async function supprimerEvaluationArabe(evaluationId: string): Promise<ActionResult<void>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    const supabase = await createClient();

    // Vérifier appartenance si professeur
    if (role === 'professeur') {
      const { data: evaluation } = await supabase
        .from('evaluations_arabe')
        .select('professeur_id')
        .eq('id', evaluationId)
        .maybeSingle();

      const evalData = evaluation as any;
      if (!evalData || evalData.professeur_id !== account.professeur_id) {
        return { success: false, error: 'Accès refusé' };
      }
    }

    const { error } = await supabase
      .from('evaluations_arabe')
      .delete()
      .eq('id', evaluationId);

    if (error) throw error;

    revalidatePath('/admin/recitations');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression',
    };
  }
}

// =====================================================
// RÉCUPÉRATION PAR DATE (ADMIN)
// =====================================================

/**
 * Récupérer toutes les récitations et évaluations pour une date donnée
 * Groupées par classe - Filtrées par organisation de l'admin
 */
export async function getRecitationsParDate(
  date: string
): Promise<ActionResult<Record<string, RecitationOuEvaluation[]>>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux admins' };
    }

    const supabase = await createClient();

    // Récupérer l'organisation de l'admin
    const organisationId = await getCurrentUserOrganisationId();

    // Récitations Coran - filtrées par organisation
    let queryRecitations = supabase
      .from('recitations_coran')
      .select(`
        *,
        eleve:eleves!eleve_id (prenom, nom),
        professeur:professeurs!professeur_id (nom, prenom),
        classe:classes!classe_id (nom)
      `)
      .eq('date_recitation', date)
      .order('created_at', { ascending: false });

    if (organisationId) {
      queryRecitations = queryRecitations.eq('organisation_id', organisationId);
    }

    const { data: recitationsCoran, error: errorCoran } = await queryRecitations;

    if (errorCoran) throw errorCoran;

    // Évaluations Arabe - filtrées par organisation
    let queryEvaluations = supabase
      .from('evaluations_arabe')
      .select(`
        *,
        eleve:eleves!eleve_id (prenom, nom),
        professeur:professeurs!professeur_id (nom, prenom),
        classe:classes!classe_id (nom)
      `)
      .eq('date_evaluation', date)
      .order('created_at', { ascending: false });

    if (organisationId) {
      queryEvaluations = queryEvaluations.eq('organisation_id', organisationId);
    }

    const { data: evaluationsArabe, error: errorArabe } = await queryEvaluations;

    if (errorArabe) throw errorArabe;

    // Fusionner et typer
    const recitationsAvecType: RecitationOuEvaluation[] = [
      ...(recitationsCoran || []).map(r => ({ ...r, note: r.note as NoteRecitation, type: 'coran' as const })),
      ...(evaluationsArabe || []).map(e => ({ ...e, type: 'arabe' as const })),
    ] as RecitationOuEvaluation[];

    // Grouper par classe
    const parClasse: Record<string, RecitationOuEvaluation[]> = {};

    recitationsAvecType.forEach(item => {
      const classeNom = (item as any).classe?.nom || 'Sans classe';
      if (!parClasse[classeNom]) {
        parClasse[classeNom] = [];
      }
      parClasse[classeNom].push(item);
    });

    return {
      success: true,
      data: parClasse,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

// =====================================================
// UTILITAIRES
// =====================================================

// =====================================================
// RÉCITATIONS POUR PARENT
// =====================================================

/**
 * Récupérer les récitations des enfants d'un parent pour une date donnée
 */
export async function getRecitationsForParentByDate(
  date: string
): Promise<ActionResult<{
  recitations: RecitationAvecDetails[];
  enfants: { id: string; nom: string; prenom: string; classe?: { nom: string } }[];
}>> {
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
      .select(`
        eleve:eleves!eleve_id (
          id,
          nom,
          prenom,
          classe:classes!classe_id (nom)
        )
      `)
      .eq('parent_account_id', account.id)
      .eq('actif', true);

    if (liaisonsError) throw liaisonsError;

    const enfants = (liaisons || [])
      .map((l: any) => l.eleve)
      .filter(Boolean);

    if (enfants.length === 0) {
      return {
        success: true,
        data: { recitations: [], enfants: [] },
      };
    }

    const eleveIds = enfants.map((e: any) => e.id);

    // Récupérer les récitations pour ces enfants à cette date
    const { data: recitations, error: recError } = await supabase
      .from('recitations_coran')
      .select(`
        *,
        eleve:eleves!eleve_id (prenom, nom),
        professeur:professeurs!professeur_id (nom, prenom),
        classe:classes!classe_id (nom)
      `)
      .in('eleve_id', eleveIds)
      .eq('date_recitation', date)
      .order('created_at', { ascending: false });

    if (recError) throw recError;

    return {
      success: true,
      data: {
        recitations: (recitations || []) as RecitationAvecDetails[],
        enfants,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

/**
 * Récupérer toutes les récitations des enfants d'un parent (sans filtre de date)
 */
export async function getAllRecitationsForParent(): Promise<ActionResult<{
  recitations: RecitationAvecDetails[];
  enfants: { id: string; nom: string; prenom: string; classe?: { nom: string } }[];
}>> {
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
      .select(`
        eleve:eleves!eleve_id (
          id,
          nom,
          prenom,
          classe:classes!classe_id (nom)
        )
      `)
      .eq('parent_account_id', account.id)
      .eq('actif', true);

    if (liaisonsError) throw liaisonsError;

    const enfants = (liaisons || [])
      .map((l: any) => l.eleve)
      .filter(Boolean);

    if (enfants.length === 0) {
      return {
        success: true,
        data: { recitations: [], enfants: [] },
      };
    }

    const eleveIds = enfants.map((e: any) => e.id);

    // Récupérer toutes les récitations pour ces enfants (30 derniers jours)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const { data: recitations, error: recError } = await supabase
      .from('recitations_coran')
      .select(`
        *,
        eleve:eleves!eleve_id (prenom, nom),
        professeur:professeurs!professeur_id (nom, prenom),
        classe:classes!classe_id (nom)
      `)
      .in('eleve_id', eleveIds)
      .gte('date_recitation', thirtyDaysAgo.toISOString().split('T')[0])
      .order('date_recitation', { ascending: false });

    if (recError) throw recError;

    return {
      success: true,
      data: {
        recitations: (recitations || []) as RecitationAvecDetails[],
        enfants,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

// =====================================================
// UTILITAIRES
// =====================================================

/**
 * Récupérer le type d'organisation de l'utilisateur connecté (pour l'UI)
 */
export async function getOrganisationType(): Promise<ActionResult<'coran' | 'arabe' | null>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const organisationType = await getCurrentUserOrganisationType();

    return {
      success: true,
      data: organisationType,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur',
    };
  }
}

/**
 * Récupérer toutes les classes - filtrées par organisation de l'admin
 */
export async function getClasses(): Promise<ActionResult<{ id: string; nom: string }[]>> {
  try {
    const supabase = await createClient();

    // Récupérer l'organisation de l'utilisateur connecté
    const organisationId = await getCurrentUserOrganisationId();

    let query = supabase
      .from('classes')
      .select('id, nom')
      .order('nom');

    if (organisationId) {
      query = query.eq('organisation_id', organisationId);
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
      error: error instanceof Error ? error.message : 'Erreur',
    };
  }
}

/**
 * Récupérer les élèves d'une classe
 */
export async function getElevesParClasse(
  classeId: string
): Promise<ActionResult<{ id: string; prenom: string; nom: string }[]>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('eleves')
      .select('id, prenom, nom')
      .eq('classe_id', classeId)
      .eq('actif', true)
      .order('nom');

    if (error) throw error;

    return {
      success: true,
      data: data || [],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur',
    };
  }
}

/**
 * Récupérer tous les professeurs
 */
export async function getProfesseurs(): Promise<
  ActionResult<{ id: string; prenom: string; nom: string }[]>
> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('professeurs')
      .select('id, prenom, nom')
      .eq('actif', true)
      .order('nom');

    if (error) throw error;

    return {
      success: true,
      data: data || [],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur',
    };
  }
}
