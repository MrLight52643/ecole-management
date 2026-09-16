'use server';

import { revalidatePath } from 'next/cache';
import { query, queryOne, execute } from '@/lib/db';
import { getCurrentAccount } from '@/lib/auth/actions';
import { getCurrentUserOrganisationId, requireOrganisationId } from '@/lib/helpers/organisation';
import { horaireDuJour, nomJour } from '@/lib/helpers/horaires-classe';
import {
  enMinutes,
  FERMETURE_ANTICIPEE_MIN,
  FERMETURE_AUTO_MIN,
  OUVERTURE_POINTAGE_MIN,
} from '@/lib/constants/sessions-cours';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
};

export type SessionCours = {
  id: string;
  professeur_id: string;
  classe_id: string;
  date: string;
  heure_arrivee: string;
  heure_depart: string | null;
  heure_prevue_debut: string;
  heure_prevue_fin: string;
  retard_minutes: number | null;
  depart_anticipe_minutes: number | null;
  duree_effective_minutes: number | null;
  duree_prevue_minutes: number | null;
  notes: string | null;
  statut: 'en_cours' | 'termine' | 'annule';
  created_at: string;
  updated_at: string;
};

export type CoursDuJour = {
  classe: {
    id: string;
    nom: string;
    horaire_debut: string | null;
    horaire_fin: string | null;
  };
  sessionEnCours: SessionCours | null;
  sessionTerminee: SessionCours | null;
};

export type StatsSessionsProfesseur = {
  total_sessions: number;
  sessions_terminees: number;
  total_retard_minutes: number;
  total_depart_anticipe_minutes: number;
  moyenne_retard_minutes: number;
  moyenne_depart_anticipe_minutes: number;
  taux_ponctualite_arrivee: number;
  taux_ponctualite_depart: number;
  duree_moyenne_effective: number;
  duree_moyenne_prevue: number;
  taux_respect_duree: number;
};

/**
 * Démarrer une session de cours (enregistrer l'heure d'arrivée)
 */
export async function demarrerSession(
  classeId: string,
  heureArrivee: string // Format: "HH:MM"
): Promise<ActionResult<SessionCours>> {
  try {
    const account = await getCurrentAccount();

    if (!account || !account.professeur_id) {
      return { success: false, error: 'Professeur non trouvé' };
    }

    // Récupérer les horaires de la classe
    const classeData = await queryOne<{
      horaire_debut: string | null;
      horaire_fin: string | null;
      horaires_par_jour: unknown;
    }>(
      'SELECT horaire_debut, horaire_fin, horaires_par_jour FROM classes WHERE id = $1',
      [classeId]
    );

    if (!classeData) {
      return { success: false, error: 'Classe non trouvée' };
    }

    const maintenant = new Date();
    const horaires = horaireDuJour(classeData, nomJour(maintenant));

    if (!horaires.debut || !horaires.fin) {
      return { success: false, error: 'Horaires de la classe non définis' };
    }

    // Le pointage n'ouvre que 15 minutes avant le debut du cours
    const ouverture = enMinutes(horaires.debut) - OUVERTURE_POINTAGE_MIN;
    if (enMinutes(heureArrivee) < ouverture) {
      const h = Math.floor(ouverture / 60).toString().padStart(2, '0');
      const m = (ouverture % 60).toString().padStart(2, '0');
      return {
        success: false,
        error: `Vous pourrez entrer en cours à partir de ${h}:${m}`,
      };
    }

    const today = maintenant.toISOString().split('T')[0];

    // Vérifier si une session existe déjà aujourd'hui
    const existingSession = await queryOne<{ id: string }>(
      `SELECT id FROM sessions_cours
       WHERE professeur_id = $1 AND classe_id = $2 AND date = $3 AND statut != 'annule'`,
      [account.professeur_id, classeId, today]
    );

    if (existingSession) {
      return { success: false, error: 'Une session est déjà en cours pour cette classe aujourd\'hui' };
    }

    // Récupérer l'organisation
    const organisationId = await getCurrentUserOrganisationId();

    // Créer la session
    const session = await queryOne<SessionCours>(
      `INSERT INTO sessions_cours (professeur_id, classe_id, date, heure_arrivee, heure_prevue_debut, heure_prevue_fin, statut, organisation_id)
       VALUES ($1, $2, $3, $4, $5, $6, 'en_cours', $7)
       RETURNING *`,
      [account.professeur_id, classeId, today, heureArrivee, horaires.debut, horaires.fin, organisationId]
    );

    if (!session) {
      return { success: false, error: 'Erreur lors de la création de la session' };
    }

    revalidatePath('/prof');

    return {
      success: true,
      data: session,
      message: `Session démarrée à ${heureArrivee}`,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors du démarrage de la session',
    };
  }
}

/**
 * Terminer une session de cours (enregistrer l'heure de départ)
 */
export async function terminerSession(
  sessionId: string,
  heureDepart: string // Format: "HH:MM"
): Promise<ActionResult<SessionCours>> {
  try {
    const prevue = await queryOne<{ heure_prevue_fin: string }>(
      'SELECT heure_prevue_fin FROM sessions_cours WHERE id = $1',
      [sessionId]
    );

    if (!prevue) {
      return { success: false, error: 'Session non trouvée' };
    }

    // On ne peut pas cloturer plus de 15 minutes avant la fin prevue
    const ouverture = enMinutes(prevue.heure_prevue_fin) - FERMETURE_ANTICIPEE_MIN;
    if (enMinutes(heureDepart) < ouverture) {
      const h = Math.floor(ouverture / 60).toString().padStart(2, '0');
      const m = (ouverture % 60).toString().padStart(2, '0');
      return {
        success: false,
        error: `Vous pourrez quitter le cours à partir de ${h}:${m}`,
      };
    }

    const session = await queryOne<SessionCours>(
      `UPDATE sessions_cours SET heure_depart = $1, statut = 'termine' WHERE id = $2 RETURNING *`,
      [heureDepart, sessionId]
    );

    if (!session) {
      return { success: false, error: 'Session non trouvée' };
    }

    revalidatePath('/prof');

    return {
      success: true,
      data: session,
      message: `Session terminée à ${heureDepart}`,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la fin de la session',
    };
  }
}

/**
 * Récupérer la session en cours pour une classe
 */
export async function getSessionEnCours(classeId: string): Promise<ActionResult<SessionCours | null>> {
  try {
    const account = await getCurrentAccount();

    if (!account || !account.professeur_id) {
      return { success: false, error: 'Professeur non trouvé' };
    }

    const today = new Date().toISOString().split('T')[0];

    const session = await queryOne<SessionCours>(
      `SELECT * FROM sessions_cours
       WHERE professeur_id = $1 AND classe_id = $2 AND date = $3 AND statut = 'en_cours'`,
      [account.professeur_id, classeId, today]
    );

    return {
      success: true,
      data: session,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération de la session',
    };
  }
}

/**
 * Récupérer les sessions d'un professeur avec filtres
 */
export async function getSessionsProfesseur(
  professeurId?: string,
  dateDebut?: string,
  dateFin?: string
): Promise<ActionResult<SessionCours[]>> {
  try {
    const account = await getCurrentAccount();

    // Si pas de professeurId fourni, utiliser celui du compte connecté
    const targetProfesseurId = professeurId || account?.professeur_id;

    if (!targetProfesseurId) {
      return { success: false, error: 'Professeur non trouvé' };
    }

    let sql = `
      SELECT s.*,
             CASE WHEN c.id IS NOT NULL
                  THEN json_build_object('id', c.id, 'nom', c.nom, 'niveau', c.niveau)
                  ELSE NULL
             END as classe,
             CASE WHEN p.id IS NOT NULL
                  THEN json_build_object('id', p.id, 'nom', p.nom, 'prenom', p.prenom)
                  ELSE NULL
             END as professeur
      FROM sessions_cours s
      LEFT JOIN classes c ON c.id = s.classe_id
      LEFT JOIN professeurs p ON p.id = s.professeur_id
      WHERE s.professeur_id = $1 AND s.statut != 'annule'
    `;
    const params: unknown[] = [targetProfesseurId];
    let paramIndex = 2;

    if (dateDebut) {
      sql += ` AND s.date >= $${paramIndex++}`;
      params.push(dateDebut);
    }
    if (dateFin) {
      sql += ` AND s.date <= $${paramIndex++}`;
      params.push(dateFin);
    }

    sql += ' ORDER BY s.date DESC, s.heure_arrivee DESC';

    const sessions = await query<SessionCours>(sql, params);

    return {
      success: true,
      data: sessions,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des sessions',
    };
  }
}

/**
 * Récupérer toutes les sessions (Admin uniquement)
 */
export async function getToutesSessions(
  dateDebut?: string,
  dateFin?: string
): Promise<ActionResult<SessionCours[]>> {
  try {
    let sql = `
      SELECT s.*,
             CASE WHEN c.id IS NOT NULL
                  THEN json_build_object('id', c.id, 'nom', c.nom, 'niveau', c.niveau)
                  ELSE NULL
             END as classe,
             CASE WHEN p.id IS NOT NULL
                  THEN json_build_object('id', p.id, 'nom', p.nom, 'prenom', p.prenom)
                  ELSE NULL
             END as professeur
      FROM sessions_cours s
      LEFT JOIN classes c ON c.id = s.classe_id
      LEFT JOIN professeurs p ON p.id = s.professeur_id
      WHERE s.statut != 'annule' AND s.organisation_id = $1
    `;
    const params: unknown[] = [await requireOrganisationId()];
    let paramIndex = 2;

    if (dateDebut) {
      sql += ` AND s.date >= $${paramIndex++}`;
      params.push(dateDebut);
    }
    if (dateFin) {
      sql += ` AND s.date <= $${paramIndex++}`;
      params.push(dateFin);
    }

    sql += ' ORDER BY s.date DESC, s.heure_arrivee DESC';

    const sessions = await query<SessionCours>(sql, params);

    return {
      success: true,
      data: sessions,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des sessions',
    };
  }
}

/**
 * Récupérer les statistiques d'un professeur
 */
export async function getStatsProfesseur(
  professeurId?: string,
  dateDebut?: string,
  dateFin?: string
): Promise<ActionResult<StatsSessionsProfesseur>> {
  try {
    const account = await getCurrentAccount();

    const targetProfesseurId = professeurId || account?.professeur_id;

    if (!targetProfesseurId) {
      return { success: false, error: 'Professeur non trouvé' };
    }

    const data = await query<StatsSessionsProfesseur>(
      'SELECT * FROM get_stats_sessions_professeur($1, $2, $3)',
      [targetProfesseurId, dateDebut || null, dateFin || null]
    );

    if (!data || data.length === 0) {
      return {
        success: true,
        data: {
          total_sessions: 0,
          sessions_terminees: 0,
          total_retard_minutes: 0,
          total_depart_anticipe_minutes: 0,
          moyenne_retard_minutes: 0,
          moyenne_depart_anticipe_minutes: 0,
          taux_ponctualite_arrivee: 0,
          taux_ponctualite_depart: 0,
          duree_moyenne_effective: 0,
          duree_moyenne_prevue: 0,
          taux_respect_duree: 0,
        },
      };
    }

    return {
      success: true,
      data: data[0],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des statistiques',
    };
  }
}

/**
 * Modifier une session (Admin uniquement ou professeur pour session du jour)
 */
export async function modifierSession(
  sessionId: string,
  data: {
    heure_arrivee?: string;
    heure_depart?: string;
    notes?: string;
    statut?: 'en_cours' | 'termine' | 'annule';
  }
): Promise<ActionResult<SessionCours>> {
  try {
    const updates: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (data.heure_arrivee !== undefined) {
      updates.push(`heure_arrivee = $${paramIndex++}`);
      values.push(data.heure_arrivee);
    }
    if (data.heure_depart !== undefined) {
      updates.push(`heure_depart = $${paramIndex++}`);
      values.push(data.heure_depart);
    }
    if (data.notes !== undefined) {
      updates.push(`notes = $${paramIndex++}`);
      values.push(data.notes);
    }
    if (data.statut !== undefined) {
      updates.push(`statut = $${paramIndex++}`);
      values.push(data.statut);
    }

    if (updates.length === 0) {
      return { success: false, error: 'Aucune modification fournie' };
    }

    values.push(sessionId);
    const session = await queryOne<SessionCours>(
      `UPDATE sessions_cours SET ${updates.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
      values
    );

    if (!session) {
      return { success: false, error: 'Session non trouvée' };
    }

    revalidatePath('/prof');
    revalidatePath('/admin');

    return {
      success: true,
      data: session,
      message: 'Session modifiée avec succès',
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la modification de la session',
    };
  }
}

/**
 * Fermer automatiquement les sessions qui ont dépassé l'heure de fin prévue
 * (Appelée périodiquement ou au chargement du dashboard)
 */
export async function fermerSessionsAutomatiquement(): Promise<ActionResult<number>> {
  try {
    const account = await getCurrentAccount();

    if (!account || !account.professeur_id) {
      return { success: false, error: 'Professeur non trouvé' };
    }

    const today = new Date().toISOString().split('T')[0];
    const now = new Date();
    const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

    // Récupérer toutes les sessions en cours du professeur aujourd'hui
    const sessionsEnCours = await query<{
      id: string;
      notes: string | null;
      heure_prevue_fin: string;
    }>(
      `SELECT id, notes, heure_prevue_fin FROM sessions_cours
       WHERE professeur_id = $1 AND date = $2 AND statut = 'en_cours'`,
      [account.professeur_id, today]
    );

    if (!sessionsEnCours || sessionsEnCours.length === 0) {
      return { success: true, data: 0, message: 'Aucune session à fermer' };
    }

    let sessionsFermees = 0;

    // Pour chaque session en cours, vérifier si le délai de grâce est dépassé
    for (const sess of sessionsEnCours) {
      const heureFin = sess.heure_prevue_fin;

      // Le professeur a 5 minutes après la fin prévue pour clôturer lui-même
      if (enMinutes(currentTime) >= enMinutes(heureFin) + FERMETURE_AUTO_MIN) {
        // Fermer la session automatiquement à l'heure de fin prévue
        const newNotes = sess.notes
          ? `${sess.notes}\n\n⚠️ Session fermée automatiquement à l'heure de fin prévue.`
          : '⚠️ Session fermée automatiquement à l\'heure de fin prévue.';

        await execute(
          `UPDATE sessions_cours SET heure_depart = $1, statut = 'termine', notes = $2 WHERE id = $3`,
          [heureFin, newNotes, sess.id]
        );

        sessionsFermees++;
      }
    }

    revalidatePath('/prof');

    return {
      success: true,
      data: sessionsFermees,
      message: sessionsFermees > 0
        ? `${sessionsFermees} session(s) fermée(s) automatiquement`
        : 'Aucune session à fermer',
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la fermeture automatique',
    };
  }
}

/**
 * Récupérer les cours du jour pour le professeur avec leurs sessions
 */
export async function getCoursAujourdhui(): Promise<ActionResult<CoursDuJour[]>> {
  try {
    const account = await getCurrentAccount();

    if (!account || !account.professeur_id) {
      return { success: false, error: 'Professeur non trouvé' };
    }

    const today = new Date();
    const jourAujourdhui = nomJour(today);
    const todayStr = today.toISOString().split('T')[0];

    // Les classes du professeur passent par la table d'affectations, comme partout ailleurs
    const classes = await query<{
      id: string;
      nom: string;
      horaire_debut: string | null;
      horaire_fin: string | null;
      horaires_par_jour: unknown;
    }>(
      `SELECT c.id, c.nom, c.horaire_debut, c.horaire_fin, c.horaires_par_jour
       FROM affectations_profs_classes apc
       JOIN classes c ON c.id = apc.classe_id
       WHERE apc.professeur_id = $1 AND apc.actif = true
         AND c.actif = true AND c.jours_semaine @> ARRAY[$2]::text[]`,
      [account.professeur_id, jourAujourdhui]
    );

    if (!classes || classes.length === 0) {
      return { success: true, data: [] };
    }

    // Pour chaque classe, récupérer la session du jour (en cours ou terminée)
    const coursAvecSessions = await Promise.all(
      classes.map(async (classe) => {
        const sessionData = await queryOne<SessionCours>(
          `SELECT * FROM sessions_cours
           WHERE professeur_id = $1 AND classe_id = $2 AND date = $3 AND statut != 'annule'`,
          [account.professeur_id, classe.id, todayStr]
        );

        const sessionEnCours = sessionData?.statut === 'en_cours' ? sessionData : null;
        const sessionTerminee = sessionData?.statut === 'termine' ? sessionData : null;
        const horaires = horaireDuJour(classe, jourAujourdhui);

        return {
          classe: {
            id: classe.id,
            nom: classe.nom,
            horaire_debut: horaires.debut,
            horaire_fin: horaires.fin,
          },
          sessionEnCours,
          sessionTerminee,
        };
      })
    );

    return {
      success: true,
      data: coursAvecSessions,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des cours',
    };
  }
}

/**
 * Enregistrer l'heure d'arrivée du professeur (simplifié)
 * Alias pour demarrerSession avec paramètres explicites
 */
export async function enregistrerHeureArrivee(params: {
  classeId: string;
  heureArrivee: string;
  horairePrevuDebut: string;
  horairePrevuFin: string;
}): Promise<ActionResult<SessionCours>> {
  return demarrerSession(params.classeId, params.heureArrivee);
}
