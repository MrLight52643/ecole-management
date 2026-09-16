'use server';

import { revalidatePath } from 'next/cache';
import { query, queryOne, execute } from '@/lib/db';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import type { Tables } from '@/types/database.types';
import { getParentSubscriptionsForEleve } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
import { logger } from '@/lib/utils/logger';
import { requireOrganisationId } from '@/lib/helpers/organisation';
import { horaireDuJour, nomJour } from '@/lib/helpers/horaires-classe';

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
    const account = await getCurrentAccount();

    if (!account || !account.professeur_id) {
      return {
        success: false,
        error: 'Professeur non trouvé',
      };
    }

    const classes = await query<Classe>(
      `SELECT c.*
       FROM classes c
       INNER JOIN affectations_profs_classes apc ON apc.classe_id = c.id
       WHERE apc.professeur_id = $1 AND apc.actif = true AND apc.date_fin IS NULL
         AND c.actif = true`,
      [account.professeur_id]
    );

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
    const role = await getCurrentUserRole();

    if (!role || (role !== 'professeur' && role !== 'admin')) {
      return {
        success: false,
        error: 'Accès non autorisé',
      };
    }

    const eleves = await query<Eleve>(
      `SELECT * FROM eleves
       WHERE classe_id = $1 AND actif = true
       ORDER BY LOWER(nom) ASC, LOWER(prenom) ASC`,
      [classeId]
    );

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
    const today = new Date().toISOString().split('T')[0];

    const presences = await query<Presence>(
      `SELECT * FROM presences
       WHERE classe_id = $1 AND date = $2`,
      [classeId, today]
    );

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
 * Récupère les élèves dont l'absence prévue a été validée pour aujourd'hui
 */
export async function getAbsencesPrevuesValideesDuJour(classeId: string): Promise<ActionResult<string[]>> {
  try {
    const today = new Date().toISOString().split('T')[0];

    const absences = await query<{ eleve_id: string }>(
      `SELECT eleve_id FROM absences_prevues
       WHERE classe_id = $1 AND date = $2 AND statut = 'valide'`,
      [classeId, today]
    );

    return {
      success: true,
      data: (absences || []).map((a) => a.eleve_id),
    };

  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des absences prévues',
    };
  }
}

const MOTIF_JUSTIFICATION_PROF = 'Justifié par le professeur';

/**
 * Marque les présences pour plusieurs élèves (appel complet)
 */
export async function marquerPresences(
  classeId: string,
  presences: Array<{ eleveId: string; statut: 'present' | 'absent' | 'retard'; dureeRetard?: number; justifie?: boolean }>
): Promise<ActionResult> {
  try {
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
    const existingPresences = await query<{ id: string; eleve_id: string; statut: string; justifie: boolean | null }>(
      `SELECT id, eleve_id, statut, justifie FROM presences
       WHERE classe_id = $1 AND date = $2`,
      [classeId, today]
    );

    const existingMap = new Map(
      existingPresences.map(p => [p.eleve_id, p])
    );

    const toInsert = [];
    const toUpdate = [];

    for (const presence of presences) {
      const existing = existingMap.get(presence.eleveId);

      const justifie = presence.statut === 'absent' && presence.justifie === true;

      if (existing) {
        const statutChange = existing.statut !== presence.statut;
        if (statutChange || Boolean(existing.justifie) !== justifie) {
          toUpdate.push({
            id: existing.id,
            statut: presence.statut,
            duree_retard: presence.statut === 'retard' ? (presence.dureeRetard || null) : null,
            justifie,
            statutChange,
            eleveId: presence.eleveId,
          });
        }
      } else {
        toInsert.push({
          eleve_id: presence.eleveId,
          classe_id: classeId,
          professeur_id: professeurId,
          date: today,
          statut: presence.statut,
          duree_retard: presence.statut === 'retard' ? (presence.dureeRetard || null) : null,
          justifie,
        });
      }
    }

    // Insérer nouvelles présences
    if (toInsert.length > 0) {
      for (const item of toInsert) {
        const insertedPresence = await queryOne<{ id: string; eleve_id: string; statut: string; date: string }>(
          `INSERT INTO presences (eleve_id, classe_id, professeur_id, date, statut, duree_retard, justifie, motif_justification, date_justification)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CASE WHEN $7 THEN NOW() ELSE NULL END)
           RETURNING id, eleve_id, statut, date`,
          [item.eleve_id, item.classe_id, item.professeur_id, item.date, item.statut, item.duree_retard, item.justifie, item.justifie ? MOTIF_JUSTIFICATION_PROF : null]
        );

        // Envoyer notification push pour nouvelle absence
        if (insertedPresence && insertedPresence.statut === 'absent') {
          const eleve = await queryOne<{ nom: string; prenom: string }>(
            'SELECT nom, prenom FROM eleves WHERE id = $1',
            [insertedPresence.eleve_id]
          );

          if (eleve) {
            const eleveNom = `${eleve.prenom} ${eleve.nom}`;
            const dateFormatted = new Date(insertedPresence.date).toLocaleDateString('fr-FR');

            const subscriptions = await getParentSubscriptionsForEleve(insertedPresence.eleve_id);

            if (subscriptions.length > 0) {
              await sendPushToSubscriptions(subscriptions, {
                title: eleveNom,
                body: `était absent le ${dateFormatted}`,
                icon: '/icon-192x192.png',
                data: {
                  type: 'absence',
                  eleveId: insertedPresence.eleve_id,
                  url: `/parent/enfants/${insertedPresence.eleve_id}`,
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
      await execute(
        `UPDATE presences
         SET statut = $1, duree_retard = $2, justifie = $3, motif_justification = $4,
             date_justification = CASE WHEN $3 THEN COALESCE(date_justification, NOW()) ELSE NULL END
         WHERE id = $5`,
        [update.statut, update.duree_retard, update.justifie, update.justifie ? MOTIF_JUSTIFICATION_PROF : null, update.id]
      );

      // Envoyer notification si changement vers absence
      if (update.statut === 'absent' && update.statutChange) {
        try {
          const presence = await queryOne<{ eleve_id: string; date: string }>(
            'SELECT eleve_id, date FROM presences WHERE id = $1',
            [update.id]
          );

          if (presence) {
            const eleve = await queryOne<{ nom: string; prenom: string }>(
              'SELECT nom, prenom FROM eleves WHERE id = $1',
              [presence.eleve_id]
            );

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
    const today = new Date().toISOString().split('T')[0];

    // Vérifier que la présence existe et est du jour
    const presence = await queryOne<{ id: string; date: string; eleve_id: string }>(
      'SELECT id, date, eleve_id FROM presences WHERE id = $1 AND date = $2',
      [presenceId, today]
    );

    if (!presence) {
      return {
        success: false,
        error: 'Présence non trouvée ou trop ancienne',
      };
    }

    // Mettre à jour
    await execute(
      'UPDATE presences SET statut = $1 WHERE id = $2',
      [nouveauStatut, presenceId]
    );

    // Envoyer notification si changement vers absence
    if (nouveauStatut === 'absent') {
      try {
        const eleve = await queryOne<{ nom: string; prenom: string }>(
          'SELECT nom, prenom FROM eleves WHERE id = $1',
          [presence.eleve_id]
        );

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
    revalidatePath(`/parent/enfants/${presence.eleve_id}`);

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
    const affectations = await query<{ classe_id: string }>(
      `SELECT classe_id FROM affectations_profs_classes
       WHERE professeur_id = $1 AND actif = true AND date_fin IS NULL`,
      [professeurId]
    );

    const nombreClasses = affectations.length;
    const classeIds = affectations.map(aff => aff.classe_id);

    // Compter les élèves
    let nombreElevesTotal = 0;
    if (classeIds.length > 0) {
      const placeholders = classeIds.map((_, i) => `$${i + 1}`).join(', ');
      const countResult = await queryOne<{ count: string }>(
        `SELECT COUNT(*) as count FROM eleves
         WHERE classe_id IN (${placeholders}) AND actif = true
         AND organisation_id = $${classeIds.length + 1}`,
        [...classeIds, await requireOrganisationId()]
      );
      nombreElevesTotal = parseInt(countResult?.count || '0');
    }

    // Statistiques présences du jour
    let presencesAujourdhui = {
      total: 0,
      presents: 0,
      absents: 0,
      retards: 0,
    };

    if (classeIds.length > 0) {
      const placeholders = classeIds.map((_, i) => `$${i + 2}`).join(', ');
      const presences = await query<{ statut: string }>(
        `SELECT statut FROM presences
         WHERE classe_id IN (${placeholders}) AND date = $1
         AND organisation_id = $${classeIds.length + 2}`,
        [today, ...classeIds, await requireOrganisationId()]
      );

      if (presences.length > 0) {
        const presents_uniquement = presences.filter(p => p.statut === 'present').length;
        presencesAujourdhui.absents = presences.filter(p => p.statut === 'absent').length;
        presencesAujourdhui.retards = presences.filter(p => p.statut === 'retard').length;
        presencesAujourdhui.presents = presents_uniquement + presencesAujourdhui.retards;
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
    const account = await getCurrentAccount();

    if (!account || !account.professeur_id) {
      return {
        success: false,
        error: 'Professeur non trouvé',
      };
    }

    const professeurId = account.professeur_id;

    // Récupérer les classes du professeur
    const affectations = await query<{ classe_id: string }>(
      `SELECT classe_id FROM affectations_profs_classes
       WHERE professeur_id = $1 AND actif = true`,
      [professeurId]
    );

    const classeIds = affectations.map(aff => aff.classe_id);

    if (classeIds.length === 0) {
      return {
        success: true,
        data: [],
      };
    }

    // Récupérer les présences récentes avec les classes
    const placeholders = classeIds.map((_, i) => `$${i + 1}`).join(', ');
    const presences = await query<{
      date: string;
      classe_id: string;
      statut: string;
      classe_nom: string;
      classe_actif: boolean;
      classe_organisation_id: string;
    }>(
      `SELECT p.date, p.classe_id, p.statut, c.nom as classe_nom, c.actif as classe_actif, c.organisation_id as classe_organisation_id
       FROM presences p
       LEFT JOIN classes c ON c.id = p.classe_id
       WHERE p.classe_id IN (${placeholders})
       ORDER BY p.date DESC
       LIMIT $${classeIds.length + 1}`,
      [...classeIds, limit * 10]
    );

    if (presences.length === 0) {
      return { success: true, data: [] };
    }

    // Regrouper par date et classe
    const groupes = new Map<string, any>();

    for (const presence of presences) {
      const key = `${presence.date}_${presence.classe_id}`;

      if (!groupes.has(key)) {
        groupes.set(key, {
          date: presence.date,
          classe: {
            id: presence.classe_id,
            nom: presence.classe_nom,
            actif: presence.classe_actif,
            organisation_id: presence.classe_organisation_id,
          },
          nombrePresents: 0,
          nombreAbsents: 0,
          nombreRetards: 0,
        });
      }

      const groupe = groupes.get(key);

      if (presence.statut === 'present') {
        groupe.nombrePresents++;
      } else if (presence.statut === 'absent') {
        groupe.nombreAbsents++;
      } else if (presence.statut === 'retard') {
        groupe.nombreRetards++;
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
 */
export async function getToutesClassesOrganisation(): Promise<ActionResult<Classe[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs et administrateurs' };
    }

    const account = await getCurrentAccount();

    if (!account || !account.organisation_id) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const classes = await query<Classe>(
      `SELECT * FROM classes
       WHERE organisation_id = $1 AND actif = true
       ORDER BY LOWER(nom) ASC`,
      [account.organisation_id]
    );

    return {
      success: true,
      data: classes as Classe[],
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

    const account = await getCurrentAccount();

    // Vérifier que l'élève existe et appartient à la bonne organisation
    const eleve = await queryOne<{ id: string; organisation_id: string; classe_id: string }>(
      'SELECT id, organisation_id, classe_id FROM eleves WHERE id = $1',
      [eleveId]
    );

    if (!eleve) {
      return { success: false, error: 'Élève introuvable' };
    }

    if (eleve.organisation_id !== account?.organisation_id) {
      return { success: false, error: 'Élève d\'une autre organisation' };
    }

    // Vérifier que la nouvelle classe existe et appartient à la bonne organisation
    const classe = await queryOne<{ id: string; organisation_id: string }>(
      'SELECT id, organisation_id FROM classes WHERE id = $1',
      [nouvelleClasseId]
    );

    if (!classe) {
      return { success: false, error: 'Classe introuvable' };
    }

    if (classe.organisation_id !== account?.organisation_id) {
      return { success: false, error: 'Classe d\'une autre organisation' };
    }

    // Mettre à jour la classe de l'élève
    await execute(
      'UPDATE eleves SET classe_id = $1 WHERE id = $2',
      [nouvelleClasseId, eleveId]
    );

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
    const account = await getCurrentAccount();

    if (!account || !account.professeur_id) {
      return { success: false, error: 'Professeur non trouvé' };
    }

    const professeurId = account.professeur_id;

    // Récupérer les classes du professeur
    const affectations = await query<{ classe_id: string }>(
      `SELECT classe_id FROM affectations_profs_classes
       WHERE professeur_id = $1 AND actif = true`,
      [professeurId]
    );

    const classeIds = affectations.map(aff => aff.classe_id);

    if (classeIds.length === 0) {
      return { success: true, data: [] };
    }

    // Dates du mois en cours
    const now = new Date();
    const debutMois = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
    const finMois = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];

    // Récupérer les présences du mois
    const placeholders = classeIds.map((_, i) => `$${i + 3}`).join(', ');
    const presences = await query<{
      eleve_id: string;
      statut: string;
      justifie: boolean;
      eleve_prenom: string;
      eleve_nom: string;
      classe_nom: string;
    }>(
      `SELECT p.eleve_id, p.statut, p.justifie,
              e.prenom as eleve_prenom, e.nom as eleve_nom,
              c.nom as classe_nom
       FROM presences p
       LEFT JOIN eleves e ON e.id = p.eleve_id
       LEFT JOIN classes c ON c.id = p.classe_id
       WHERE p.classe_id IN (${placeholders}) AND p.date >= $1 AND p.date <= $2
       AND p.organisation_id = $${classeIds.length + 3}`,
      [debutMois, finMois, ...classeIds, await requireOrganisationId()]
    );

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

    presences.forEach(p => {
      const eleveId = p.eleve_id;
      if (!statsParEleve[eleveId]) {
        statsParEleve[eleveId] = {
          eleve_id: eleveId,
          prenom: p.eleve_prenom || '',
          nom: p.eleve_nom || '',
          classe_nom: p.classe_nom || '',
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
    const account = await getCurrentAccount();

    if (!account || !account.professeur_id) {
      return { success: false, error: 'Professeur non trouvé' };
    }

    const professeurId = account.professeur_id;

    // Récupérer les classes avec leurs horaires
    const affectations = await query<{
      classe_id: string;
      classe_nom: string;
      jours_semaine: string[] | null;
      horaire_debut: string | null;
      horaire_fin: string | null;
      horaires_par_jour: any;
    }>(
      `SELECT c.id as classe_id, c.nom as classe_nom, c.jours_semaine, c.horaire_debut, c.horaire_fin, c.horaires_par_jour
       FROM affectations_profs_classes apc
       LEFT JOIN classes c ON c.id = apc.classe_id
       WHERE apc.professeur_id = $1 AND apc.actif = true`,
      [professeurId]
    );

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

    affectations.forEach(aff => {
      if (!aff.classe_id) return;

      const joursClasse = (aff.jours_semaine || []).map((j: string) => j.toLowerCase());

      joursClasse.forEach((jour: string) => {
        if (planningParJour[jour]) {
          const horaires = horaireDuJour(aff, jour);

          planningParJour[jour].push({
            id: aff.classe_id,
            nom: aff.classe_nom,
            horaire_debut: horaires.debut,
            horaire_fin: horaires.fin,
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
    const affectations = await query<{ classe_id: string }>(
      `SELECT classe_id FROM affectations_profs_classes
       WHERE professeur_id = $1 AND actif = true`,
      [professeurId]
    );

    const classeIds = affectations.map(aff => aff.classe_id);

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
    const placeholders = classeIds.map((_, i) => `$${i + 3}`).join(', ');
    const presences = await query<{
      statut: string;
      eleve_id: string;
      classe_nom: string;
    }>(
      `SELECT p.statut, p.eleve_id, c.nom as classe_nom
       FROM presences p
       LEFT JOIN classes c ON c.id = p.classe_id
       WHERE p.classe_id IN (${placeholders}) AND p.date >= $1 AND p.date <= $2
       AND p.organisation_id = $${classeIds.length + 3}`,
      [dateDebut, dateFin, ...classeIds, await requireOrganisationId()]
    );

    // Calculer les stats globales
    const elevesVus = new Set<string>();
    let presents = 0;
    let absents = 0;
    let retards = 0;
    const parClasse: Record<string, { classe: string; presents: number; absents: number; retards: number }> = {};

    presences.forEach(p => {
      elevesVus.add(p.eleve_id);
      const classeNom = p.classe_nom || 'Inconnue';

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

/**
 * Ce qu'il reste a faire au professeur aujourd'hui : l'appel de chaque cours
 * du jour, les recitations non notees et les absences a justifier.
 */
export async function getAFaireAujourdhui(): Promise<ActionResult<{
  cours: {
    classeId: string;
    classeNom: string;
    horaireDebut: string | null;
    horaireFin: string | null;
    appelFait: boolean;
    elevesTotal: number;
    recitationsNotees: number;
  }[];
  absencesAJustifier: number;
}>> {
  try {
    const account = await getCurrentAccount();

    if (!account || !account.professeur_id) {
      return { success: false, error: 'Professeur non trouvé' };
    }

    const professeurId = account.professeur_id;
    const aujourdhui = new Date();
    const jour = nomJour(aujourdhui);
    const dateStr = aujourdhui.toISOString().split('T')[0];

    const classes = await query<{
      id: string;
      nom: string;
      horaire_debut: string | null;
      horaire_fin: string | null;
      horaires_par_jour: unknown;
      eleves_total: string;
      presences_saisies: string;
      recitations_notees: string;
    }>(
      `SELECT c.id, c.nom, c.horaire_debut, c.horaire_fin, c.horaires_par_jour,
              (SELECT count(*) FROM eleves e WHERE e.classe_id = c.id AND e.actif = true) AS eleves_total,
              (SELECT count(*) FROM presences p WHERE p.classe_id = c.id AND p.date = $3) AS presences_saisies,
              (SELECT count(*) FROM recitations_coran r
                WHERE r.classe_id = c.id AND r.date_recitation = $3) AS recitations_notees
       FROM affectations_profs_classes apc
       JOIN classes c ON c.id = apc.classe_id
       WHERE apc.professeur_id = $1 AND apc.actif = true
         AND c.actif = true AND c.jours_semaine @> ARRAY[$2]::text[]
       ORDER BY c.nom`,
      [professeurId, jour, dateStr]
    );

    const absences = await queryOne<{ total: string }>(
      `SELECT count(*) AS total
       FROM presences p
       JOIN affectations_profs_classes apc ON apc.classe_id = p.classe_id
       WHERE apc.professeur_id = $1 AND apc.actif = true
         AND p.statut = 'absent' AND p.justifie = false`,
      [professeurId]
    );

    return {
      success: true,
      data: {
        cours: (classes || []).map((classe) => {
          const horaires = horaireDuJour(classe, jour);
          return {
            classeId: classe.id,
            classeNom: classe.nom,
            horaireDebut: horaires.debut,
            horaireFin: horaires.fin,
            appelFait: parseInt(classe.presences_saisies) > 0,
            elevesTotal: parseInt(classe.eleves_total),
            recitationsNotees: parseInt(classe.recitations_notees),
          };
        }),
        absencesAJustifier: parseInt(absences?.total || '0'),
      },
    };
  } catch (error) {
    logger.error('Erreur getAFaireAujourdhui:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}
