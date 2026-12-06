'use server';

import { revalidatePath } from 'next/cache';
import { query, queryOne, execute } from '@/lib/db';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import { auth } from '@/lib/auth/auth';
import { hashPassword, generateSecurePassword } from '@/lib/utils/password';
import { sendCredentialsEmail } from '@/lib/email/credentials';
import { deleteFileByUrl } from '@/lib/storage/local';
import type { Tables } from '@/types/database.types';
import { logger } from '@/lib/utils/logger';
import { getAdminSubscriptionsForOrganisation, getProfSubscriptionsForClasse } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
import type { HistoriqueJustification } from '@/lib/actions/justifications';
import { dateLocale } from '@/lib/utils/dates';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

type Eleve = Tables<'eleves'>;
type Presence = Tables<'presences'>;
type Justification = Tables<'justifications'>;

// Types étendus avec relations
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

type JustificationAvecDetails = Omit<Justification, 'historique'> & {
  historique: HistoriqueJustification;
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

    // Récupérer les IDs des enfants
    const liaisons = await query<{ eleve_id: string }>(
      'SELECT eleve_id FROM parent_eleves WHERE parent_account_id = $1 AND actif = true',
      [account.id]
    );

    if (!liaisons || liaisons.length === 0) {
      return { success: true, data: 0 };
    }

    const eleveIds = liaisons.map(l => l.eleve_id);
    const placeholders = eleveIds.map((_, i) => `$${i + 1}`).join(', ');

    // Compter absences non justifiées
    const result = await queryOne<{ count: string }>(
      `SELECT COUNT(*)::text as count FROM presences
       WHERE eleve_id IN (${placeholders}) AND statut = 'absent' AND justifie = false`,
      eleveIds
    );

    return { success: true, data: parseInt(result?.count || '0') };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des absences',
    };
  }
}

/**
 * Récupère le détail des absences non justifiées des enfants du parent
 */
export async function getAbsencesNonJustifieesDetails(): Promise<ActionResult<{
  id: string;
  eleve_id: string;
  date: string;
  eleve: { prenom: string; nom: string } | null;
  classe: { nom: string } | null;
}[]>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'parent') {
      return { success: false, error: 'Accès réservé aux parents' };
    }

    const liaisons = await query<{ eleve_id: string }>(
      'SELECT eleve_id FROM parent_eleves WHERE parent_account_id = $1 AND actif = true',
      [account.id]
    );

    if (!liaisons || liaisons.length === 0) {
      return { success: true, data: [] };
    }

    const eleveIds = liaisons.map(l => l.eleve_id);
    const placeholders = eleveIds.map((_, i) => `$${i + 1}`).join(', ');

    const absences = await query<{
      id: string;
      eleve_id: string;
      date: string;
      eleve: { prenom: string; nom: string } | null;
      classe: { nom: string } | null;
    }>(
      `SELECT p.id, p.eleve_id, p.date::text as date,
        json_build_object('prenom', e.prenom, 'nom', e.nom) as eleve,
        CASE WHEN c.id IS NOT NULL THEN json_build_object('nom', c.nom) ELSE NULL END as classe
       FROM presences p
       LEFT JOIN eleves e ON e.id = p.eleve_id
       LEFT JOIN classes c ON c.id = p.classe_id
       WHERE p.eleve_id IN (${placeholders}) AND p.statut = 'absent' AND p.justifie = false
       ORDER BY p.date DESC`,
      eleveIds
    );

    return { success: true, data: absences || [] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des absences',
    };
  }
}

/**
 * Récupère les enfants du parent ayant au moins une absence justifiable
 */
export async function getEnfantsAvecAbsences(): Promise<ActionResult<{ id: string; prenom: string; nom: string }[]>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'parent') {
      return { success: false, error: 'Accès réservé aux parents' };
    }

    const enfants = await query<{ id: string; prenom: string; nom: string }>(
      `SELECT e.id, e.prenom, e.nom
       FROM parent_eleves pe
       JOIN eleves e ON e.id = pe.eleve_id
       WHERE pe.parent_account_id = $1 AND pe.actif = true AND e.actif = true
         AND EXISTS (
           SELECT 1 FROM presences p
           WHERE p.eleve_id = e.id AND p.statut = 'absent' AND p.justifie = false
             AND NOT EXISTS (SELECT 1 FROM justifications j WHERE j.presence_id = p.id)
         )
       ORDER BY e.prenom ASC`,
      [account.id]
    );

    return { success: true, data: enfants };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des enfants',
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

    // Récupérer les enfants avec leurs classes
    const enfants = await query<{
      id: string;
      prenom: string;
      nom: string;
      date_naissance: string | null;
      formule_inscription: string | null;
      classe_id: string | null;
      actif: boolean;
      classe_nom: string | null;
      classe_niveau: string | null;
    }>(
      `SELECT e.id, e.prenom, e.nom, e.date_naissance, e.formule_inscription, e.classe_id, e.actif,
              c.nom as classe_nom, c.niveau as classe_niveau
       FROM parent_eleves pe
       JOIN eleves e ON e.id = pe.eleve_id
       LEFT JOIN classes c ON c.id = e.classe_id
       WHERE pe.parent_account_id = $1 AND pe.actif = true AND e.actif = true
       ORDER BY e.prenom ASC`,
      [account.id]
    );

    const enfantsFormates = enfants.map(e => ({
      ...e,
      classe: e.classe_nom ? { nom: e.classe_nom, niveau: e.classe_niveau } : null,
    })) as unknown as EleveAvecClasse[];

    return { success: true, data: enfantsFormates };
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

    // Dates du mois en cours
    const now = new Date();
    const debutMois = dateLocale(new Date(now.getFullYear(), now.getMonth(), 1));
    const finMois = dateLocale(new Date(now.getFullYear(), now.getMonth() + 1, 0));

    // Récupérer les enfants
    const enfants = await query<{
      id: string;
      prenom: string;
      nom: string;
      date_naissance: string | null;
      formule_inscription: string | null;
      classe_id: string | null;
      actif: boolean;
      classe_nom: string | null;
      classe_niveau: string | null;
    }>(
      `SELECT e.id, e.prenom, e.nom, e.date_naissance, e.formule_inscription, e.classe_id, e.actif,
              c.nom as classe_nom, c.niveau as classe_niveau
       FROM parent_eleves pe
       JOIN eleves e ON e.id = pe.eleve_id
       LEFT JOIN classes c ON c.id = e.classe_id
       WHERE pe.parent_account_id = $1 AND pe.actif = true AND e.actif = true
       ORDER BY e.prenom ASC`,
      [account.id]
    );

    // Pour chaque enfant, récupérer les stats du mois
    const enfantsAvecStats = await Promise.all(
      enfants.map(async (e) => {
        const presences = await query<{ statut: string }>(
          `SELECT statut FROM presences WHERE eleve_id = $1 AND date >= $2 AND date <= $3`,
          [e.id, debutMois, finMois]
        );

        const presents = presences.filter(p => p.statut === 'present').length;
        const retards = presences.filter(p => p.statut === 'retard').length;
        const absents = presences.filter(p => p.statut === 'absent').length;
        const total_cours = presents + retards + absents;
        const taux_presence = total_cours > 0 ? Math.round(((presents + retards) / total_cours) * 100) : 100;

        return {
          id: e.id,
          prenom: e.prenom,
          nom: e.nom,
          date_naissance: e.date_naissance,
          formule_inscription: e.formule_inscription,
          classe_id: e.classe_id,
          actif: e.actif,
          classe: e.classe_nom ? { nom: e.classe_nom, niveau: e.classe_niveau } : null,
          stats_mois: { total_cours, presents, absents, retards, taux_presence },
        };
      })
    );

    return { success: true, data: enfantsAvecStats as EnfantAvecStatsMensuelles[] };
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

    // Vérifier que le parent a accès à cet enfant
    const liaison = await queryOne<{ id: string }>(
      'SELECT id FROM parent_eleves WHERE parent_account_id = $1 AND eleve_id = $2 AND actif = true',
      [account.id, enfantId]
    );

    if (!liaison) {
      return { success: false, error: 'Enfant non trouvé ou accès refusé' };
    }

    // Récupérer l'enfant avec classe
    const enfant = await queryOne<{
      id: string;
      prenom: string;
      nom: string;
      date_naissance: string | null;
      formule_inscription: string | null;
      classe_id: string | null;
      actif: boolean;
      photo_url: string | null;
      assurance_url: string | null;
      classe_nom: string | null;
      classe_niveau: string | null;
    }>(
      `SELECT e.*, c.nom as classe_nom, c.niveau as classe_niveau
       FROM eleves e
       LEFT JOIN classes c ON c.id = e.classe_id
       WHERE e.id = $1`,
      [enfantId]
    );

    if (!enfant) {
      return { success: false, error: 'Enfant non trouvé' };
    }

    // Récupérer les statistiques de présence
    const presences = await query<{ statut: string; justifie: boolean }>(
      'SELECT statut, justifie FROM presences WHERE eleve_id = $1',
      [enfantId]
    );

    const presents_uniquement = presences.filter(p => p.statut === 'present').length;
    const total_absences = presences.filter(p => p.statut === 'absent').length;
    const total_retards = presences.filter(p => p.statut === 'retard').length;
    const absences_non_justifiees = presences.filter(p => p.statut === 'absent' && !p.justifie).length;
    const total_presences = presents_uniquement + total_retards;
    const total_cours = presents_uniquement + total_retards + total_absences;
    const taux_presence = total_cours > 0 ? Math.round((total_presences / total_cours) * 100) : 0;

    return {
      success: true,
      data: {
        ...enfant,
        classe: enfant.classe_nom ? { nom: enfant.classe_nom, niveau: enfant.classe_niveau } : null,
        total_presences,
        total_absences,
        total_retards,
        absences_non_justifiees,
        taux_presence,
      } as unknown as EnfantAvecStats,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de la récupération de l'enfant",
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

    // Dates du mois
    const now = new Date();
    const moisCible = mois ?? now.getMonth();
    const anneeCible = annee ?? now.getFullYear();
    const debutMois = dateLocale(new Date(anneeCible, moisCible, 1));
    const finMois = dateLocale(new Date(anneeCible, moisCible + 1, 0));

    // Récupérer les IDs des enfants
    const liaisons = await query<{ eleve_id: string }>(
      'SELECT eleve_id FROM parent_eleves WHERE parent_account_id = $1 AND actif = true',
      [account.id]
    );

    if (!liaisons || liaisons.length === 0) {
      return { success: true, data: [] };
    }

    const eleveIds = liaisons.map(l => l.eleve_id);
    const placeholders = eleveIds.map((_, i) => `$${i + 1}`).join(', ');

    // Récupérer les présences du mois
    const presences = await query<{
      date: string;
      statut: string;
      justifie: boolean;
      eleve_id: string;
      eleve_prenom: string;
      eleve_nom: string;
    }>(
      `SELECT p.date, p.statut, p.justifie, p.eleve_id, e.prenom as eleve_prenom, e.nom as eleve_nom
       FROM presences p
       JOIN eleves e ON e.id = p.eleve_id
       WHERE p.eleve_id IN (${placeholders}) AND p.date >= $${eleveIds.length + 1} AND p.date <= $${eleveIds.length + 2}
       ORDER BY p.date ASC`,
      [...eleveIds, debutMois, finMois]
    );

    return { success: true, data: presences };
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
  options?: { startDate?: string; endDate?: string; limit?: number }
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

    // Vérifier accès
    const liaison = await queryOne<{ id: string }>(
      'SELECT id FROM parent_eleves WHERE parent_account_id = $1 AND eleve_id = $2 AND actif = true',
      [account.id, enfantId]
    );

    if (!liaison) {
      return { success: false, error: 'Accès refusé' };
    }

    let sql = `
      SELECT p.*, c.nom as classe_nom
      FROM presences p
      LEFT JOIN classes c ON c.id = p.classe_id
      WHERE p.eleve_id = $1
    `;
    const params: unknown[] = [enfantId];

    if (options?.startDate) {
      params.push(options.startDate);
      sql += ` AND p.date >= $${params.length}`;
    }
    if (options?.endDate) {
      params.push(options.endDate);
      sql += ` AND p.date <= $${params.length}`;
    }

    sql += ' ORDER BY p.date DESC';

    if (options?.limit) {
      params.push(options.limit);
      sql += ` LIMIT $${params.length}`;
    }

    const presences = await query<Presence & { classe_nom: string | null }>(sql, params);

    const presencesFormatees = presences.map(p => ({
      ...p,
      classe: p.classe_nom ? { nom: p.classe_nom } : null,
    })) as PresenceAvecDetails[];

    return { success: true, data: presencesFormatees };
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

    // Vérifier accès
    const liaison = await queryOne<{ id: string }>(
      'SELECT id FROM parent_eleves WHERE parent_account_id = $1 AND eleve_id = $2 AND actif = true',
      [account.id, enfantId]
    );

    if (!liaison) {
      return { success: false, error: 'Accès refusé' };
    }

    // Récupérer les absences non justifiées qui n'ont pas de demande de justification
    const absences = await query<Presence & { classe_nom: string | null }>(
      `SELECT p.*, c.nom as classe_nom
       FROM presences p
       LEFT JOIN classes c ON c.id = p.classe_id
       WHERE p.eleve_id = $1 AND p.statut = 'absent' AND p.justifie = false
         AND NOT EXISTS (SELECT 1 FROM justifications j WHERE j.presence_id = p.id)
       ORDER BY p.date DESC`,
      [enfantId]
    );

    const absencesFormatees = absences.map(a => ({
      ...a,
      classe: a.classe_nom ? { nom: a.classe_nom } : null,
    })) as PresenceAvecDetails[];

    return { success: true, data: absencesFormatees };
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
  presenceIds: string[];
  eleveId: string;
  motif: string;
  piecesJointes?: string[];
}): Promise<ActionResult<{ crees: number; erreurs: string[] }>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'parent') {
      return { success: false, error: 'Accès réservé aux parents' };
    }

    if (data.presenceIds.length === 0) {
      return { success: false, error: 'Aucune absence sélectionnée' };
    }

    // Vérifier que le parent a accès à cet enfant
    const liaison = await queryOne<{ id: string }>(
      'SELECT id FROM parent_eleves WHERE parent_account_id = $1 AND eleve_id = $2 AND actif = true',
      [account.id, data.eleveId]
    );

    if (!liaison) {
      return { success: false, error: 'Accès refusé' };
    }

    const piecesJointes = data.piecesJointes ? JSON.stringify(data.piecesJointes) : null;
    const erreurs: string[] = [];
    let crees = 0;

    for (const presenceId of data.presenceIds) {
      // Vérifier que la présence existe et est une absence
      const presence = await queryOne<{ statut: string; justifie: boolean; date: string }>(
        'SELECT statut, justifie, date FROM presences WHERE id = $1 AND eleve_id = $2',
        [presenceId, data.eleveId]
      );

      if (!presence) {
        erreurs.push('Présence non trouvée');
        continue;
      }

      const dateLabel = new Date(presence.date).toLocaleDateString('fr-FR');

      if (presence.statut !== 'absent') {
        erreurs.push(`${dateLabel} : seules les absences peuvent être justifiées`);
        continue;
      }

      if (presence.justifie) {
        erreurs.push(`${dateLabel} : absence déjà justifiée`);
        continue;
      }

      // Vérifier qu'il n'existe pas déjà une justification
      const existingJustif = await queryOne<{ id: string; statut: string }>(
        'SELECT id, statut FROM justifications WHERE presence_id = $1',
        [presenceId]
      );

      if (existingJustif) {
        if (existingJustif.statut === 'en_attente') {
          erreurs.push(`${dateLabel} : une demande de justification est déjà en attente`);
        } else if (existingJustif.statut === 'valide') {
          erreurs.push(`${dateLabel} : absence déjà justifiée et validée`);
        } else {
          erreurs.push(`${dateLabel} : justification refusée, utilisez « Rejustifier » depuis vos justifications`);
        }
        continue;
      }

      // Créer la justification
      const justification = await queryOne<Justification>(
        `INSERT INTO justifications (presence_id, eleve_id, parent_account_id, motif, pieces_jointes, statut)
         VALUES ($1, $2, $3, $4, $5, 'en_attente')
         RETURNING *`,
        [presenceId, data.eleveId, account.id, data.motif, piecesJointes]
      );

      if (!justification) {
        erreurs.push(`${dateLabel} : échec de la création de la justification`);
        continue;
      }

      crees++;
    }

    if (crees === 0) {
      return { success: false, error: erreurs[0] || 'Échec de la création de la justification' };
    }

    revalidatePath('/parent/justifications');
    revalidatePath(`/parent/enfants/${data.eleveId}`);

    return { success: true, data: { crees, erreurs } };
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

    const justifications = await query<{
      id: string;
      motif: string;
      statut: string;
      date_demande: string;
      date_traitement: string | null;
      raison_refus: string | null;
      note_valideur: string | null;
      pieces_jointes: string | null;
      historique: unknown;
      cloturee: boolean;
      presence_date: string;
      presence_statut: string;
      classe_nom: string | null;
      eleve_prenom: string;
      eleve_nom: string;
    }>(
      `SELECT j.id, j.motif, j.statut, j.date_demande, j.date_traitement, j.raison_refus, j.note_valideur, j.pieces_jointes,
              j.historique, j.cloturee,
              p.date as presence_date, p.statut as presence_statut, c.nom as classe_nom,
              e.prenom as eleve_prenom, e.nom as eleve_nom
       FROM justifications j
       JOIN presences p ON p.id = j.presence_id
       LEFT JOIN classes c ON c.id = p.classe_id
       JOIN eleves e ON e.id = j.eleve_id
       JOIN parent_eleves pe ON pe.eleve_id = j.eleve_id AND pe.parent_account_id = $1 AND pe.actif = true
       WHERE j.parent_account_id = $1
       ORDER BY j.date_demande DESC`,
      [account.id]
    );

    const justificationsFormatees = justifications.map(j => ({
      ...j,
      presence: { date: j.presence_date, statut: j.presence_statut, classe: j.classe_nom ? { nom: j.classe_nom } : null },
      eleve: { prenom: j.eleve_prenom, nom: j.eleve_nom },
    })) as unknown as JustificationAvecDetails[];

    return { success: true, data: justificationsFormatees };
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

    // Vérifier accès
    const liaison = await queryOne<{ id: string }>(
      'SELECT id FROM parent_eleves WHERE parent_account_id = $1 AND eleve_id = $2 AND actif = true',
      [account.id, enfantId]
    );

    if (!liaison) {
      return { success: false, error: 'Accès refusé' };
    }

    const justifications = await query<{
      id: string;
      motif: string;
      statut: string;
      date_demande: string;
      date_traitement: string | null;
      raison_refus: string | null;
      note_valideur: string | null;
      pieces_jointes: string | null;
      presence_date: string;
      presence_statut: string;
      classe_nom: string | null;
      eleve_prenom: string;
      eleve_nom: string;
    }>(
      `SELECT j.id, j.motif, j.statut, j.date_demande, j.date_traitement, j.raison_refus, j.note_valideur, j.pieces_jointes,
              p.date as presence_date, p.statut as presence_statut, c.nom as classe_nom,
              e.prenom as eleve_prenom, e.nom as eleve_nom
       FROM justifications j
       JOIN presences p ON p.id = j.presence_id
       LEFT JOIN classes c ON c.id = p.classe_id
       JOIN eleves e ON e.id = j.eleve_id
       WHERE j.eleve_id = $1 AND j.parent_account_id = $2
       ORDER BY j.date_demande DESC`,
      [enfantId, account.id]
    );

    const justificationsFormatees = justifications.map(j => ({
      ...j,
      presence: { date: j.presence_date, statut: j.presence_statut, classe: j.classe_nom ? { nom: j.classe_nom } : null },
      eleve: { prenom: j.eleve_prenom, nom: j.eleve_nom },
    })) as unknown as JustificationAvecDetails[];

    return { success: true, data: justificationsFormatees };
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
  data: { motif?: string; piecesJointes?: string[] }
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

    // Vérifier la justification
    const justification = await queryOne<{ statut: string; parent_account_id: string; eleve_id: string }>(
      'SELECT statut, parent_account_id, eleve_id FROM justifications WHERE id = $1',
      [justificationId]
    );

    if (!justification) {
      return { success: false, error: 'Justification non trouvée' };
    }

    if (justification.parent_account_id !== account.id) {
      return { success: false, error: 'Accès refusé' };
    }

    // Un compte multi-roles depose ses justifications de prof sous le meme
    // account.id : verifier que l'eleve est bien un enfant du parent.
    const liaison = await queryOne<{ id: string }>(
      'SELECT id FROM parent_eleves WHERE parent_account_id = $1 AND eleve_id = $2 AND actif = true',
      [account.id, justification.eleve_id]
    );

    if (!liaison) {
      return { success: false, error: 'Accès refusé' };
    }

    if (justification.statut !== 'en_attente') {
      return { success: false, error: 'Seules les justifications en attente peuvent être modifiées' };
    }

    // Construire la mise à jour
    const setClauses: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (data.motif !== undefined) {
      setClauses.push(`motif = $${paramIndex}`);
      params.push(data.motif);
      paramIndex++;
    }
    if (data.piecesJointes !== undefined) {
      setClauses.push(`pieces_jointes = $${paramIndex}`);
      params.push(JSON.stringify(data.piecesJointes));
      paramIndex++;
    }

    if (setClauses.length === 0) {
      return { success: false, error: 'Aucune donnée à mettre à jour' };
    }

    params.push(justificationId);
    const updated = await queryOne<Justification>(
      `UPDATE justifications SET ${setClauses.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
      params
    );

    revalidatePath('/parent/justifications');
    revalidatePath(`/parent/enfants/${justification.eleve_id}`);

    return { success: true, data: updated! };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la modification',
    };
  }
}

/**
 * Rejustifier une justification refusée : le tour précédent passe dans l'historique
 * et la demande repart en attente avec le nouveau motif.
 */
export async function rejustifierJustification(
  justificationId: string,
  motif: string
): Promise<ActionResult<Justification>> {
  try {
    if (!motif.trim()) {
      return { success: false, error: 'Le motif est obligatoire' };
    }

    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'parent') {
      return { success: false, error: 'Accès réservé aux parents' };
    }

    const justification = await queryOne<{
      statut: string;
      cloturee: boolean;
      parent_account_id: string;
      eleve_id: string;
      presence_id: string;
      organisation_id: string | null;
    }>(
      'SELECT statut, cloturee, parent_account_id, eleve_id, presence_id, organisation_id FROM justifications WHERE id = $1',
      [justificationId]
    );

    if (!justification || justification.parent_account_id !== account.id) {
      return { success: false, error: 'Justification non trouvée' };
    }

    const liaison = await queryOne<{ id: string }>(
      'SELECT id FROM parent_eleves WHERE parent_account_id = $1 AND eleve_id = $2 AND actif = true',
      [account.id, justification.eleve_id]
    );

    if (!liaison) {
      return { success: false, error: 'Accès refusé' };
    }

    if (justification.cloturee) {
      return { success: false, error: 'Cette justification a été clôturée, elle ne peut plus être complétée' };
    }

    if (justification.statut !== 'refuse') {
      return { success: false, error: 'Seules les justifications refusées peuvent être rejustifiées' };
    }

    const updated = await queryOne<Justification>(
      `UPDATE justifications
       SET historique = historique || jsonb_build_array(jsonb_build_object(
             'motif', motif,
             'date_demande', date_demande,
             'raison_refus', raison_refus,
             'date_refus', date_traitement,
             'valideur_id', valideur_id
           )),
           motif = $1, statut = 'en_attente', date_demande = NOW(),
           raison_refus = NULL, date_traitement = NULL, valideur_id = NULL, note_valideur = NULL
       WHERE id = $2 AND statut = 'refuse' AND cloturee = false
       RETURNING *`,
      [motif.trim(), justificationId]
    );

    if (!updated) {
      return { success: false, error: 'La justification a changé entre-temps, rechargez la page' };
    }

    // Notifier le valideur : le prof de la classe en filière Coran, sinon les admins
    if (justification.organisation_id) {
      try {
        const contexte = await queryOne<{ classe_id: string | null; coran: boolean; prenom: string; nom: string }>(
          `SELECT p.classe_id, (o.nom ILIKE '%coran%' OR o.nom ILIKE '%qoran%') AS coran, e.prenom, e.nom
           FROM presences p
           JOIN organisations o ON o.id = p.organisation_id
           JOIN eleves e ON e.id = p.eleve_id
           WHERE p.id = $1`,
          [justification.presence_id]
        );

        if (contexte) {
          const versProf = contexte.coran && !!contexte.classe_id;
          const subscriptions = versProf
            ? await getProfSubscriptionsForClasse(contexte.classe_id as string)
            : await getAdminSubscriptionsForOrganisation(justification.organisation_id);

          if (subscriptions.length > 0) {
            const texte = motif.trim();
            await sendPushToSubscriptions(subscriptions, {
              title: 'Justification complétée par le parent',
              body: `${contexte.prenom} ${contexte.nom} - ${texte.substring(0, 50)}${texte.length > 50 ? '...' : ''}`,
              icon: '/icon-192x192.png',
              data: {
                type: 'absence',
                eleveId: justification.eleve_id,
                url: versProf ? '/prof/justifications' : '/admin/justifications',
              },
            }).catch((error) => {
              logger.error('❌ [rejustifierJustification] Erreur envoi notification:', error);
            });
          }
        }
      } catch (notifError) {
        logger.error('❌ [rejustifierJustification] Erreur notification:', notifError);
      }
    }

    revalidatePath('/parent/justifications');
    revalidatePath(`/parent/enfants/${justification.eleve_id}`);
    revalidatePath('/prof/justifications');
    revalidatePath('/admin/justifications');

    return { success: true, data: updated };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la rejustification',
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

    // Vérifier la justification
    const justification = await queryOne<{ statut: string; parent_account_id: string; eleve_id: string }>(
      'SELECT statut, parent_account_id, eleve_id FROM justifications WHERE id = $1',
      [justificationId]
    );

    if (!justification) {
      return { success: false, error: 'Justification non trouvée' };
    }

    if (justification.parent_account_id !== account.id) {
      return { success: false, error: 'Accès refusé' };
    }

    // Un compte multi-roles depose ses justifications de prof sous le meme
    // account.id : verifier que l'eleve est bien un enfant du parent.
    const liaison = await queryOne<{ id: string }>(
      'SELECT id FROM parent_eleves WHERE parent_account_id = $1 AND eleve_id = $2 AND actif = true',
      [account.id, justification.eleve_id]
    );

    if (!liaison) {
      return { success: false, error: 'Accès refusé' };
    }

    if (justification.statut !== 'en_attente') {
      return { success: false, error: 'Seules les justifications en attente peuvent être supprimées' };
    }

    await execute('DELETE FROM justifications WHERE id = $1', [justificationId]);

    revalidatePath('/parent/justifications');
    revalidatePath(`/parent/enfants/${justification.eleve_id}`);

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
 */
export async function addSecondaryParentAccount(data: {
  nom?: string;
  prenom?: string;
  email: string;
  password?: string;
  eleveIds: string[];
}): Promise<ActionResult<{ message: string; emailEnvoye: boolean; compteExistant: boolean }>> {
  try {
    logger.log('[addSecondaryParentAccount] DÉBUT');

    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: 'Non authentifié' };
    }

    const normalizedEmail = data.email.toLowerCase().trim();
    const nomSaisi = data.nom?.trim() || '';
    const prenomSaisi = data.prenom?.trim() || '';
    const motDePasseSaisi = data.password?.trim() || '';

    if (!normalizedEmail.includes('@')) {
      return { success: false, error: 'Adresse email invalide' };
    }

    if (motDePasseSaisi && motDePasseSaisi.length < 6) {
      return { success: false, error: 'Le mot de passe doit contenir au moins 6 caractères' };
    }

    // Récupérer le compte parent actuel
    const currentParentAccount = await queryOne<{ id: string; organisation_id: string }>(
      'SELECT id, organisation_id FROM professeur_accounts WHERE user_id = $1',
      [session.user.id]
    );

    if (!currentParentAccount) {
      return { success: false, error: 'Compte parent introuvable' };
    }

    if (!data.eleveIds || data.eleveIds.length === 0) {
      return { success: false, error: 'Sélectionnez au moins un enfant' };
    }

    // Ne retenir que les enfants reellement lies au parent connecte : sans ce filtre,
    // un parent pourrait rattacher l'enfant d'une autre famille au compte de son choix
    const currentChildren = await query<{ eleve_id: string }>(
      `SELECT eleve_id FROM parent_eleves
       WHERE parent_account_id = $1 AND actif = true AND eleve_id = ANY($2::uuid[])`,
      [currentParentAccount.id, data.eleveIds]
    );

    if (currentChildren.length !== data.eleveIds.length) {
      return { success: false, error: 'Un ou plusieurs enfants sélectionnés ne sont pas liés à votre compte' };
    }

    // Vérifier si l'email existe déjà
    const existingUser = await queryOne<{ id: string }>(
      'SELECT id FROM users WHERE LOWER(email) = $1',
      [normalizedEmail]
    );

    let finalUserId: string;
    let isNewAuthAccount = false;
    // Sans mot de passe saisi, on en genere un et on l'envoie par email au nouveau parent
    const motDePasseCompte = motDePasseSaisi || generateSecurePassword();

    if (existingUser) {
      // Un compte existe deja : on le lie aux enfants sans jamais toucher a son mot de passe
      finalUserId = existingUser.id;
    } else {
      // Créer un nouveau compte
      const passwordHash = await hashPassword(motDePasseCompte);
      const newUser = await queryOne<{ id: string }>(
        'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id',
        [normalizedEmail, passwordHash]
      );

      if (!newUser) {
        return { success: false, error: 'Erreur création compte utilisateur' };
      }

      finalUserId = newUser.id;
      isNewAuthAccount = true;
    }

    // Vérifier si professeur_accounts existe déjà
    const existingAccount = await queryOne<{ id: string; roles: string[] | null }>(
      'SELECT id, roles FROM professeur_accounts WHERE user_id = $1',
      [finalUserId]
    );

    let finalAccountId: string;

    if (existingAccount) {
      finalAccountId = existingAccount.id;
      const currentRoles = existingAccount.roles || [];
      if (!currentRoles.includes('parent')) {
        const newRoles = [...currentRoles, 'parent'];
        await execute('UPDATE professeur_accounts SET roles = $1, updated_at = NOW() WHERE id = $2', [newRoles, existingAccount.id]);
      }
    } else {
      const newParentAccount = await queryOne<{ id: string }>(
        `INSERT INTO professeur_accounts (user_id, organisation_id, role, roles, active_role, actif)
         VALUES ($1, $2, 'parent', $3, 'parent', true)
         RETURNING id`,
        [finalUserId, currentParentAccount.organisation_id, ['parent']]
      );

      if (!newParentAccount) {
        if (isNewAuthAccount) {
          await execute('DELETE FROM users WHERE id = $1', [finalUserId]);
        }
        return { success: false, error: 'Erreur création compte parent' };
      }

      finalAccountId = newParentAccount.id;
    }

    // Lier le parent à tous les enfants (éviter doublons, réactiver les liens désactivés)
    const existingLinks = await query<{ eleve_id: string; actif: boolean }>(
      'SELECT eleve_id, actif FROM parent_eleves WHERE parent_account_id = $1',
      [finalAccountId]
    );

    const existingEleveIds = new Set(existingLinks.map(l => l.eleve_id));
    const liensInactifs = new Set(existingLinks.filter(l => !l.actif).map(l => l.eleve_id));

    for (const child of currentChildren) {
      if (!existingEleveIds.has(child.eleve_id)) {
        await execute(
          `INSERT INTO parent_eleves (parent_account_id, eleve_id, organisation_id, actif)
           VALUES ($1, $2, $3, true)`,
          [finalAccountId, child.eleve_id, currentParentAccount.organisation_id]
        );
      } else if (liensInactifs.has(child.eleve_id)) {
        await execute(
          'UPDATE parent_eleves SET actif = true, updated_at = NOW() WHERE parent_account_id = $1 AND eleve_id = $2',
          [finalAccountId, child.eleve_id]
        );
      }
    }

    const totalLinks = currentChildren.length;

    // L'email ne doit jamais faire echouer la creation : on remonte l'info au parent
    let emailEnvoye = false;
    if (!existingUser) {
      const envoi = await sendCredentialsEmail({
        to: normalizedEmail,
        nom: nomSaisi,
        prenom: prenomSaisi,
        email: normalizedEmail,
        password: motDePasseCompte,
        role: 'parent',
        demanderProfil: true,
      });

      emailEnvoye = envoi.success;
      if (!envoi.success) {
        logger.error('[addSecondaryParentAccount] Envoi email échoué:', envoi.error);
      }
    }

    revalidatePath('/parent/parametres');

    let message: string;
    if (existingUser) {
      message = `Compte existant lié avec succès (${totalLinks} enfant(s)). Son mot de passe et ses informations sont conservés.`;
    } else if (emailEnvoye) {
      message = `Compte secondaire créé et identifiants envoyés à ${normalizedEmail}. ${totalLinks} enfant(s) lié(s).`;
    } else {
      message = `Compte secondaire créé (${totalLinks} enfant(s) lié(s)) mais l'email n'a pas pu être envoyé. Mot de passe à transmettre : ${motDePasseCompte}`;
    }

    return {
      success: true,
      data: {
        message,
        emailEnvoye,
        compteExistant: Boolean(existingUser),
      },
    };
  } catch (error) {
    logger.error('[addSecondaryParentAccount] ERREUR:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Erreur inconnue' };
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

    // Récupérer les enfants avec leurs classes
    const enfants = await query<{
      prenom: string;
      nom: string;
      actif: boolean;
      classe_nom: string | null;
      jours_semaine: string[] | null;
      horaire_debut: string | null;
      horaire_fin: string | null;
      horaires_par_jour: string | null;
    }>(
      `SELECT e.prenom, e.nom, e.actif, c.nom as classe_nom, c.jours_semaine, c.horaire_debut, c.horaire_fin, c.horaires_par_jour
       FROM parent_eleves pe
       JOIN eleves e ON e.id = pe.eleve_id
       LEFT JOIN classes c ON c.id = e.classe_id
       WHERE pe.parent_account_id = $1 AND pe.actif = true AND e.actif = true`,
      [account.id]
    );

    if (!enfants || enfants.length === 0) {
      return { success: true, data: [] };
    }

    const joursSemaine = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
    const joursAffichage = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
    const aujourd_hui = new Date();
    const jourActuel = aujourd_hui.getDay();

    const coursParJour: Map<string, ProchainCours> = new Map();

    enfants.forEach((enfant) => {
      if (!enfant.classe_nom || !enfant.jours_semaine) return;

      const joursClasse = enfant.jours_semaine.map((j: string) => j.toLowerCase());

      for (let i = 0; i < 7; i++) {
        const jourIndex = (jourActuel + i) % 7;
        const jourNom = joursSemaine[jourIndex];

        if (joursClasse.includes(jourNom)) {
          let horaire_debut = enfant.horaire_debut;
          let horaire_fin = enfant.horaire_fin;

          if (enfant.horaires_par_jour) {
            const horairesJour = typeof enfant.horaires_par_jour === 'string'
              ? JSON.parse(enfant.horaires_par_jour)
              : enfant.horaires_par_jour;

            if (horairesJour[jourNom]) {
              horaire_debut = horairesJour[jourNom].debut || horaire_debut;
              horaire_fin = horairesJour[jourNom].fin || horaire_fin;
            }
          }

          const dateJour = new Date(aujourd_hui);
          dateJour.setDate(aujourd_hui.getDate() + i);
          const dateKey = dateLocale(dateJour);
          const key = `${dateKey}-${enfant.classe_nom}`;

          if (!coursParJour.has(key)) {
            coursParJour.set(key, {
              classe_nom: enfant.classe_nom,
              jour: joursAffichage[jourIndex],
              horaire_debut,
              horaire_fin,
              enfants: [],
              estAujourdhui: i === 0,
              estDemain: i === 1,
            });
          }

          const cours = coursParJour.get(key)!;
          if (!cours.enfants.find(e => e.prenom === enfant.prenom && e.nom === enfant.nom)) {
            cours.enfants.push({ prenom: enfant.prenom, nom: enfant.nom });
          }
        }
      }
    });

    const prochainsCours = Array.from(coursParJour.values())
      .sort((a, b) => {
        if (a.estAujourdhui && !b.estAujourdhui) return -1;
        if (!a.estAujourdhui && b.estAujourdhui) return 1;
        if (a.estDemain && !b.estDemain) return -1;
        if (!a.estDemain && b.estDemain) return 1;
        return 0;
      })
      .slice(0, 5);

    return { success: true, data: prochainsCours };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des cours',
    };
  }
}

// =====================================================
// NOTIFICATIONS RÉCENTES
// =====================================================

/**
 * Récupère les notifications récentes pour le parent (48h)
 */
export async function getNotificationsRecentes(): Promise<ActionResult<{
  absences: unknown[];
  recitations: unknown[];
  deductions: unknown[];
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

    // Récupérer les IDs des enfants
    const liaisons = await query<{ eleve_id: string }>(
      'SELECT eleve_id FROM parent_eleves WHERE parent_account_id = $1 AND actif = true',
      [account.id]
    );

    if (!liaisons || liaisons.length === 0) {
      return { success: true, data: { absences: [], recitations: [], deductions: [] } };
    }

    const eleveIds = liaisons.map(l => l.eleve_id);
    const placeholders = eleveIds.map((_, i) => `$${i + 1}`).join(', ');

    // Date limite : 48 heures
    const dateLimite = new Date();
    dateLimite.setHours(dateLimite.getHours() - 48);
    const dateStr = dateLocale(dateLimite);

    // Requêtes parallèles
    const [absences, recitations, deductions] = await Promise.all([
      query<{ id: string; date: string; statut: string; justifie: boolean; eleve_prenom: string; eleve_nom: string }>(
        `SELECT p.id, p.date, p.statut, p.justifie, e.prenom as eleve_prenom, e.nom as eleve_nom
         FROM presences p
         JOIN eleves e ON e.id = p.eleve_id
         WHERE p.eleve_id IN (${placeholders}) AND p.statut = 'absent' AND p.date >= $${eleveIds.length + 1}
         ORDER BY p.date DESC`,
        [...eleveIds, dateStr]
      ),
      query<{ id: string; date_recitation: string; sourate: string | null; juzz: string | null; hizb: string | null; note: number | null; eleve_prenom: string; eleve_nom: string }>(
        `SELECT r.id, r.date_recitation, r.sourate, r.juzz, r.hizb, r.note, e.prenom as eleve_prenom, e.nom as eleve_nom
         FROM recitations_coran r
         JOIN eleves e ON e.id = r.eleve_id
         WHERE r.eleve_id IN (${placeholders}) AND r.date_recitation >= $${eleveIds.length + 1}
         ORDER BY r.date_recitation DESC`,
        [...eleveIds, dateLimite.toISOString()]
      ),
      query<{ id: string; date_deduction: string; motif: string | null; points_deduits: number | null; punition: string | null; eleve_prenom: string; eleve_nom: string }>(
        `SELECT d.id, d.date_deduction, d.motif, d.points_deduits, d.punition, e.prenom as eleve_prenom, e.nom as eleve_nom
         FROM deductions_points d
         JOIN eleves e ON e.id = d.eleve_id
         WHERE d.eleve_id IN (${placeholders}) AND d.date_deduction >= $${eleveIds.length + 1}
         ORDER BY d.date_deduction DESC`,
        [...eleveIds, dateLimite.toISOString()]
      ),
    ]);

    return {
      success: true,
      data: {
        absences: absences.map(a => ({ ...a, eleve: { prenom: a.eleve_prenom, nom: a.eleve_nom } })),
        recitations: recitations.map(r => ({ ...r, eleve: { prenom: r.eleve_prenom, nom: r.eleve_nom } })),
        deductions: deductions.map(d => ({ ...d, eleve: { prenom: d.eleve_prenom, nom: d.eleve_nom } })),
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des notifications',
    };
  }
}

// =====================================================
// MISE A JOUR DOCUMENTS ENFANT (photo / assurance)
// =====================================================

async function ensureParentOwnsEnfant(enfantId: string): Promise<ActionResult<{ accountId: string }>> {
  const account = await getCurrentAccount();
  if (!account) {
    return { success: false, error: 'Non authentifié' };
  }
  const role = await getCurrentUserRole();
  if (role !== 'parent') {
    return { success: false, error: 'Accès réservé aux parents' };
  }
  const liaison = await queryOne<{ id: string }>(
    'SELECT id FROM parent_eleves WHERE parent_account_id = $1 AND eleve_id = $2 AND actif = true',
    [account.id, enfantId]
  );
  if (!liaison) {
    return { success: false, error: 'Enfant non trouvé ou accès refusé' };
  }
  return { success: true, data: { accountId: account.id } };
}

/**
 * Supprime un fichier remplace, sauf si une autre ligne le reference encore
 * (doublon d'eleve, fiche d'inscription d'origine, justificatif).
 * A appeler APRES l'UPDATE, pour que la ligne courante ne compte plus.
 */
async function deleteFileByUrlSiOrphelin(url: string): Promise<void> {
  const encoreReference = await queryOne<{ existe: number }>(
    `SELECT 1 AS existe FROM eleves WHERE photo_url = $1 OR assurance_url = $1
     UNION ALL
     SELECT 1 FROM inscriptions WHERE photo_url = $1 OR assurance_url = $1
     UNION ALL
     SELECT 1 FROM justifications WHERE document_url = $1
     LIMIT 1`,
    [url]
  );

  if (encoreReference) {
    logger.log('[uploads] Fichier conserve, encore reference par une autre fiche:', url);
    return;
  }

  await deleteFileByUrl(url);
}

export async function updateEnfantPhoto(
  enfantId: string,
  newPhotoUrl: string
): Promise<ActionResult<void>> {
  try {
    const check = await ensureParentOwnsEnfant(enfantId);
    if (!check.success) return { success: false, error: check.error };

    if (!newPhotoUrl || typeof newPhotoUrl !== 'string') {
      return { success: false, error: 'URL de photo invalide' };
    }

    const current = await queryOne<{ photo_url: string | null }>(
      'SELECT photo_url FROM eleves WHERE id = $1',
      [enfantId]
    );

    await execute(
      'UPDATE eleves SET photo_url = $1, updated_at = NOW() WHERE id = $2',
      [newPhotoUrl, enfantId]
    );

    if (current?.photo_url && current.photo_url !== newPhotoUrl) {
      try {
        await deleteFileByUrlSiOrphelin(current.photo_url);
      } catch (err) {
        logger.error('[updateEnfantPhoto] Suppression ancienne photo échouée:', err);
      }
    }

    revalidatePath(`/parent/enfants/${enfantId}`);
    revalidatePath('/parent/dashboard');
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la mise à jour de la photo',
    };
  }
}

export async function updateEnfantAssurance(
  enfantId: string,
  newAssuranceUrl: string
): Promise<ActionResult<void>> {
  try {
    const check = await ensureParentOwnsEnfant(enfantId);
    if (!check.success) return { success: false, error: check.error };

    if (!newAssuranceUrl || typeof newAssuranceUrl !== 'string') {
      return { success: false, error: "URL d'assurance invalide" };
    }

    const current = await queryOne<{ assurance_url: string | null }>(
      'SELECT assurance_url FROM eleves WHERE id = $1',
      [enfantId]
    );

    await execute(
      'UPDATE eleves SET assurance_url = $1, updated_at = NOW() WHERE id = $2',
      [newAssuranceUrl, enfantId]
    );

    if (current?.assurance_url && current.assurance_url !== newAssuranceUrl) {
      try {
        await deleteFileByUrlSiOrphelin(current.assurance_url);
      } catch (err) {
        logger.error('[updateEnfantAssurance] Suppression ancienne assurance échouée:', err);
      }
    }

    revalidatePath(`/parent/enfants/${enfantId}`);
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de la mise à jour de l'assurance",
    };
  }
}

export type MessageEcole = {
  id: string;
  titre: string;
  corps: string;
  created_at: string;
  lu: boolean;
};

/**
 * Messages diffusés par l'école (campagnes de notifications).
 * Affichés dans le dashboard : le push peut avoir été manqué, pas le message.
 */
export async function getMessagesEcole(): Promise<ActionResult<MessageEcole[]>> {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return { success: false, error: 'Non authentifié' };
    }

    const messages = await query<MessageEcole>(
      `SELECT id, titre, corps, created_at, (clique_at IS NOT NULL) AS lu
       FROM notifications_envoyees
       WHERE user_id = $1 AND campagne_id IS NOT NULL AND masque_at IS NULL
       ORDER BY created_at DESC
       LIMIT 20`,
      [session.user.id]
    );

    return { success: true, data: messages };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des messages',
    };
  }
}

/**
 * Marque un message de l'école comme lu
 */
export async function marquerMessageEcoleLu(messageId: string): Promise<ActionResult> {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return { success: false, error: 'Non authentifié' };
    }

    await execute(
      `UPDATE notifications_envoyees SET clique_at = now()
       WHERE id = $1 AND user_id = $2 AND clique_at IS NULL`,
      [messageId, session.user.id]
    );

    revalidatePath('/parent/dashboard');
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors du marquage du message',
    };
  }
}

/**
 * Retire un message de l'école du tableau de bord du parent.
 * Masqué et non supprimé : l'admin garde l'historique de la campagne.
 */
export async function supprimerMessageEcole(messageId: string): Promise<ActionResult> {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return { success: false, error: 'Non authentifié' };
    }

    await execute(
      `UPDATE notifications_envoyees SET masque_at = now()
       WHERE id = $1 AND user_id = $2 AND campagne_id IS NOT NULL`,
      [messageId, session.user.id]
    );

    revalidatePath('/parent/dashboard');
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression du message',
    };
  }
}
