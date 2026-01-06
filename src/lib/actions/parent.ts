'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import type { Tables } from '@/types/database.types';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

type Eleve = Tables<'eleves'>;
type Presence = Tables<'presences'>;
type Justification = Tables<'justifications'>;
type ParentEleve = Tables<'parent_eleves'>;

// =====================================================
// Types étendus avec relations
// =====================================================

type EleveAvecClasse = Eleve & {
  classe: { nom: string; niveau: string | null } | null;
};

type PresenceAvecDetails = Presence & {
  classe: { nom: string } | null;
};

type EnfantAvecStats = EleveAvecClasse & {
  total_presences: number;
  total_absences: number;
  total_retards: number;
  absences_non_justifiees: number;
  taux_presence: number;
};

type JustificationAvecDetails = Justification & {
  presence: PresenceAvecDetails | null;
  eleve: { prenom: string; nom: string } | null;
};

// =====================================================
// RÉCUPÉRATION ENFANTS DU PARENT
// =====================================================

/**
 * Récupère le nombre total d'absences non justifiées pour tous les enfants
 */
export async function getAbsencesNonJustifiees(): Promise<ActionResult<number>> {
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

    // Récupérer les IDs des enfants
    const { data: liaisons, error: liaisonsError } = await supabase
      .from('parent_eleves')
      .select('eleve_id')
      .eq('parent_account_id', account.id)
      .eq('actif', true);

    if (liaisonsError) throw liaisonsError;
    if (!liaisons || liaisons.length === 0) {
      return { success: true, data: 0 };
    }

    const eleveIds = liaisons.map((l: any) => l.eleve_id);

    // Compter absences non justifiées
    const { data: presences, error: presencesError } = await supabase
      .from('presences')
      .select('id')
      .in('eleve_id', eleveIds)
      .eq('statut', 'absent')
      .eq('justifie', false);

    if (presencesError) throw presencesError;

    return {
      success: true,
      data: presences?.length || 0,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des absences',
    };
  }
}

/**
 * Récupère tous les enfants du parent connecté
 */
export async function getMesEnfants(): Promise<ActionResult<EleveAvecClasse[]>> {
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

    // Récupérer les enfants du parent via la table de liaison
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

    // Récupérer les détails des enfants avec leur classe
    const { data: enfants, error: enfantsError } = await supabase
      .from('eleves')
      .select(`
        id,
        prenom,
        nom,
        date_naissance,
        formule_inscription,
        classe_id,
        classes!eleves_classe_id_fkey(nom, niveau)
      `)
      .in('id', eleveIds)
      .eq('actif', true)
      .order('prenom');

    if (enfantsError) throw enfantsError;

    // Transformer les données pour renommer 'classes' en 'classe'
    const enfantsFormates = enfants?.map((e: any) => ({
      ...e,
      classe: e.classes || null,
    })) || [];

    return {
      success: true,
      data: enfantsFormates as EleveAvecClasse[],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des enfants',
    };
  }
}

/**
 * Récupère un enfant spécifique avec statistiques complètes
 */
export async function getEnfantAvecStats(enfantId: string): Promise<ActionResult<EnfantAvecStats>> {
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

    // Vérifier que le parent a accès à cet enfant
    const { data: liaison, error: liaisonError } = await supabase
      .from('parent_eleves')
      .select('id')
      .eq('parent_account_id', account.id)
      .eq('eleve_id', enfantId)
      .eq('actif', true)
      .single();

    if (liaisonError || !liaison) {
      return { success: false, error: 'Enfant non trouvé ou accès refusé' };
    }

    // Récupérer les infos de l'enfant avec classe
    const { data: enfant, error: enfantError } = await supabase
      .from('eleves')
      .select(`
        *,
        classe:classes!eleves_classe_id_fkey(nom, niveau)
      `)
      .eq('id', enfantId)
      .single();

    if (enfantError) throw enfantError;

    // Calculer les statistiques de présence
    const { data: presences, error: presencesError } = await supabase
      .from('presences')
      .select('statut, justifie')
      .eq('eleve_id', enfantId);

    if (presencesError) throw presencesError;

    const presents_uniquement = presences?.filter((p: any) => p.statut === 'present').length || 0;
    const total_absences = presences?.filter((p: any) => p.statut === 'absent').length || 0;
    const total_retards = presences?.filter((p: any) => p.statut === 'retard').length || 0;
    const absences_non_justifiees = presences?.filter((p: any) => p.statut === 'absent' && !p.justifie).length || 0;

    // Un retard = présent, donc total_presences = present + retard
    const total_presences = presents_uniquement + total_retards;

    // Le total des cours = present + retard + absent (TOUS les statuts)
    const total_cours = presents_uniquement + total_retards + total_absences;

    const taux_presence = total_cours > 0
      ? Math.round((total_presences / total_cours) * 100)
      : 0;

    return {
      success: true,
      data: {
        ...enfant as EleveAvecClasse,
        total_presences,
        total_absences,
        total_retards,
        absences_non_justifiees,
        taux_presence,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération de l\'enfant',
    };
  }
}

// =====================================================
// PRÉSENCES
// =====================================================

/**
 * Récupère l'historique des présences d'un enfant
 */
export async function getPresencesEnfant(
  enfantId: string,
  options?: {
    startDate?: string; // Format: YYYY-MM-DD
    endDate?: string;
    limit?: number;
  }
): Promise<ActionResult<PresenceAvecDetails[]>> {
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

    // Vérifier accès
    const { data: liaison } = await supabase
      .from('parent_eleves')
      .select('id')
      .eq('parent_account_id', account.id)
      .eq('eleve_id', enfantId)
      .eq('actif', true)
      .single();

    if (!liaison) {
      return { success: false, error: 'Accès refusé' };
    }

    // Construire la query
    let query = supabase
      .from('presences')
      .select(`
        *,
        classe:classe_id (nom)
      `)
      .eq('eleve_id', enfantId)
      .order('date', { ascending: false });

    // Filtres optionnels
    if (options?.startDate) {
      query = query.gte('date', options.startDate);
    }
    if (options?.endDate) {
      query = query.lte('date', options.endDate);
    }
    if (options?.limit) {
      query = query.limit(options.limit);
    }

    const { data: presences, error } = await query;

    if (error) throw error;

    return {
      success: true,
      data: presences as PresenceAvecDetails[],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des présences',
    };
  }
}

// =====================================================
// JUSTIFICATIONS
// =====================================================

/**
 * Récupère les absences justifiables (sans justification existante)
 */
export async function getAbsencesJustifiables(enfantId: string): Promise<ActionResult<PresenceAvecDetails[]>> {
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

    // Vérifier accès
    const { data: liaison } = await supabase
      .from('parent_eleves')
      .select('id')
      .eq('parent_account_id', account.id)
      .eq('eleve_id', enfantId)
      .eq('actif', true)
      .single();

    if (!liaison) {
      return { success: false, error: 'Accès refusé' };
    }

    // Récupérer les absences non justifiées
    const { data: absences, error: absencesError } = await supabase
      .from('presences')
      .select(`
        *,
        classe:classe_id (nom)
      `)
      .eq('eleve_id', enfantId)
      .eq('statut', 'absent')
      .eq('justifie', false)
      .order('date', { ascending: false });

    if (absencesError) throw absencesError;

    if (!absences || absences.length === 0) {
      return { success: true, data: [] };
    }

    // Récupérer les justifications existantes pour ces absences
    const presenceIds = absences.map((a: any) => a.id);
    const { data: justifications, error: justifError } = await supabase
      .from('justifications')
      .select('presence_id')
      .in('presence_id', presenceIds);

    if (justifError) throw justifError;

    // Filtrer les absences qui n'ont PAS de justification
    const presencesAvecJustif = new Set(justifications?.map((j: any) => j.presence_id) || []);
    const absencesJustifiables = absences.filter((a: any) => !presencesAvecJustif.has(a.id));

    return {
      success: true,
      data: absencesJustifiables as PresenceAvecDetails[],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des absences',
    };
  }
}

/**
 * Créer une demande de justification d'absence
 */
export async function creerJustification(data: {
  presenceId: string;
  eleveId: string;
  motif: string;
  piecesJointes?: string[]; // URLs Supabase Storage
}): Promise<ActionResult<Justification>> {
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

    // Vérifier que le parent a accès à cet enfant
    const { data: liaison } = await supabase
      .from('parent_eleves')
      .select('id')
      .eq('parent_account_id', account.id)
      .eq('eleve_id', data.eleveId)
      .eq('actif', true)
      .single();

    if (!liaison) {
      return { success: false, error: 'Accès refusé' };
    }

    // Vérifier que la présence existe et est une absence
    const { data: presence, error: presenceError } = await supabase
      .from('presences')
      .select('statut, justifie')
      .eq('id', data.presenceId)
      .eq('eleve_id', data.eleveId)
      .single();

    if (presenceError || !presence) {
      return { success: false, error: 'Présence non trouvée' };
    }

    const presenceData = presence as any;

    if (presenceData.statut !== 'absent') {
      return { success: false, error: 'Seules les absences peuvent être justifiées' };
    }

    if (presenceData.justifie) {
      return { success: false, error: 'Cette absence est déjà justifiée' };
    }

    // Vérifier qu'il n'existe pas déjà une justification pour cette présence
    const { data: justificationExistante, error: justifError } = await supabase
      .from('justifications')
      .select('id, statut')
      .eq('presence_id', data.presenceId)
      .maybeSingle();

    if (justifError) throw justifError;

    if (justificationExistante) {
      const justifData = justificationExistante as any;
      if (justifData.statut === 'en_attente') {
        return { success: false, error: 'Une demande de justification est déjà en attente pour cette absence' };
      } else if (justifData.statut === 'valide') {
        return { success: false, error: 'Cette absence a déjà été justifiée et validée' };
      } else if (justifData.statut === 'refuse') {
        return { success: false, error: 'Une justification pour cette absence a été refusée. Veuillez contacter l\'administration.' };
      }
    }

    // Créer la justification
    const { data: justification, error: justificationError } = await supabase
      .from('justifications')
      .insert({
        presence_id: data.presenceId,
        eleve_id: data.eleveId,
        parent_account_id: account.id,
        motif: data.motif,
        pieces_jointes: data.piecesJointes ? JSON.stringify(data.piecesJointes) : null,
        statut: 'en_attente',
      })
      .select()
      .single();

    if (justificationError) throw justificationError;

    revalidatePath('/parent/justifications');
    revalidatePath(`/parent/enfants/${data.eleveId}`);

    return {
      success: true,
      data: justification,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la création de la justification',
    };
  }
}

/**
 * Récupérer toutes les justifications du parent
 */
export async function getMesJustifications(): Promise<ActionResult<JustificationAvecDetails[]>> {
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

    const { data: justifications, error } = await supabase
      .from('justifications')
      .select(`
        id,
        motif,
        statut,
        date_demande,
        date_traitement,
        raison_refus,
        note_valideur,
        pieces_jointes,
        presence:presences!presence_id (
          date,
          statut,
          classe:classes!classe_id (nom)
        ),
        eleve:eleves!eleve_id (prenom, nom)
      `)
      .eq('parent_account_id', account.id)
      .order('date_demande', { ascending: false });

    if (error) throw error;

    return {
      success: true,
      data: justifications as JustificationAvecDetails[],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des justifications',
    };
  }
}

/**
 * Récupérer les justifications pour un enfant spécifique
 */
export async function getJustificationsEnfant(enfantId: string): Promise<ActionResult<JustificationAvecDetails[]>> {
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

    // Vérifier accès
    const { data: liaison } = await supabase
      .from('parent_eleves')
      .select('id')
      .eq('parent_account_id', account.id)
      .eq('eleve_id', enfantId)
      .eq('actif', true)
      .single();

    if (!liaison) {
      return { success: false, error: 'Accès refusé' };
    }

    const { data: justifications, error } = await supabase
      .from('justifications')
      .select(`
        id,
        motif,
        statut,
        date_demande,
        date_traitement,
        raison_refus,
        note_valideur,
        pieces_jointes,
        presence:presences!presence_id (
          date,
          statut,
          classe:classes!classe_id (nom)
        ),
        eleve:eleves!eleve_id (prenom, nom)
      `)
      .eq('eleve_id', enfantId)
      .eq('parent_account_id', account.id)
      .order('date_demande', { ascending: false });

    if (error) throw error;

    return {
      success: true,
      data: justifications as JustificationAvecDetails[],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des justifications',
    };
  }
}

/**
 * Modifier une justification en attente
 */
export async function modifierJustification(
  justificationId: string,
  data: {
    motif?: string;
    piecesJointes?: string[];
  }
): Promise<ActionResult<Justification>> {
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

    // Vérifier que la justification existe et appartient au parent
    const { data: justification, error: checkError } = await supabase
      .from('justifications')
      .select('statut, parent_account_id, eleve_id')
      .eq('id', justificationId)
      .single();

    if (checkError || !justification) {
      return { success: false, error: 'Justification non trouvée' };
    }

    const justifData = justification as any;
    if (justifData.parent_account_id !== account.id) {
      return { success: false, error: 'Accès refusé' };
    }

    if (justifData.statut !== 'en_attente') {
      return { success: false, error: 'Seules les justifications en attente peuvent être modifiées' };
    }

    // Mettre à jour
    const updateData: any = {};
    if (data.motif !== undefined) updateData.motif = data.motif;
    if (data.piecesJointes !== undefined) {
      updateData.pieces_jointes = JSON.stringify(data.piecesJointes);
    }

    const { data: updated, error: updateError } = await (supabase
      .from('justifications') as any)
      .update(updateData)
      .eq('id', justificationId)
      .select()
      .single();

    if (updateError) throw updateError;

    revalidatePath('/parent/justifications');
    revalidatePath(`/parent/enfants/${justifData.eleve_id}`);

    return {
      success: true,
      data: updated,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la modification',
    };
  }
}

/**
 * Supprimer une justification en attente
 */
export async function supprimerJustification(justificationId: string): Promise<ActionResult<void>> {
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

    // Vérifier la justification
    const { data: justification, error: checkError } = await supabase
      .from('justifications')
      .select('statut, parent_account_id, eleve_id')
      .eq('id', justificationId)
      .single();

    if (checkError || !justification) {
      return { success: false, error: 'Justification non trouvée' };
    }

    const justifData2 = justification as any;
    if (justifData2.parent_account_id !== account.id) {
      return { success: false, error: 'Accès refusé' };
    }

    if (justifData2.statut !== 'en_attente') {
      return { success: false, error: 'Seules les justifications en attente peuvent être supprimées' };
    }

    // Supprimer
    const { error: deleteError } = await (supabase
      .from('justifications') as any)
      .delete()
      .eq('id', justificationId);

    if (deleteError) throw deleteError;

    revalidatePath('/parent/justifications');
    revalidatePath(`/parent/enfants/${justifData2.eleve_id}`);

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression',
    };
  }
}

/**
 * Ajouter un email secondaire (compte parent lié) pour partager l'accès aux enfants
 * Crée un nouveau compte parent et le lie automatiquement à TOUS les enfants du parent actuel
 */
export async function addSecondaryParentAccount(data: {
  nom: string;
  prenom: string;
  email: string;
  password: string;
}): Promise<ActionResult<{ message: string }>> {
  const supabase = await createClient()

  try {
    console.log('[addSecondaryParentAccount] DÉBUT - Données reçues:', { nom: data.nom, prenom: data.prenom, email: data.email })

    // Normaliser l'email (lowercase + trim)
    const normalizedEmail = data.email.toLowerCase().trim()
    console.log('[addSecondaryParentAccount] Email normalisé:', normalizedEmail)

    // 1. Vérifier que l'utilisateur est connecté et récupérer son compte parent
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      console.error('[addSecondaryParentAccount] ERREUR: Utilisateur non authentifié')
      return { success: false, error: 'Non authentifié' }
    }
    console.log('[addSecondaryParentAccount] Utilisateur connecté:', user.id)

    // 2. Récupérer le compte parent actuel
    console.log('[addSecondaryParentAccount] Recherche compte parent pour user_id:', user.id)
    const { data: currentParentAccount, error: accountError } = await supabase
      .from('professeur_accounts')
      .select('id, organisation_id')
      .eq('user_id', user.id)
      .single()

    if (accountError) {
      console.error('[addSecondaryParentAccount] ERREUR récupération compte parent:', accountError)
      return { success: false, error: `Erreur récupération compte: ${accountError.message}` }
    }

    if (!currentParentAccount) {
      console.error('[addSecondaryParentAccount] ERREUR: Compte parent introuvable pour user_id:', user.id)
      return { success: false, error: 'Compte parent introuvable' }
    }
    console.log('[addSecondaryParentAccount] Compte parent trouvé:', currentParentAccount.id, 'org:', currentParentAccount.organisation_id)

    // 3. Récupérer TOUS les enfants du parent actuel
    console.log('[addSecondaryParentAccount] Recherche enfants pour parent_account_id:', currentParentAccount.id)
    const { data: currentChildren, error: childrenError } = await supabase
      .from('parent_eleves')
      .select('eleve_id')
      .eq('parent_account_id', currentParentAccount.id)

    if (childrenError) {
      console.error('[addSecondaryParentAccount] ERREUR récupération enfants:', childrenError)
      return { success: false, error: `Erreur récupération enfants: ${childrenError.message}` }
    }

    if (!currentChildren || currentChildren.length === 0) {
      console.error('[addSecondaryParentAccount] ERREUR: Aucun enfant lié au compte parent:', currentParentAccount.id)
      return { success: false, error: 'Aucun enfant lié à votre compte' }
    }
    console.log('[addSecondaryParentAccount] Nombre d\'enfants trouvés:', currentChildren.length)

    // 4. Vérifier si l'email existe déjà dans auth.users
    console.log('[addSecondaryParentAccount] Création client admin...')
    const adminClient = createAdminClient()

    console.log('[addSecondaryParentAccount] Vérification si email existe déjà:', normalizedEmail)
    const { data: users } = await adminClient.auth.admin.listUsers()
    const existingAuthUser = users?.users.find(u => u.email?.toLowerCase() === normalizedEmail)

    let finalUserId: string
    let isNewAuthAccount = false

    if (existingAuthUser) {
      // Compte auth existe déjà
      console.log('[addSecondaryParentAccount] Compte auth existant trouvé:', existingAuthUser.id)
      finalUserId = existingAuthUser.id

      // Mettre à jour le mot de passe si fourni
      console.log('[addSecondaryParentAccount] Mise à jour du mot de passe du compte existant')
      const { error: updateError } = await adminClient.auth.admin.updateUserById(existingAuthUser.id, {
        password: data.password,
      })

      if (updateError) {
        console.error('[addSecondaryParentAccount] ERREUR mise à jour mot de passe:', updateError)
        // Ne pas bloquer, continuer quand même
      }
    } else {
      // Créer un nouveau compte auth
      console.log('[addSecondaryParentAccount] Création nouveau compte auth pour:', normalizedEmail)
      const { data: newAuthUser, error: authError } = await adminClient.auth.admin.createUser({
        email: normalizedEmail,
        password: data.password,
        email_confirm: true,
        user_metadata: {
          nom: data.nom,
          prenom: data.prenom,
          role: 'parent',
        },
      })

      if (authError) {
        console.error('[addSecondaryParentAccount] ERREUR création auth:', authError)
        return { success: false, error: `Erreur création compte: ${authError.message}` }
      }

      if (!newAuthUser || !newAuthUser.user) {
        console.error('[addSecondaryParentAccount] ERREUR: newAuthUser est null ou vide')
        return { success: false, error: 'Erreur création compte utilisateur' }
      }

      finalUserId = newAuthUser.user.id
      isNewAuthAccount = true
      console.log('[addSecondaryParentAccount] Compte auth créé avec succès:', finalUserId)
    }

    // 5. Vérifier si professeur_accounts existe déjà
    console.log('[addSecondaryParentAccount] Vérification professeur_accounts pour user_id:', finalUserId)
    const { data: existingAccount } = await adminClient
      .from('professeur_accounts')
      .select('id, roles')
      .eq('user_id', finalUserId)
      .single()

    let finalAccountId: string

    if (existingAccount) {
      // Compte professeur_accounts existe
      console.log('[addSecondaryParentAccount] Professeur_account existant trouvé:', existingAccount.id)
      finalAccountId = existingAccount.id

      // Vérifier si le rôle "parent" est déjà présent
      const currentRoles = (existingAccount.roles as string[]) || []
      if (!currentRoles.includes('parent')) {
        console.log('[addSecondaryParentAccount] Ajout du rôle "parent" au compte existant')
        const newRoles = [...currentRoles, 'parent']

        const { error: updateRoleError } = await adminClient
          .from('professeur_accounts')
          .update({
            roles: newRoles,
            updated_at: new Date().toISOString()
          })
          .eq('id', existingAccount.id)

        if (updateRoleError) {
          console.error('[addSecondaryParentAccount] ERREUR ajout rôle parent:', updateRoleError)
          // Ne pas bloquer, continuer quand même
        }
      }
    } else {
      // Créer professeur_accounts
      console.log('[addSecondaryParentAccount] Création professeur_accounts pour user_id:', finalUserId)
      const { data: newParentAccount, error: profAccountError } = await adminClient
        .from('professeur_accounts')
        .insert({
          user_id: finalUserId,
          organisation_id: currentParentAccount.organisation_id,
          role: 'parent',
          roles: ['parent'],
          active_role: 'parent',
          actif: true,
        })
        .select()
        .single()

      if (profAccountError) {
        console.error('[addSecondaryParentAccount] ERREUR création professeur_accounts:', profAccountError)
        // Rollback: Supprimer le compte auth seulement si on vient de le créer
        if (isNewAuthAccount) {
          console.log('[addSecondaryParentAccount] ROLLBACK: Suppression compte auth:', finalUserId)
          await adminClient.auth.admin.deleteUser(finalUserId)
        }
        return { success: false, error: `Erreur création compte parent: ${profAccountError.message}` }
      }

      if (!newParentAccount) {
        console.error('[addSecondaryParentAccount] ERREUR: newParentAccount est null')
        // Rollback
        if (isNewAuthAccount) {
          await adminClient.auth.admin.deleteUser(finalUserId)
        }
        return { success: false, error: 'Erreur création compte parent' }
      }

      finalAccountId = newParentAccount.id
      console.log('[addSecondaryParentAccount] Professeur_account créé:', finalAccountId)
    }

    // 6. Lier le parent à TOUS les enfants du parent actuel (éviter les doublons)
    console.log('[addSecondaryParentAccount] Vérification des liaisons existantes')

    // Récupérer les liaisons existantes pour ce parent
    const { data: existingLinks } = await adminClient
      .from('parent_eleves')
      .select('eleve_id')
      .eq('parent_account_id', finalAccountId)

    const existingEleveIds = new Set(existingLinks?.map(l => l.eleve_id) || [])

    // Créer uniquement les liaisons manquantes
    const newLinks = currentChildren
      .filter(child => !existingEleveIds.has(child.eleve_id))
      .map(child => ({
        parent_account_id: finalAccountId,
        eleve_id: child.eleve_id,
        organisation_id: currentParentAccount.organisation_id,
        actif: true,
      }))

    if (newLinks.length > 0) {
      console.log('[addSecondaryParentAccount] Création', newLinks.length, 'nouvelles liaisons parent-enfants')
      const { error: linkError } = await adminClient
        .from('parent_eleves')
        .insert(newLinks)

      if (linkError) {
        console.error('[addSecondaryParentAccount] ERREUR liaison enfants:', linkError)
        // Rollback uniquement si on a créé le compte
        if (isNewAuthAccount && existingAccount === null) {
          console.log('[addSecondaryParentAccount] ROLLBACK COMPLET: Suppression professeur_account et auth')
          await adminClient.from('professeur_accounts').delete().eq('id', finalAccountId)
          await adminClient.auth.admin.deleteUser(finalUserId)
        }
        return { success: false, error: `Erreur liaison enfants: ${linkError.message}` }
      }
    } else {
      console.log('[addSecondaryParentAccount] Toutes les liaisons existent déjà, aucune création nécessaire')
    }

    const totalLinks = existingEleveIds.size + newLinks.length
    console.log(`✅ [addSecondaryParentAccount] SUCCÈS - ${totalLinks} enfant(s) lié(s) (${newLinks.length} nouveaux)`)

    revalidatePath('/parent/parametres')

    return {
      success: true,
      data: {
        message: existingAuthUser
          ? `Compte existant lié avec succès. ${totalLinks} enfant(s) accessible(s).`
          : `Compte secondaire créé avec succès. ${totalLinks} enfant(s) lié(s).`
      }
    }
  } catch (error: any) {
    console.error('[addSecondaryParentAccount] EXCEPTION NON GÉRÉE:', error)
    return { success: false, error: error.message || 'Erreur inconnue lors de la création du compte' }
  }
}

// =====================================================
// NOTIFICATIONS RÉCENTES (ABSENCES, RÉCITATIONS, POINTS)
// =====================================================

/**
 * Récupère les notifications récentes pour le parent (48h)
 * - Absences récentes
 * - Récitations récentes
 * - Déductions de points récentes
 */
export async function getNotificationsRecentes(): Promise<ActionResult<{
  absences: any[];
  recitations: any[];
  deductions: any[];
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

    // Récupérer les IDs des enfants
    const { data: liaisons, error: liaisonsError } = await supabase
      .from('parent_eleves')
      .select('eleve_id')
      .eq('parent_account_id', account.id)
      .eq('actif', true);

    if (liaisonsError) throw liaisonsError;
    if (!liaisons || liaisons.length === 0) {
      return { success: true, data: { absences: [], recitations: [], deductions: [] } };
    }

    const eleveIds = liaisons.map((l: any) => l.eleve_id);

    // Date limite : 48 heures
    const dateLimite = new Date();
    dateLimite.setHours(dateLimite.getHours() - 48);
    const dateStr = dateLimite.toISOString();

    // 1. Absences récentes (48h)
    const { data: absences, error: absencesError } = await supabase
      .from('presences')
      .select(`
        id,
        date,
        statut,
        justifie,
        eleve:eleves!eleve_id(prenom, nom)
      `)
      .in('eleve_id', eleveIds)
      .eq('statut', 'absent')
      .gte('date', dateStr.split('T')[0])
      .order('date', { ascending: false });

    if (absencesError) throw absencesError;

    // 2. Récitations récentes (48h)
    const { data: recitations, error: recitationsError } = await supabase
      .from('recitations_coran')
      .select(`
        id,
        date_recitation,
        sourate,
        juzz,
        hizb,
        note,
        eleve:eleves!eleve_id(prenom, nom)
      `)
      .in('eleve_id', eleveIds)
      .gte('date_recitation', dateStr)
      .order('date_recitation', { ascending: false });

    if (recitationsError) throw recitationsError;

    // 3. Déductions de points récentes (48h)
    const { data: deductions, error: deductionsError } = await supabase
      .from('deductions_points')
      .select(`
        id,
        date_deduction,
        motif,
        points_deduits,
        punition,
        eleve:eleves!eleve_id(prenom, nom)
      `)
      .in('eleve_id', eleveIds)
      .gte('date_deduction', dateStr)
      .order('date_deduction', { ascending: false });

    if (deductionsError) throw deductionsError;

    return {
      success: true,
      data: {
        absences: absences || [],
        recitations: recitations || [],
        deductions: deductions || [],
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des notifications',
    };
  }
}
