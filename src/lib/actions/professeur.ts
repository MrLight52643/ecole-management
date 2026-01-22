'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import type { Tables } from '@/types/database.types';
import { getParentSubscriptionsForEleve } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
import { logger } from '@/lib/utils/logger';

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
      const { data: insertedPresences, error: insertError } = await (supabase
        .from('presences') as any)
        .insert(toInsert)
        .select('id, eleve_id, statut, date');

      if (insertError) {
        return {
          success: false,
          error: insertError.message,
        };
      }

      // Envoyer notifications push pour les nouvelles absences
      if (insertedPresences) {
        const absences = insertedPresences.filter((p: any) => p.statut === 'absent');

        for (const absence of absences) {
          // Récupérer le nom de l'élève
          const { data: eleve } = await supabase
            .from('eleves')
            .select('nom, prenom')
            .eq('id', absence.eleve_id)
            .maybeSingle();

          if (eleve) {
            const eleveNom = `${eleve.prenom} ${eleve.nom}`;
            const dateFormatted = new Date(absence.date).toLocaleDateString('fr-FR');

            // Récupérer les subscriptions des parents
            const subscriptions = await getParentSubscriptionsForEleve(absence.eleve_id);

            // Envoyer la notification
            if (subscriptions.length > 0) {
              await sendPushToSubscriptions(subscriptions, {
                title: eleveNom,
                body: `était absent le ${dateFormatted}`,
                icon: '/icon-192x192.png',
                data: {
                  type: 'absence',
                  eleveId: absence.eleve_id,
                  url: `/parent/enfants/${absence.eleve_id}`,
                },
              }).catch((error) => {
                logger.error('[marquerPresences] Erreur envoi notification:', error);
              });
            }
          }
        }
      }
    }

    // Mettre à jour présences existantes
    for (const update of toUpdate) {
      const { error: updateError } = await (supabase
        .from('presences') as any)
        .update({ statut: update.statut, duree_retard: update.duree_retard })
        .eq('id', update.id);

      if (updateError) {
        logger.error('Erreur update présence:', updateError);
      }

      // Envoyer notification si changement vers absence
      if (update.statut === 'absent') {
        try {
          // Récupérer l'eleve_id et la date depuis la présence existante
          const { data: presence } = await supabase
            .from('presences')
            .select('eleve_id, date')
            .eq('id', update.id)
            .maybeSingle();

          if (presence) {
            const { data: eleve } = await supabase
              .from('eleves')
              .select('nom, prenom')
              .eq('id', presence.eleve_id)
              .maybeSingle();

            if (eleve) {
              const eleveNom = `${eleve.prenom} ${eleve.nom}`;
              const dateFormatted = new Date(presence.date).toLocaleDateString('fr-FR');
              const subscriptions = await getParentSubscriptionsForEleve(presence.eleve_id);

              if (subscriptions.length > 0) {
                await sendPushToSubscriptions(subscriptions, {
                  title: `Absence - ${eleveNom}`,
                  body: `${eleveNom} a été marqué(e) absent(e) le ${dateFormatted}`,
                  icon: '/icon-192x192.png',
                  data: {
                    type: 'absence',
                    eleveId: presence.eleve_id,
                    url: `/parent/enfants/${presence.eleve_id}`,
                  },
                }).catch((error) => {
                  logger.error('[marquerPresences] Erreur envoi notification update:', error);
                });
              }
            }
          }
        } catch (error) {
          logger.error('[marquerPresences] Erreur notification update:', error);
        }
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
      .maybeSingle();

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

    // Envoyer notification si changement vers absence
    if (nouveauStatut === 'absent') {
      try {
        const { data: eleve } = await supabase
          .from('eleves')
          .select('nom, prenom')
          .eq('id', (presence as any).eleve_id)
          .maybeSingle();

        if (eleve) {
          const eleveNom = `${eleve.prenom} ${eleve.nom}`;
          const dateFormatted = new Date((presence as any).date).toLocaleDateString('fr-FR');
          const subscriptions = await getParentSubscriptionsForEleve((presence as any).eleve_id);

          if (subscriptions.length > 0) {
            await sendPushToSubscriptions(subscriptions, {
              title: `Absence - ${eleveNom}`,
              body: `${eleveNom} a été marqué(e) absent(e) le ${dateFormatted}`,
              icon: '/icon-192x192.png',
              data: {
                type: 'absence',
                eleveId: (presence as any).eleve_id,
                url: `/parent/enfants/${(presence as any).eleve_id}`,
              },
            }).catch((error) => {
              logger.error('[modifierPresence] Erreur envoi notification:', error);
            });
          }
        }
      } catch (error) {
        logger.error('[modifierPresence] Erreur notification:', error);
      }
    }

    revalidatePath('/prof');
    revalidatePath('/admin/presences');
    revalidatePath('/admin/dashboard');
    revalidatePath(`/parent/enfants/${(presence as any).eleve_id}`);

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

/**
 * Récupère toutes les classes de l'organisation du professeur
 * (pas seulement ses classes affectées)
 */
export async function getToutesClassesOrganisation(): Promise<ActionResult<Classe[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs et administrateurs' };
    }

    const supabase = await createClient();
    const account = await getCurrentAccount();

    if (!account || !account.organisation_id) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const { data, error } = await supabase
      .from('classes')
      .select('*')
      .eq('organisation_id', account.organisation_id)
      .eq('actif', true)
      .order('nom', { ascending: true });

    if (error) throw error;

    return {
      success: true,
      data: data as Classe[],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des classes',
    };
  }
}

/**
 * Changer la classe d'un élève
 * Le professeur peut déplacer un élève vers n'importe quelle classe de son organisation
 */
export async function changerClasseEleve(
  eleveId: string,
  nouvelleClasseId: string
): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs et administrateurs' };
    }

    const supabase = await createClient();
    const account = await getCurrentAccount();

    // Vérifier que l'élève existe et appartient à la bonne organisation
    const { data: eleve, error: eleveError } = await supabase
      .from('eleves')
      .select('id, organisation_id, classe_id')
      .eq('id', eleveId)
      .maybeSingle();

    if (eleveError || !eleve) {
      return { success: false, error: 'Élève introuvable' };
    }

    if (eleve.organisation_id !== account?.organisation_id) {
      return { success: false, error: 'Élève d\'une autre organisation' };
    }

    // Vérifier que la nouvelle classe existe et appartient à la bonne organisation
    const { data: classe, error: classeError } = await supabase
      .from('classes')
      .select('id, organisation_id')
      .eq('id', nouvelleClasseId)
      .maybeSingle();

    if (classeError || !classe) {
      return { success: false, error: 'Classe introuvable' };
    }

    if (classe.organisation_id !== account?.organisation_id) {
      return { success: false, error: 'Classe d\'une autre organisation' };
    }

    // Mettre à jour la classe de l'élève
    const { error: updateError } = await supabase
      .from('eleves')
      .update({ classe_id: nouvelleClasseId })
      .eq('id', eleveId);

    if (updateError) throw updateError;

    revalidatePath('/prof/eleves');
    revalidatePath(`/prof/eleves/${eleveId}`);

    return {
      success: true,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors du changement de classe',
    };
  }
}

/**
 * Récupère les élèves à risque (absences fréquentes) pour les classes du professeur
 */
export async function getElevesARisque(): Promise<ActionResult<{
  eleve_id: string;
  prenom: string;
  nom: string;
  classe_nom: string;
  absences_mois: number;
  absences_non_justifiees: number;
  taux_presence: number;
}[]>> {
  try {
    const supabase = await createClient();
    const account = await getCurrentAccount();

    if (!account || !account.professeur_id) {
      return { success: false, error: 'Professeur non trouvé' };
    }

    const professeurId = account.professeur_id;

    // Récupérer les classes du professeur
    const { data: affectations } = await supabase
      .from('affectations_profs_classes')
      .select('classe_id')
      .eq('professeur_id', professeurId)
      .eq('actif', true);

    const classeIds = affectations?.map((aff: any) => aff.classe_id) || [];

    if (classeIds.length === 0) {
      return { success: true, data: [] };
    }

    // Dates du mois en cours
    const now = new Date();
    const debutMois = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
    const finMois = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];

    // Récupérer les présences du mois pour les élèves des classes
    const { data: presences, error: presencesError } = await supabase
      .from('presences')
      .select(`
        eleve_id,
        statut,
        justifie,
        eleve:eleves!presences_eleve_id_fkey(id, prenom, nom, classe_id),
        classe:classes!presences_classe_id_fkey(nom)
      `)
      .in('classe_id', classeIds)
      .gte('date', debutMois)
      .lte('date', finMois);

    if (presencesError) throw presencesError;

    // Grouper par élève et calculer les stats
    const statsParEleve: Record<string, {
      eleve_id: string;
      prenom: string;
      nom: string;
      classe_nom: string;
      total: number;
      presents: number;
      absents: number;
      absents_non_justifies: number;
    }> = {};

    presences?.forEach((p: any) => {
      const eleveId = p.eleve_id;
      if (!statsParEleve[eleveId]) {
        statsParEleve[eleveId] = {
          eleve_id: eleveId,
          prenom: p.eleve?.prenom || '',
          nom: p.eleve?.nom || '',
          classe_nom: p.classe?.nom || '',
          total: 0,
          presents: 0,
          absents: 0,
          absents_non_justifies: 0,
        };
      }

      statsParEleve[eleveId].total++;

      if (p.statut === 'present' || p.statut === 'retard') {
        statsParEleve[eleveId].presents++;
      } else if (p.statut === 'absent') {
        statsParEleve[eleveId].absents++;
        if (!p.justifie) {
          statsParEleve[eleveId].absents_non_justifies++;
        }
      }
    });

    // Filtrer les élèves à risque (>= 2 absences non justifiées ou taux < 80%)
    const elevesARisque = Object.values(statsParEleve)
      .filter(s => s.absents_non_justifies >= 2 || (s.total > 0 && (s.presents / s.total) < 0.8))
      .map(s => ({
        eleve_id: s.eleve_id,
        prenom: s.prenom,
        nom: s.nom,
        classe_nom: s.classe_nom,
        absences_mois: s.absents,
        absences_non_justifiees: s.absents_non_justifies,
        taux_presence: s.total > 0 ? Math.round((s.presents / s.total) * 100) : 0,
      }))
      .sort((a, b) => b.absences_non_justifiees - a.absences_non_justifiees);

    return { success: true, data: elevesARisque };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur récupération élèves à risque',
    };
  }
}

/**
 * Récupère le planning de la semaine pour le professeur
 */
export async function getPlanningSemaine(): Promise<ActionResult<{
  jour: string;
  jourNom: string;
  classes: { id: string; nom: string; horaire_debut: string | null; horaire_fin: string | null }[];
}[]>> {
  try {
    const supabase = await createClient();
    const account = await getCurrentAccount();

    if (!account || !account.professeur_id) {
      return { success: false, error: 'Professeur non trouvé' };
    }

    const professeurId = account.professeur_id;

    // Récupérer les classes avec leurs horaires
    const { data: affectations, error } = await supabase
      .from('affectations_profs_classes')
      .select(`
        classes(id, nom, jours_semaine, horaire_debut, horaire_fin, horaires_par_jour)
      `)
      .eq('professeur_id', professeurId)
      .eq('actif', true);

    if (error) throw error;

    const joursOrdre = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
    const joursNoms: Record<string, string> = {
      lundi: 'Lundi',
      mardi: 'Mardi',
      mercredi: 'Mercredi',
      jeudi: 'Jeudi',
      vendredi: 'Vendredi',
      samedi: 'Samedi',
      dimanche: 'Dimanche',
    };

    // Construire le planning par jour
    const planningParJour: Record<string, { id: string; nom: string; horaire_debut: string | null; horaire_fin: string | null }[]> = {};

    joursOrdre.forEach(j => { planningParJour[j] = []; });

    affectations?.forEach((aff: any) => {
      const classe = aff.classes;
      if (!classe) return;

      const joursClasse = (classe.jours_semaine || []).map((j: string) => j.toLowerCase());

      joursClasse.forEach((jour: string) => {
        if (planningParJour[jour]) {
          // Déterminer l'horaire (par jour si dispo)
          let horaire_debut = classe.horaire_debut;
          let horaire_fin = classe.horaire_fin;

          if (classe.horaires_par_jour) {
            const horairesJour = typeof classe.horaires_par_jour === 'string'
              ? JSON.parse(classe.horaires_par_jour)
              : classe.horaires_par_jour;

            if (horairesJour[jour]) {
              horaire_debut = horairesJour[jour].debut || horaire_debut;
              horaire_fin = horairesJour[jour].fin || horaire_fin;
            }
          }

          planningParJour[jour].push({
            id: classe.id,
            nom: classe.nom,
            horaire_debut,
            horaire_fin,
          });
        }
      });
    });

    // Trier les classes par horaire
    Object.keys(planningParJour).forEach(jour => {
      planningParJour[jour].sort((a, b) => {
        if (!a.horaire_debut) return 1;
        if (!b.horaire_debut) return -1;
        return a.horaire_debut.localeCompare(b.horaire_debut);
      });
    });

    // Construire le résultat
    const planning = joursOrdre
      .filter(j => planningParJour[j].length > 0)
      .map(j => ({
        jour: j,
        jourNom: joursNoms[j],
        classes: planningParJour[j],
      }));

    return { success: true, data: planning };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur récupération planning',
    };
  }
}

/**
 * Récupère le récapitulatif hebdomadaire pour le professeur
 */
export async function getRecapHebdo(): Promise<ActionResult<{
  semaine: { debut: string; fin: string };
  total_cours: number;
  total_eleves_vus: number;
  presents: number;
  absents: number;
  retards: number;
  taux_presence: number;
  par_classe: { classe: string; presents: number; absents: number; retards: number }[];
}>> {
  try {
    const supabase = await createClient();
    const account = await getCurrentAccount();

    if (!account || !account.professeur_id) {
      return { success: false, error: 'Professeur non trouvé' };
    }

    const professeurId = account.professeur_id;

    // Calculer les dates de la semaine en cours
    const now = new Date();
    const jourSemaine = now.getDay();
    const debutSemaine = new Date(now);
    debutSemaine.setDate(now.getDate() - (jourSemaine === 0 ? 6 : jourSemaine - 1));
    const finSemaine = new Date(debutSemaine);
    finSemaine.setDate(debutSemaine.getDate() + 6);

    const dateDebut = debutSemaine.toISOString().split('T')[0];
    const dateFin = finSemaine.toISOString().split('T')[0];

    // Récupérer les classes du professeur
    const { data: affectations } = await supabase
      .from('affectations_profs_classes')
      .select('classe_id')
      .eq('professeur_id', professeurId)
      .eq('actif', true);

    const classeIds = affectations?.map((aff: any) => aff.classe_id) || [];

    if (classeIds.length === 0) {
      return {
        success: true,
        data: {
          semaine: { debut: dateDebut, fin: dateFin },
          total_cours: 0,
          total_eleves_vus: 0,
          presents: 0,
          absents: 0,
          retards: 0,
          taux_presence: 0,
          par_classe: [],
        },
      };
    }

    // Récupérer les présences de la semaine
    const { data: presences, error: presencesError } = await supabase
      .from('presences')
      .select(`
        statut,
        eleve_id,
        classe:classes!presences_classe_id_fkey(nom)
      `)
      .in('classe_id', classeIds)
      .gte('date', dateDebut)
      .lte('date', dateFin);

    if (presencesError) throw presencesError;

    // Calculer les stats globales
    const elevesVus = new Set<string>();
    let presents = 0;
    let absents = 0;
    let retards = 0;
    const parClasse: Record<string, { classe: string; presents: number; absents: number; retards: number }> = {};

    presences?.forEach((p: any) => {
      elevesVus.add(p.eleve_id);
      const classeNom = p.classe?.nom || 'Inconnue';

      if (!parClasse[classeNom]) {
        parClasse[classeNom] = { classe: classeNom, presents: 0, absents: 0, retards: 0 };
      }

      if (p.statut === 'present') {
        presents++;
        parClasse[classeNom].presents++;
      } else if (p.statut === 'absent') {
        absents++;
        parClasse[classeNom].absents++;
      } else if (p.statut === 'retard') {
        retards++;
        parClasse[classeNom].retards++;
      }
    });

    const total = presents + absents + retards;
    const taux_presence = total > 0 ? Math.round(((presents + retards) / total) * 100) : 0;

    return {
      success: true,
      data: {
        semaine: { debut: dateDebut, fin: dateFin },
        total_cours: total,
        total_eleves_vus: elevesVus.size,
        presents,
        absents,
        retards,
        taux_presence,
        par_classe: Object.values(parClasse),
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur récupération récap hebdo',
    };
  }
}
