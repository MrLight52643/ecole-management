'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import type { Tables } from '@/types/database.types';
import { logger } from '@/lib/utils/logger';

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

type EnfantAvecStatsMensuelles = EleveAvecClasse & {
  stats_mois: {
    total_cours: number;
    presents: number;
    absents: number;
    retards: number;
    taux_presence: number;
  };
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

    // ✅ OPTIMISÉ : 1 seule requête au lieu de 2
    // Récupérer directement les enfants via la table de liaison avec join
    const { data: liaisons, error: liaisonsError } = await supabase
      .from('parent_eleves')
      .select(`
        eleves!parent_eleves_eleve_id_fkey(
          id,
          prenom,
          nom,
          date_naissance,
          formule_inscription,
          classe_id,
          actif,
          classes!eleves_classe_id_fkey(nom, niveau)
        )
      `)
      .eq('parent_account_id', account.id)
      .eq('actif', true);

    if (liaisonsError) throw liaisonsError;
    if (!liaisons || liaisons.length === 0) {
      return { success: true, data: [] };
    }

    // Extraire les enfants depuis les liaisons et filtrer les actifs
    const enfants = liaisons
      .map((l: any) => l.eleves)
      .filter((e: any) => e && e.actif)
      .sort((a: any, b: any) => a.prenom.localeCompare(b.prenom));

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
 * Récupère tous les enfants du parent avec leurs statistiques du mois en cours
 */
export async function getMesEnfantsAvecStatsMensuelles(): Promise<ActionResult<EnfantAvecStatsMensuelles[]>> {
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

    // Calculer les dates du mois en cours
    const now = new Date();
    const debutMois = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
    const finMois = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];

    // Récupérer les enfants avec leurs présences du mois
    const { data: liaisons, error: liaisonsError } = await supabase
      .from('parent_eleves')
      .select(`
        eleves!parent_eleves_eleve_id_fkey(
          id,
          prenom,
          nom,
          date_naissance,
          formule_inscription,
          classe_id,
          actif,
          classes!eleves_classe_id_fkey(nom, niveau),
          presences!presences_eleve_id_fkey(statut, date)
        )
      `)
      .eq('parent_account_id', account.id)
      .eq('actif', true);

    if (liaisonsError) throw liaisonsError;
    if (!liaisons || liaisons.length === 0) {
      return { success: true, data: [] };
    }

    // Transformer et calculer les stats mensuelles
    const enfantsAvecStats = liaisons
      .map((l: any) => l.eleves)
      .filter((e: any) => e && e.actif)
      .map((e: any) => {
        // Filtrer les présences du mois en cours
        const presencesMois = (e.presences || []).filter((p: any) =>
          p.date >= debutMois && p.date <= finMois
        );

        const presents = presencesMois.filter((p: any) => p.statut === 'present').length;
        const retards = presencesMois.filter((p: any) => p.statut === 'retard').length;
        const absents = presencesMois.filter((p: any) => p.statut === 'absent').length;
        const total_cours = presents + retards + absents;
        const taux_presence = total_cours > 0
          ? Math.round(((presents + retards) / total_cours) * 100)
          : 100;

        return {
          id: e.id,
          prenom: e.prenom,
          nom: e.nom,
          date_naissance: e.date_naissance,
          formule_inscription: e.formule_inscription,
          classe_id: e.classe_id,
          actif: e.actif,
          classe: e.classes || null,
          stats_mois: {
            total_cours,
            presents,
            absents,
            retards,
            taux_presence,
          },
        };
      })
      .sort((a: any, b: any) => a.prenom.localeCompare(b.prenom));

    return {
      success: true,
      data: enfantsAvecStats as EnfantAvecStatsMensuelles[],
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
      .maybeSingle();

    if (liaisonError || !liaison) {
      return { success: false, error: 'Enfant non trouvé ou accès refusé' };
    }

    // ✅ OPTIMISÉ : 1 seule requête au lieu de 2
    // Récupérer l'enfant avec classe ET présences en une seule requête
    const { data: enfant, error: enfantError } = await supabase
      .from('eleves')
      .select(`
        *,
        classe:classes!eleves_classe_id_fkey(nom, niveau),
        presences(statut, justifie)
      `)
      .eq('id', enfantId)
      .maybeSingle();

    if (enfantError) throw enfantError;

    // Calculer les statistiques directement depuis les présences jointes
    const presences = (enfant as any).presences || [];
    const presents_uniquement = presences.filter((p: any) => p.statut === 'present').length || 0;
    const total_absences = presences.filter((p: any) => p.statut === 'absent').length || 0;
    const total_retards = presences.filter((p: any) => p.statut === 'retard').length || 0;
    const absences_non_justifiees = presences.filter((p: any) => p.statut === 'absent' && !p.justifie).length || 0;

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

type PresenceCalendrier = {
  date: string;
  eleve_id: string;
  eleve_prenom: string;
  eleve_nom: string;
  statut: string;
  justifie: boolean;
};

/**
 * Récupère les présences du mois pour tous les enfants (calendrier)
 */
export async function getPresencesMoisCalendrier(mois?: number, annee?: number): Promise<ActionResult<PresenceCalendrier[]>> {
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

    // Dates du mois (actuel par défaut)
    const now = new Date();
    const moisCible = mois ?? now.getMonth();
    const anneeCible = annee ?? now.getFullYear();
    const debutMois = new Date(anneeCible, moisCible, 1).toISOString().split('T')[0];
    const finMois = new Date(anneeCible, moisCible + 1, 0).toISOString().split('T')[0];

    // Récupérer les IDs des enfants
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

    // Récupérer les présences du mois
    const { data: presences, error: presencesError } = await supabase
      .from('presences')
      .select(`
        date,
        statut,
        justifie,
        eleve_id,
        eleve:eleves!eleve_id(prenom, nom)
      `)
      .in('eleve_id', eleveIds)
      .gte('date', debutMois)
      .lte('date', finMois)
      .order('date', { ascending: true });

    if (presencesError) throw presencesError;

    const result = (presences || []).map((p: any) => ({
      date: p.date,
      eleve_id: p.eleve_id,
      eleve_prenom: p.eleve?.prenom || '',
      eleve_nom: p.eleve?.nom || '',
      statut: p.statut,
      justifie: p.justifie,
    }));

    return { success: true, data: result };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des présences',
    };
  }
}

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
      .maybeSingle();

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
      .maybeSingle();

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
      .maybeSingle();

    if (!liaison) {
      return { success: false, error: 'Accès refusé' };
    }

    // Vérifier que la présence existe et est une absence
    const { data: presence, error: presenceError } = await supabase
      .from('presences')
      .select('statut, justifie')
      .eq('id', data.presenceId)
      .eq('eleve_id', data.eleveId)
      .maybeSingle();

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
      .maybeSingle();

    if (justificationError) throw justificationError;

    if (!justification) {
      return { success: false, error: 'Échec de la création de la justification' };
    }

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
      .maybeSingle();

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
      .maybeSingle();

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
      .maybeSingle();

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
      .maybeSingle();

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
    logger.log('[addSecondaryParentAccount] DÉBUT - Données reçues:', { nom: data.nom, prenom: data.prenom, email: data.email })

    // Normaliser l'email (lowercase + trim)
    const normalizedEmail = data.email.toLowerCase().trim()
    logger.log('[addSecondaryParentAccount] Email normalisé:', normalizedEmail)

    // 1. Vérifier que l'utilisateur est connecté et récupérer son compte parent
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      logger.error('[addSecondaryParentAccount] ERREUR: Utilisateur non authentifié')
      return { success: false, error: 'Non authentifié' }
    }
    logger.log('[addSecondaryParentAccount] Utilisateur connecté:', user.id)

    // 2. Récupérer le compte parent actuel
    logger.log('[addSecondaryParentAccount] Recherche compte parent pour user_id:', user.id)
    const { data: currentParentAccount, error: accountError } = await supabase
      .from('professeur_accounts')
      .select('id, organisation_id')
      .eq('user_id', user.id)
      .maybeSingle()

    if (accountError) {
      logger.error('[addSecondaryParentAccount] ERREUR récupération compte parent:', accountError)
      return { success: false, error: `Erreur récupération compte: ${accountError.message}` }
    }

    if (!currentParentAccount) {
      logger.error('[addSecondaryParentAccount] ERREUR: Compte parent introuvable pour user_id:', user.id)
      return { success: false, error: 'Compte parent introuvable' }
    }
    logger.log('[addSecondaryParentAccount] Compte parent trouvé:', currentParentAccount.id, 'org:', currentParentAccount.organisation_id)

    // 3. Récupérer TOUS les enfants du parent actuel
    logger.log('[addSecondaryParentAccount] Recherche enfants pour parent_account_id:', currentParentAccount.id)
    const { data: currentChildren, error: childrenError } = await supabase
      .from('parent_eleves')
      .select('eleve_id')
      .eq('parent_account_id', currentParentAccount.id)

    if (childrenError) {
      logger.error('[addSecondaryParentAccount] ERREUR récupération enfants:', childrenError)
      return { success: false, error: `Erreur récupération enfants: ${childrenError.message}` }
    }

    if (!currentChildren || currentChildren.length === 0) {
      logger.error('[addSecondaryParentAccount] ERREUR: Aucun enfant lié au compte parent:', currentParentAccount.id)
      return { success: false, error: 'Aucun enfant lié à votre compte' }
    }
    logger.log('[addSecondaryParentAccount] Nombre d\'enfants trouvés:', currentChildren.length)

    // 4. Vérifier si l'email existe déjà dans auth.users
    logger.log('[addSecondaryParentAccount] Création client admin...')
    const adminClient = createAdminClient()

    logger.log('[addSecondaryParentAccount] Vérification si email existe déjà:', normalizedEmail)
    const { data: users } = await adminClient.auth.admin.listUsers()
    const existingAuthUser = users?.users.find(u => u.email?.toLowerCase() === normalizedEmail)

    let finalUserId: string
    let isNewAuthAccount = false

    if (existingAuthUser) {
      // Compte auth existe déjà
      logger.log('[addSecondaryParentAccount] Compte auth existant trouvé:', existingAuthUser.id)
      finalUserId = existingAuthUser.id

      // Mettre à jour le mot de passe si fourni
      logger.log('[addSecondaryParentAccount] Mise à jour du mot de passe du compte existant')
      const { error: updateError } = await adminClient.auth.admin.updateUserById(existingAuthUser.id, {
        password: data.password,
      })

      if (updateError) {
        logger.error('[addSecondaryParentAccount] ERREUR mise à jour mot de passe:', updateError)
        // Ne pas bloquer, continuer quand même
      }
    } else {
      // Créer un nouveau compte auth
      logger.log('[addSecondaryParentAccount] Création nouveau compte auth pour:', normalizedEmail)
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
        logger.error('[addSecondaryParentAccount] ERREUR création auth:', authError)
        return { success: false, error: `Erreur création compte: ${authError.message}` }
      }

      if (!newAuthUser || !newAuthUser.user) {
        logger.error('[addSecondaryParentAccount] ERREUR: newAuthUser est null ou vide')
        return { success: false, error: 'Erreur création compte utilisateur' }
      }

      finalUserId = newAuthUser.user.id
      isNewAuthAccount = true
      logger.log('[addSecondaryParentAccount] Compte auth créé avec succès:', finalUserId)
    }

    // 5. Vérifier si professeur_accounts existe déjà
    logger.log('[addSecondaryParentAccount] Vérification professeur_accounts pour user_id:', finalUserId)
    const { data: existingAccount } = await adminClient
      .from('professeur_accounts')
      .select('id, roles')
      .eq('user_id', finalUserId)
      .maybeSingle()

    let finalAccountId: string

    if (existingAccount) {
      // Compte professeur_accounts existe
      logger.log('[addSecondaryParentAccount] Professeur_account existant trouvé:', existingAccount.id)
      finalAccountId = existingAccount.id

      // Vérifier si le rôle "parent" est déjà présent
      const currentRoles = (existingAccount.roles as string[]) || []
      if (!currentRoles.includes('parent')) {
        logger.log('[addSecondaryParentAccount] Ajout du rôle "parent" au compte existant')
        const newRoles = [...currentRoles, 'parent']

        const { error: updateRoleError } = await adminClient
          .from('professeur_accounts')
          .update({
            roles: newRoles,
            updated_at: new Date().toISOString()
          })
          .eq('id', existingAccount.id)

        if (updateRoleError) {
          logger.error('[addSecondaryParentAccount] ERREUR ajout rôle parent:', updateRoleError)
          // Ne pas bloquer, continuer quand même
        }
      }
    } else {
      // Créer professeur_accounts
      logger.log('[addSecondaryParentAccount] Création professeur_accounts pour user_id:', finalUserId)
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
        .maybeSingle()

      if (profAccountError) {
        logger.error('[addSecondaryParentAccount] ERREUR création professeur_accounts:', profAccountError)
        // Rollback: Supprimer le compte auth seulement si on vient de le créer
        if (isNewAuthAccount) {
          logger.log('[addSecondaryParentAccount] ROLLBACK: Suppression compte auth:', finalUserId)
          await adminClient.auth.admin.deleteUser(finalUserId)
        }
        return { success: false, error: `Erreur création compte parent: ${profAccountError.message}` }
      }

      if (!newParentAccount) {
        logger.error('[addSecondaryParentAccount] ERREUR: newParentAccount est null')
        // Rollback
        if (isNewAuthAccount) {
          await adminClient.auth.admin.deleteUser(finalUserId)
        }
        return { success: false, error: 'Erreur création compte parent' }
      }

      finalAccountId = newParentAccount.id
      logger.log('[addSecondaryParentAccount] Professeur_account créé:', finalAccountId)
    }

    // 6. Lier le parent à TOUS les enfants du parent actuel (éviter les doublons)
    logger.log('[addSecondaryParentAccount] Vérification des liaisons existantes')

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
      logger.log('[addSecondaryParentAccount] Création', newLinks.length, 'nouvelles liaisons parent-enfants')
      const { error: linkError } = await adminClient
        .from('parent_eleves')
        .insert(newLinks)

      if (linkError) {
        logger.error('[addSecondaryParentAccount] ERREUR liaison enfants:', linkError)
        // Rollback uniquement si on a créé le compte
        if (isNewAuthAccount && existingAccount === null) {
          logger.log('[addSecondaryParentAccount] ROLLBACK COMPLET: Suppression professeur_account et auth')
          await adminClient.from('professeur_accounts').delete().eq('id', finalAccountId)
          await adminClient.auth.admin.deleteUser(finalUserId)
        }
        return { success: false, error: `Erreur liaison enfants: ${linkError.message}` }
      }
    } else {
      logger.log('[addSecondaryParentAccount] Toutes les liaisons existent déjà, aucune création nécessaire')
    }

    const totalLinks = existingEleveIds.size + newLinks.length
    logger.log(`✅ [addSecondaryParentAccount] SUCCÈS - ${totalLinks} enfant(s) lié(s) (${newLinks.length} nouveaux)`)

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
    logger.error('[addSecondaryParentAccount] EXCEPTION NON GÉRÉE:', error)
    return { success: false, error: error.message || 'Erreur inconnue lors de la création du compte' }
  }
}

// =====================================================
// PROCHAINS COURS
// =====================================================

type ProchainCours = {
  classe_nom: string;
  jour: string;
  horaire_debut: string | null;
  horaire_fin: string | null;
  enfants: { prenom: string; nom: string }[];
  estAujourdhui: boolean;
  estDemain: boolean;
};

/**
 * Récupère les prochains cours pour tous les enfants du parent (7 jours)
 */
export async function getProchainsCours(): Promise<ActionResult<ProchainCours[]>> {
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

    // Récupérer les enfants avec leurs classes
    const { data: liaisons, error: liaisonsError } = await supabase
      .from('parent_eleves')
      .select(`
        eleves!parent_eleves_eleve_id_fkey(
          prenom,
          nom,
          classe_id,
          actif,
          classes!eleves_classe_id_fkey(
            nom,
            jours_semaine,
            horaire_debut,
            horaire_fin,
            horaires_par_jour
          )
        )
      `)
      .eq('parent_account_id', account.id)
      .eq('actif', true);

    if (liaisonsError) throw liaisonsError;
    if (!liaisons || liaisons.length === 0) {
      return { success: true, data: [] };
    }

    const joursSemaine = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
    const joursAffichage = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
    const aujourd_hui = new Date();
    const jourActuel = aujourd_hui.getDay();

    // Construire les prochains cours
    const coursParJour: Map<string, ProchainCours> = new Map();

    liaisons.forEach((l: any) => {
      const enfant = l.eleves;
      if (!enfant || !enfant.actif || !enfant.classes) return;

      const classe = enfant.classes;
      const joursClasse = (classe.jours_semaine || []).map((j: string) => j.toLowerCase());

      // Pour les 7 prochains jours
      for (let i = 0; i < 7; i++) {
        const jourIndex = (jourActuel + i) % 7;
        const jourNom = joursSemaine[jourIndex];

        if (joursClasse.includes(jourNom)) {
          // Déterminer l'horaire (par jour si dispo, sinon horaire général)
          let horaire_debut = classe.horaire_debut;
          let horaire_fin = classe.horaire_fin;

          if (classe.horaires_par_jour) {
            const horairesJour = typeof classe.horaires_par_jour === 'string'
              ? JSON.parse(classe.horaires_par_jour)
              : classe.horaires_par_jour;

            if (horairesJour[jourNom]) {
              horaire_debut = horairesJour[jourNom].debut || horaire_debut;
              horaire_fin = horairesJour[jourNom].fin || horaire_fin;
            }
          }

          const dateJour = new Date(aujourd_hui);
          dateJour.setDate(aujourd_hui.getDate() + i);
          const dateKey = dateJour.toISOString().split('T')[0];
          const key = `${dateKey}-${classe.nom}`;

          if (!coursParJour.has(key)) {
            coursParJour.set(key, {
              classe_nom: classe.nom,
              jour: joursAffichage[jourIndex],
              horaire_debut,
              horaire_fin,
              enfants: [],
              estAujourdhui: i === 0,
              estDemain: i === 1,
            });
          }

          // Ajouter l'enfant s'il n'est pas déjà dans la liste
          const cours = coursParJour.get(key)!;
          if (!cours.enfants.find(e => e.prenom === enfant.prenom && e.nom === enfant.nom)) {
            cours.enfants.push({ prenom: enfant.prenom, nom: enfant.nom });
          }
        }
      }
    });

    // Convertir en array et trier
    const prochainsCours = Array.from(coursParJour.values())
      .sort((a, b) => {
        // Trier par aujourd'hui, demain, puis le reste
        if (a.estAujourdhui && !b.estAujourdhui) return -1;
        if (!a.estAujourdhui && b.estAujourdhui) return 1;
        if (a.estDemain && !b.estDemain) return -1;
        if (!a.estDemain && b.estDemain) return 1;
        return 0;
      })
      .slice(0, 5); // Limiter à 5 prochains cours

    return { success: true, data: prochainsCours };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des cours',
    };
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

    // ✅ OPTIMISÉ : Exécuter les 3 requêtes en parallèle avec Promise.all
    // Réduit la latence de ~300ms (3x100ms séquentiel) à ~100ms (parallèle)
    const [
      { data: absences, error: absencesError },
      { data: recitations, error: recitationsError },
      { data: deductions, error: deductionsError }
    ] = await Promise.all([
      // 1. Absences récentes (48h)
      supabase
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
        .order('date', { ascending: false }),

      // 2. Récitations récentes (48h)
      supabase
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
        .order('date_recitation', { ascending: false }),

      // 3. Déductions de points récentes (48h)
      supabase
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
        .order('date_deduction', { ascending: false})
    ]);

    // Vérifier les erreurs après Promise.all
    if (absencesError) throw absencesError;
    if (recitationsError) throw recitationsError;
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
