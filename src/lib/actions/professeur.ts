'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import type { Tables } from '@/types/database.types';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

type Professeur = Tables<'professeurs'>;
type Classe = Tables<'classes'>;
type Eleve = Tables<'eleves'>;
type Presence = Tables<'presences'>;

/**
 * Récupère le professeur actuellement connecté
 */
export async function getProfesseurActuel(): Promise<ActionResult<Professeur>> {
  try {
    const account = await getCurrentAccount();

    if (!account || !account.professeur) {
      return {
        success: false,
        error: 'Professeur non trouvé',
      };
    }

    return {
      success: true,
      data: account.professeur as Professeur,
    };

  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération du professeur',
    };
  }
}

/**
 * Récupère les classes du professeur connecté
 */
export async function getMesClasses(): Promise<ActionResult<Classe[]>> {
  try {
    const supabase = await createClient();
    const account = await getCurrentAccount();

    if (!account || !account.professeur_id) {
      return {
        success: false,
        error: 'Professeur non trouvé',
      };
    }

    const professeurId = account.professeur_id;

    // Récupérer les affectations actives
    const { data: affectations, error: affError } = await supabase
      .from('affectations_profs_classes')
      .select(`
        classe_id,
        classes (*)
      `)
      .eq('professeur_id', professeurId)
      .eq('actif', true)
      .is('date_fin', null);

    if (affError) {
      return {
        success: false,
        error: affError.message,
      };
    }

    const classes = affectations
      ?.map((aff: any) => aff.classes)
      .filter(Boolean) as Classe[];

    return {
      success: true,
      data: classes || [],
    };

  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des classes',
    };
  }
}

/**
 * Récupère les élèves d'une classe spécifique
 */
export async function getElevesClasse(classeId: string): Promise<ActionResult<Eleve[]>> {
  try {
    const supabase = await createClient();
    const role = await getCurrentUserRole();

    // Vérifier que l'utilisateur est professeur ou admin
    if (!role || (role !== 'professeur' && role !== 'admin')) {
      return {
        success: false,
        error: 'Accès non autorisé',
      };
    }

    const { data: eleves, error } = await supabase
      .from('eleves')
      .select('*')
      .eq('classe_id', classeId)
      .eq('actif', true)
      .order('nom', { ascending: true })
      .order('prenom', { ascending: true });

    if (error) {
      return {
        success: false,
        error: error.message,
      };
    }

    return {
      success: true,
      data: eleves || [],
    };

  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des élèves',
    };
  }
}

/**
 * Récupère les présences du jour pour une classe
 */
export async function getPresencesDuJour(classeId: string): Promise<ActionResult<Presence[]>> {
  try {
    const supabase = await createClient();
    const today = new Date().toISOString().split('T')[0];

    const { data: presences, error } = await supabase
      .from('presences')
      .select('*')
      .eq('classe_id', classeId)
      .eq('date', today);

    if (error) {
      return {
        success: false,
        error: error.message,
      };
    }

    return {
      success: true,
      data: presences || [],
    };

  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des présences',
    };
  }
}

/**
 * Marque les présences pour plusieurs élèves (appel complet)
 */
export async function marquerPresences(
  classeId: string,
  presences: Array<{ eleveId: string; statut: 'present' | 'absent' | 'retard'; dureeRetard?: number }>
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const account = await getCurrentAccount();

    if (!account || !account.professeur_id) {
      return {
        success: false,
        error: 'Professeur non trouvé',
      };
    }

    const professeurId = account.professeur_id;
    const today = new Date().toISOString().split('T')[0];

    // Vérifier les présences existantes
    const { data: existingPresences } = await supabase
      .from('presences')
      .select('id, eleve_id, statut')
      .eq('classe_id', classeId)
      .eq('date', today);

    const existingMap = new Map(
      existingPresences?.map((p: any) => [p.eleve_id, p]) || []
    );

    const toInsert = [];
    const toUpdate = [];

    for (const presence of presences) {
      const existing = existingMap.get(presence.eleveId);

      if (existing) {
        // Mettre à jour uniquement si le statut a changé
        if (existing.statut !== presence.statut) {
          toUpdate.push({
            id: existing.id,
            statut: presence.statut,
            duree_retard: presence.statut === 'retard' ? (presence.dureeRetard || null) : null,
          });
        }
      } else {
        // Créer nouvelle présence
        toInsert.push({
          eleve_id: presence.eleveId,
          classe_id: classeId,
          professeur_id: professeurId,
          date: today,
          statut: presence.statut,
          duree_retard: presence.statut === 'retard' ? (presence.dureeRetard || null) : null,
          justifie: false,
        });
      }
    }

    // Insérer nouvelles présences
    if (toInsert.length > 0) {
      const { error: insertError } = await (supabase
        .from('presences') as any)
        .insert(toInsert);

      if (insertError) {
        return {
          success: false,
          error: insertError.message,
        };
      }
    }

    // Mettre à jour présences existantes
    for (const update of toUpdate) {
      const { error: updateError } = await (supabase
        .from('presences') as any)
        .update({ statut: update.statut, duree_retard: update.duree_retard })
        .eq('id', update.id);

      if (updateError) {
        console.error('Erreur update présence:', updateError);
      }
    }

    revalidatePath('/prof');
    revalidatePath('/admin/presences');
    revalidatePath('/admin/dashboard');

    return {
      success: true,
    };

  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors du marquage des présences',
    };
  }
}

/**
 * Modifie une présence existante (du jour uniquement)
 */
export async function modifierPresence(
  presenceId: string,
  nouveauStatut: 'present' | 'absent' | 'retard'
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const today = new Date().toISOString().split('T')[0];

    // Vérifier que la présence existe et est du jour
    const { data: presence, error: checkError } = await supabase
      .from('presences')
      .select('*')
      .eq('id', presenceId)
      .eq('date', today)
      .single();

    if (checkError || !presence) {
      return {
        success: false,
        error: 'Présence non trouvée ou trop ancienne',
      };
    }

    // Mettre à jour
    const { error: updateError } = await (supabase
      .from('presences') as any)
      .update({ statut: nouveauStatut })
      .eq('id', presenceId);

    if (updateError) {
      return {
        success: false,
        error: updateError.message,
      };
    }

    revalidatePath('/prof');
    revalidatePath('/admin/presences');
    revalidatePath('/admin/dashboard');

    return {
      success: true,
    };

  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la modification de la présence',
    };
  }
}

/**
 * Statistiques pour le dashboard professeur
 */
export async function getStatistiquesProfesseur(): Promise<ActionResult<{
  nombreClasses: number;
  nombreElevesTotal: number;
  presencesAujourdhui: {
    total: number;
    presents: number;
    absents: number;
    retards: number;
  };
}>> {
  try {
    const supabase = await createClient();
    const account = await getCurrentAccount();

    if (!account || !account.professeur_id) {
      return {
        success: false,
        error: 'Professeur non trouvé',
      };
    }

    const professeurId = account.professeur_id;
    const today = new Date().toISOString().split('T')[0];

    // Récupérer les classes
    const { data: affectations } = await supabase
      .from('affectations_profs_classes')
      .select('classe_id, classes(*)')
      .eq('professeur_id', professeurId)
      .eq('actif', true)
      .is('date_fin', null);

    const nombreClasses = affectations?.length || 0;
    const classeIds = affectations?.map((aff: any) => aff.classe_id) || [];

    // Compter les élèves
    let nombreElevesTotal = 0;
    if (classeIds.length > 0) {
      const { count } = await supabase
        .from('eleves')
        .select('id', { count: 'exact', head: true })
        .in('classe_id', classeIds)
        .eq('actif', true);

      nombreElevesTotal = count || 0;
    }

    // Statistiques présences du jour
    let presencesAujourdhui = {
      total: 0,
      presents: 0,
      absents: 0,
      retards: 0,
    };

    if (classeIds.length > 0) {
      const { data: presences } = await supabase
        .from('presences')
        .select('statut')
        .in('classe_id', classeIds)
        .eq('date', today);

      if (presences) {
        const presents_uniquement = presences.filter((p: any) => p.statut === 'present').length;
        presencesAujourdhui.absents = presences.filter((p: any) => p.statut === 'absent').length;
        presencesAujourdhui.retards = presences.filter((p: any) => p.statut === 'retard').length;
        // Un retard = présent, donc presents = present + retard
        presencesAujourdhui.presents = presents_uniquement + presencesAujourdhui.retards;
        // Le total = present + retard + absent (TOUS les statuts)
        presencesAujourdhui.total = presents_uniquement + presencesAujourdhui.retards + presencesAujourdhui.absents;
      }
    }

    return {
      success: true,
      data: {
        nombreClasses,
        nombreElevesTotal,
        presencesAujourdhui,
      },
    };

  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des statistiques',
    };
  }
}

/**
 * Récupère l'historique des appels du professeur
 */
export async function getHistoriqueAppels(limit: number = 10): Promise<ActionResult<Array<{
  date: string;
  classe: Classe;
  nombrePresents: number;
  nombreAbsents: number;
  nombreRetards: number;
}>>> {
  try {
    const supabase = await createClient();
    const account = await getCurrentAccount();

    if (!account || !account.professeur_id) {
      return {
        success: false,
        error: 'Professeur non trouvé',
      };
    }

    const professeurId = account.professeur_id;

    // Récupérer les classes du professeur
    const { data: affectations } = await supabase
      .from('affectations_profs_classes')
      .select('classe_id, classes(*)')
      .eq('professeur_id', professeurId)
      .eq('actif', true);

    const classeIds = affectations?.map((aff: any) => aff.classe_id) || [];

    if (classeIds.length === 0) {
      return {
        success: true,
        data: [],
      };
    }

    // Récupérer les présences récentes
    const { data: presences } = await supabase
      .from('presences')
      .select('date, classe_id, statut, classes(*)')
      .in('classe_id', classeIds)
      .order('date', { ascending: false })
      .limit(limit * 10); // Limite large pour regroupement

    if (!presences) {
      return {
        success: true,
        data: [],
      };
    }

    // Regrouper par date et classe
    const groupes = new Map<string, any>();

    for (const presence of presences) {
      const presData = presence as any;
      const key = `${presData.date}_${presData.classe_id}`;

      if (!groupes.has(key)) {
        groupes.set(key, {
          date: presData.date,
          classe: presData.classes,
          nombrePresents: 0,
          nombreAbsents: 0,
          nombreRetards: 0,
        });
      }

      const groupe = groupes.get(key);

      if (presData.statut === 'present') {
        groupe.nombrePresents++;
      } else if (presData.statut === 'absent') {
        groupe.nombreAbsents++;
      } else if (presData.statut === 'retard') {
        groupe.nombreRetards++;
        // Un retard = présent
        groupe.nombrePresents++;
      }
    }

    const historique = Array.from(groupes.values())
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, limit);

    return {
      success: true,
      data: historique,
    };

  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération de l\'historique',
    };
  }
}
