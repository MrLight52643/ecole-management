'use server';

import { createClient } from '@/lib/supabase/server';
import { getCurrentUserRole } from '@/lib/auth/actions';
import type { Tables } from '@/types/database.types';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

type Classe = Tables<'classes'>;
type Professeur = Tables<'professeurs'>;
type Eleve = Tables<'eleves'>;

// =====================================================
// Types étendus pour la vue Groupes
// =====================================================

export type GroupeAvecDetails = {
  id: string;
  nom: string;
  niveau: string | null;
  description: string | null;
  capacite_max: number | null;
  horaire_debut: string | null;
  horaire_fin: string | null;
  jours_semaine: string[] | null;
  actif: boolean | null;
  created_at: string | null;
  // Statistiques
  total_eleves: number;
  eleves_actifs: number;
  // Professeur affecté
  professeur: {
    id: string;
    nom: string;
    prenom: string;
  } | null;
};

export type GroupeDetailAvecEleves = GroupeAvecDetails & {
  eleves: {
    id: string;
    nom: string;
    prenom: string;
    date_naissance: string | null;
    sexe: string | null;
    formule_inscription: string | null;
    actif: boolean | null;
  }[];
};

// =====================================================
// RÉCUPÉRATION GROUPES
// =====================================================

/**
 * Récupère tous les groupes (classes) avec leurs statistiques
 * Accessible uniquement par les admins
 */
export async function getTousLesGroupes(filters?: {
  actif?: boolean;
  niveau?: string;
}): Promise<ActionResult<GroupeAvecDetails[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    // Récupérer les classes avec le compte d'élèves
    let query = supabase
      .from('classes')
      .select(`
        id,
        nom,
        niveau,
        description,
        capacite_max,
        horaire_debut,
        horaire_fin,
        jours_semaine,
        actif,
        created_at,
        eleves:eleves(count)
      `)
      .order('nom', { ascending: true });

    // Appliquer les filtres
    if (filters?.actif !== undefined) {
      query = query.eq('actif', filters.actif);
    }

    if (filters?.niveau) {
      query = query.eq('niveau', filters.niveau);
    }

    const { data: classes, error: classesError } = await query;

    if (classesError) throw classesError;

    // Pour chaque classe, récupérer le professeur affecté et compter les élèves actifs
    const groupesAvecDetails: GroupeAvecDetails[] = await Promise.all(
      (classes || []).map(async (classe: any) => {
        // Récupérer le professeur affecté actif
        const { data: affectation, error: affectationError } = await supabase
          .from('affectations_profs_classes')
          .select(`
            professeur:professeurs!professeur_id (
              id,
              nom,
              prenom
            )
          `)
          .eq('classe_id', classe.id)
          .eq('actif', true)
          .is('date_fin', null)
          .maybeSingle();

        console.log('[getTousLesGroupes] Affectation pour classe', classe.id, ':', { affectation, error: affectationError });

        // Compter les élèves actifs
        const { count: elevesActifs } = await supabase
          .from('eleves')
          .select('*', { count: 'exact', head: true })
          .eq('classe_id', classe.id)
          .eq('actif', true);

        return {
          id: classe.id,
          nom: classe.nom,
          niveau: classe.niveau,
          description: classe.description,
          capacite_max: classe.capacite_max,
          horaire_debut: classe.horaire_debut,
          horaire_fin: classe.horaire_fin,
          jours_semaine: classe.jours_semaine,
          actif: classe.actif,
          created_at: classe.created_at,
          total_eleves: classe.eleves?.[0]?.count || 0,
          eleves_actifs: elevesActifs || 0,
          professeur: (affectation as any)?.professeur || null,
        };
      })
    );

    return {
      success: true,
      data: groupesAvecDetails,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des groupes',
    };
  }
}

/**
 * Récupère un groupe avec la liste complète de ses élèves
 */
export async function getGroupeAvecEleves(
  groupeId: string
): Promise<ActionResult<GroupeDetailAvecEleves>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    // Récupérer la classe
    const { data: classe, error: classeError } = await supabase
      .from('classes')
      .select('*')
      .eq('id', groupeId)
      .single();

    if (classeError) throw classeError;
    if (!classe) {
      return { success: false, error: 'Groupe non trouvé' };
    }

    // Récupérer le professeur affecté
    const { data: affectation } = await supabase
      .from('affectations_profs_classes')
      .select(`
        professeur:professeurs!professeur_id (
          id,
          nom,
          prenom
        )
      `)
      .eq('classe_id', groupeId)
      .eq('actif', true)
      .is('date_fin', null)
      .single();

    // Récupérer tous les élèves du groupe
    const { data: eleves, error: elevesError } = await supabase
      .from('eleves')
      .select('id, nom, prenom, date_naissance, sexe, formule_inscription, actif')
      .eq('classe_id', groupeId)
      .order('nom', { ascending: true });

    if (elevesError) throw elevesError;

    // Compter les élèves actifs
    const elevesActifs = (eleves || []).filter((e: any) => e.actif).length;

    return {
      success: true,
      data: {
        id: (classe as any).id,
        nom: (classe as any).nom,
        niveau: (classe as any).niveau,
        description: (classe as any).description,
        capacite_max: (classe as any).capacite_max,
        horaire_debut: (classe as any).horaire_debut,
        horaire_fin: (classe as any).horaire_fin,
        jours_semaine: (classe as any).jours_semaine,
        actif: (classe as any).actif,
        created_at: (classe as any).created_at,
        total_eleves: (eleves || []).length,
        eleves_actifs: elevesActifs,
        professeur: (affectation as any)?.professeur || null,
        eleves: eleves || [],
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération du groupe',
    };
  }
}

// =====================================================
// CRÉATION, MODIFICATION, SUPPRESSION GROUPES
// =====================================================

/**
 * Créer un nouveau groupe (classe)
 */
export async function creerGroupe(data: {
  nom: string;
  niveau?: string | null;
  description?: string | null;
  capacite_max?: number | null;
  horaire_debut?: string | null;
  horaire_fin?: string | null;
  jours_semaine?: string[] | null;
  horaires_par_jour?: Record<string, { debut: string; fin: string }> | null;
  actif?: boolean;
  professeur_id?: string | null;
}): Promise<ActionResult<Classe>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    const { data: newGroupe, error } = await supabase
      .from('classes')
      // @ts-expect-error - Types générés Supabase incomplets
      .insert([{
        nom: data.nom,
        niveau: data.niveau || null,
        description: data.description || null,
        capacite_max: data.capacite_max || null,
        horaire_debut: data.horaire_debut || null,
        horaire_fin: data.horaire_fin || null,
        jours_semaine: data.jours_semaine || null,
        horaires_par_jour: data.horaires_par_jour || null,
        actif: data.actif !== undefined ? data.actif : true,
      }])
      .select()
      .single();

    if (error) throw error;

    // Si un professeur est sélectionné, créer l'affectation
    if (data.professeur_id && newGroupe) {
      await affecterProfesseurClasse((newGroupe as any).id, data.professeur_id);
    }

    return {
      success: true,
      data: newGroupe,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la création du groupe',
    };
  }
}

/**
 * Modifier un groupe existant
 */
export async function modifierGroupe(
  groupeId: string,
  data: Partial<{
    nom: string;
    niveau: string | null;
    description: string | null;
    capacite_max: number | null;
    horaire_debut: string | null;
    horaire_fin: string | null;
    jours_semaine: string[] | null;
    horaires_par_jour: Record<string, { debut: string; fin: string }> | null;
    actif: boolean;
    professeur_id: string | null;
  }>
): Promise<ActionResult<Classe>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    // Séparer professeur_id des autres données
    const { professeur_id, ...classeData } = data;

    const { data: updatedGroupe, error } = await supabase
      .from('classes')
      // @ts-expect-error - Types générés Supabase incomplets
      .update(classeData)
      .eq('id', groupeId)
      .select()
      .single();

    if (error) throw error;

    // Gérer l'affectation du professeur si fournie
    if (professeur_id !== undefined) {
      // Vérifier si le professeur est déjà affecté
      const { data: affectationActuelle } = await supabase
        .from('affectations_profs_classes')
        .select('professeur_id')
        .eq('classe_id', groupeId)
        .eq('actif', true)
        .is('date_fin', null)
        .maybeSingle();

      const profActuelId = (affectationActuelle as any)?.professeur_id;

      if (professeur_id === null) {
        // Désaffecter le professeur actuel
        if (profActuelId) {
          await desaffecterProfesseurClasse(groupeId);
        }
      } else if (professeur_id !== profActuelId) {
        // Affecter le nouveau professeur seulement si différent
        await affecterProfesseurClasse(groupeId, professeur_id);
      }
      // Si professeur_id === profActuelId, ne rien faire (déjà affecté)
    }

    return {
      success: true,
      data: updatedGroupe,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la modification du groupe',
    };
  }
}

/**
 * Supprimer un groupe (désactivation logique)
 * Les élèves du groupe seront désaffectés (classe_id = null)
 */
export async function supprimerGroupe(groupeId: string): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    // Désaffecter tous les élèves de ce groupe (classe_id = null)
    const { error: elevesError } = await supabase
      .from('eleves')
      // @ts-expect-error - Types générés Supabase incomplets
      .update({ classe_id: null })
      .eq('classe_id', groupeId);

    if (elevesError) throw elevesError;

    // Désactivation logique du groupe
    const { error } = await supabase
      .from('classes')
      // @ts-expect-error - Types générés Supabase incomplets
      .update({ actif: false })
      .eq('id', groupeId);

    if (error) throw error;

    return {
      success: true,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression du groupe',
    };
  }
}

/**
 * Récupère les statistiques globales des groupes
 */
export async function getStatsGroupes(): Promise<ActionResult<{
  total_groupes: number;
  groupes_actifs: number;
  total_eleves: number;
  capacite_totale: number;
  taux_remplissage: number;
}>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    // Compter tous les groupes
    const { count: totalGroupes } = await supabase
      .from('classes')
      .select('*', { count: 'exact', head: true });

    // Compter les groupes actifs
    const { count: groupesActifs } = await supabase
      .from('classes')
      .select('*', { count: 'exact', head: true })
      .eq('actif', true);

    // Compter tous les élèves actifs
    const { count: totalEleves } = await supabase
      .from('eleves')
      .select('*', { count: 'exact', head: true })
      .eq('actif', true);

    // Calculer la capacité totale
    const { data: classes } = await supabase
      .from('classes')
      .select('capacite_max')
      .eq('actif', true);

    const capaciteTotale = (classes || []).reduce(
      (sum, c: any) => sum + (c.capacite_max || 0),
      0
    );

    const tauxRemplissage = capaciteTotale > 0
      ? Math.round(((totalEleves || 0) / capaciteTotale) * 100)
      : 0;

    return {
      success: true,
      data: {
        total_groupes: totalGroupes || 0,
        groupes_actifs: groupesActifs || 0,
        total_eleves: totalEleves || 0,
        capacite_totale: capaciteTotale,
        taux_remplissage: tauxRemplissage,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des statistiques',
    };
  }
}

// =====================================================
// AFFECTATION PROFESSEURS ↔ CLASSES
// =====================================================

/**
 * Affecter un professeur à une classe
 * Désaffecte automatiquement l'ancien professeur si existant
 */
export async function affecterProfesseurClasse(
  classeId: string,
  professeurId: string
): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    // D'abord, désaffecter l'ancien professeur
    await desaffecterProfesseurClasse(classeId);

    // Créer la nouvelle affectation
    const { error } = await supabase
      .from('affectations_profs_classes')
      // @ts-expect-error - Types générés Supabase incomplets
      .insert({
        professeur_id: professeurId,
        classe_id: classeId,
        date_debut: new Date().toISOString().split('T')[0], // Date actuelle
        actif: true,
      });

    if (error) throw error;

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de l\'affectation du professeur',
    };
  }
}

/**
 * Désaffecter le professeur actuel d'une classe
 */
export async function desaffecterProfesseurClasse(classeId: string): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    // Marquer l'affectation actuelle comme terminée
    const { error } = await supabase
      .from('affectations_profs_classes')
      // @ts-expect-error - Types générés Supabase incomplets
      .update({
        actif: false,
        date_fin: new Date().toISOString().split('T')[0], // Date actuelle
      })
      .eq('classe_id', classeId)
      .eq('actif', true)
      .is('date_fin', null);

    if (error) throw error;

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la désaffectation du professeur',
    };
  }
}
