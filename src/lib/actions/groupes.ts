'use server';

import { query, queryOne, execute } from '@/lib/db';
import { getCurrentUserRole } from '@/lib/auth/actions';
import { getCurrentUserOrganisationId, requireOrganisationId } from '@/lib/helpers/organisation';
import { getClasseIdsDuProfesseur } from '@/lib/helpers/auth-professeur';
import type { Tables } from '@/types/database.types';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

type Classe = Tables<'classes'>;

export type GroupeSimple = {
  id: string;
  nom: string;
  niveau?: string | null;
};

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
  total_eleves: number;
  eleves_actifs: number;
  professeurs: {
    id: string;
    nom: string;
    prenom: string;
  }[];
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

/**
 * Récupère tous les groupes (classes) avec leurs statistiques (filtrés par organisation)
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

    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    // Construire la requête
    let sql = `
      SELECT c.id, c.nom, c.niveau, c.description, c.capacite_max,
             c.horaire_debut, c.horaire_fin, c.jours_semaine, c.actif, c.created_at,
             (SELECT COUNT(*) FROM eleves WHERE classe_id = c.id)::int as total_eleves,
             (SELECT COUNT(*) FROM eleves WHERE classe_id = c.id AND actif = true AND organisation_id = $1)::int as eleves_actifs
      FROM classes c
      WHERE c.organisation_id = $1
    `;
    const params: unknown[] = [organisationId];

    if (filters?.actif !== undefined) {
      params.push(filters.actif);
      sql += ` AND c.actif = $${params.length}`;
    }

    if (filters?.niveau) {
      params.push(filters.niveau);
      sql += ` AND c.niveau = $${params.length}`;
    }

    sql += ` ORDER BY c.nom ASC`;

    const classes = await query<{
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
      total_eleves: number;
      eleves_actifs: number;
    }>(sql, params);

    // Pour chaque classe, récupérer les professeurs affectés
    const groupesAvecDetails: GroupeAvecDetails[] = await Promise.all(
      classes.map(async (classe) => {
        const affectations = await query<{ id: string; nom: string; prenom: string }>(
          `SELECT p.id, p.nom, p.prenom
           FROM affectations_profs_classes apc
           JOIN professeurs p ON p.id = apc.professeur_id
           WHERE apc.classe_id = $1 AND apc.actif = true AND apc.date_fin IS NULL
             AND p.organisation_id = $2`,
          [classe.id, organisationId]
        );

        return {
          ...classe,
          professeurs: affectations,
        };
      })
    );

    return { success: true, data: groupesAvecDetails };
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

    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    // Récupérer la classe
    const classe = await queryOne<Classe>(
      'SELECT * FROM classes WHERE id = $1 AND organisation_id = $2',
      [groupeId, organisationId]
    );

    if (!classe) {
      return { success: false, error: 'Groupe non trouvé' };
    }

    // Récupérer les professeurs affectés
    const professeurs = await query<{ id: string; nom: string; prenom: string }>(
      `SELECT p.id, p.nom, p.prenom
       FROM affectations_profs_classes apc
       JOIN professeurs p ON p.id = apc.professeur_id
       WHERE apc.classe_id = $1 AND apc.actif = true AND apc.date_fin IS NULL`,
      [groupeId]
    );

    // Récupérer tous les élèves du groupe
    const eleves = await query<{
      id: string;
      nom: string;
      prenom: string;
      date_naissance: string | null;
      sexe: string | null;
      formule_inscription: string | null;
      actif: boolean | null;
    }>(
      `SELECT id, nom, prenom, date_naissance, sexe, formule_inscription, actif
       FROM eleves
       WHERE classe_id = $1
       ORDER BY LOWER(nom) ASC`,
      [groupeId]
    );

    const elevesActifs = eleves.filter(e => e.actif).length;

    return {
      success: true,
      data: {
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
        total_eleves: eleves.length,
        eleves_actifs: elevesActifs,
        professeurs,
        eleves,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération du groupe',
    };
  }
}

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
  professeur_ids?: string[];
}): Promise<ActionResult<Classe>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const newGroupe = await queryOne<Classe>(
      `INSERT INTO classes (nom, niveau, description, capacite_max, horaire_debut, horaire_fin, jours_semaine, horaires_par_jour, actif, organisation_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        data.nom,
        data.niveau || null,
        data.description || null,
        data.capacite_max || null,
        data.horaire_debut || null,
        data.horaire_fin || null,
        data.jours_semaine || null,
        data.horaires_par_jour ? JSON.stringify(data.horaires_par_jour) : null,
        data.actif !== undefined ? data.actif : true,
        organisationId,
      ]
    );

    if (!newGroupe) {
      return { success: false, error: 'Échec de la création du groupe' };
    }

    // Créer les affectations pour chaque professeur sélectionné
    for (const professeurId of data.professeur_ids || []) {
      await affecterProfesseurClasse(newGroupe.id, professeurId);
    }

    return { success: true, data: newGroupe };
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
    professeur_ids: string[];
  }>
): Promise<ActionResult<Classe>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    // Séparer professeur_ids des autres données
    const { professeur_ids, horaires_par_jour, ...classeData } = data;

    // Construire la requête UPDATE dynamiquement
    const setClauses: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    for (const [field, value] of Object.entries(classeData)) {
      if (value !== undefined) {
        setClauses.push(`${field} = $${paramIndex}`);
        params.push(value);
        paramIndex++;
      }
    }

    if (horaires_par_jour !== undefined) {
      setClauses.push(`horaires_par_jour = $${paramIndex}`);
      params.push(horaires_par_jour ? JSON.stringify(horaires_par_jour) : null);
      paramIndex++;
    }

    if (setClauses.length === 0 && professeur_ids === undefined) {
      return { success: false, error: 'Aucune donnée à mettre à jour' };
    }

    let updatedGroupe: Classe | null = null;

    if (setClauses.length > 0) {
      params.push(groupeId, organisationId);
      const sql = `UPDATE classes SET ${setClauses.join(', ')} WHERE id = $${paramIndex} AND organisation_id = $${paramIndex + 1} RETURNING *`;
      updatedGroupe = await queryOne<Classe>(sql, params);

      if (!updatedGroupe) {
        return { success: false, error: 'Groupe non trouvé' };
      }
    } else {
      updatedGroupe = await queryOne<Classe>(
        'SELECT * FROM classes WHERE id = $1 AND organisation_id = $2',
        [groupeId, organisationId]
      );
    }

    // Synchroniser les affectations de professeurs si fournies
    if (professeur_ids !== undefined) {
      const affectationsActuelles = await query<{ professeur_id: string }>(
        `SELECT professeur_id FROM affectations_profs_classes
         WHERE classe_id = $1 AND actif = true AND date_fin IS NULL`,
        [groupeId]
      );

      const profsActuels = affectationsActuelles.map((a) => a.professeur_id);

      for (const profId of profsActuels.filter((id) => !professeur_ids.includes(id))) {
        await retirerProfesseurClasse(groupeId, profId);
      }

      for (const profId of professeur_ids.filter((id) => !profsActuels.includes(id))) {
        await affecterProfesseurClasse(groupeId, profId);
      }
    }

    return { success: true, data: updatedGroupe! };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la modification du groupe',
    };
  }
}

/**
 * Supprimer un groupe (désactivation logique)
 */
export async function supprimerGroupe(groupeId: string): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    // Vérifier l'état actuel du groupe
    const groupe = await queryOne<{ actif: boolean }>(
      'SELECT actif FROM classes WHERE id = $1 AND organisation_id = $2',
      [groupeId, organisationId]
    );

    if (!groupe) {
      return { success: false, error: 'Groupe non trouvé' };
    }

    // Désaffecter tous les élèves de ce groupe
    await execute('UPDATE eleves SET classe_id = NULL WHERE classe_id = $1', [groupeId]);

    if (groupe.actif === false) {
      // Suppression physique si déjà archivé
      await execute('DELETE FROM classes WHERE id = $1 AND organisation_id = $2', [groupeId, organisationId]);
    } else {
      // Archivage
      await execute('UPDATE classes SET actif = false WHERE id = $1 AND organisation_id = $2', [groupeId, organisationId]);
    }

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression du groupe',
    };
  }
}

/**
 * Réactive un groupe archivé (le remet en actif)
 */
export async function reactiverGroupe(groupeId: string): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const groupe = await queryOne<{ actif: boolean }>(
      'SELECT actif FROM classes WHERE id = $1 AND organisation_id = $2',
      [groupeId, organisationId]
    );

    if (!groupe) {
      return { success: false, error: 'Groupe non trouvé' };
    }

    await execute('UPDATE classes SET actif = true WHERE id = $1 AND organisation_id = $2', [groupeId, organisationId]);

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la réactivation du groupe',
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

    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    // Requête optimisée avec agrégats
    const stats = await queryOne<{
      total_groupes: string;
      groupes_actifs: string;
      capacite_totale: string;
    }>(
      `SELECT
         COUNT(*)::text as total_groupes,
         COUNT(*) FILTER (WHERE actif = true)::text as groupes_actifs,
         COALESCE(SUM(capacite_max) FILTER (WHERE actif = true), 0)::text as capacite_totale
       FROM classes
       WHERE organisation_id = $1`,
      [organisationId]
    );

    const elevesCount = await queryOne<{ count: string }>(
      `SELECT COUNT(*)::text as count FROM eleves WHERE actif = true AND organisation_id = $1`,
      [organisationId]
    );

    const totalGroupes = parseInt(stats?.total_groupes || '0');
    const groupesActifs = parseInt(stats?.groupes_actifs || '0');
    const totalEleves = parseInt(elevesCount?.count || '0');
    const capaciteTotale = parseInt(stats?.capacite_totale || '0');
    const tauxRemplissage = capaciteTotale > 0 ? Math.round((totalEleves / capaciteTotale) * 100) : 0;

    return {
      success: true,
      data: {
        total_groupes: totalGroupes,
        groupes_actifs: groupesActifs,
        total_eleves: totalEleves,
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

/**
 * Affecter un professeur à une classe (les autres professeurs restent affectés)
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

    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    // La classe et le professeur doivent appartenir à la filière de l'admin
    const classe = await queryOne<{ id: string }>(
      'SELECT id FROM classes WHERE id = $1 AND organisation_id = $2',
      [classeId, organisationId]
    );

    if (!classe) {
      return { success: false, error: 'Classe non trouvée dans votre filière' };
    }

    const professeur = await queryOne<{ id: string }>(
      'SELECT id FROM professeurs WHERE id = $1 AND organisation_id = $2 AND actif = true',
      [professeurId, organisationId]
    );

    if (!professeur) {
      return { success: false, error: 'Professeur non trouvé dans votre filière' };
    }

    const dejaAffecte = await queryOne<{ id: string }>(
      `SELECT id FROM affectations_profs_classes
       WHERE professeur_id = $1 AND classe_id = $2 AND actif = true AND date_fin IS NULL`,
      [professeurId, classeId]
    );

    if (dejaAffecte) {
      return { success: true };
    }

    await execute(
      `INSERT INTO affectations_profs_classes (professeur_id, classe_id, date_debut, actif)
       VALUES ($1, $2, CURRENT_DATE, true)
       ON CONFLICT (professeur_id, classe_id, date_debut)
       DO UPDATE SET actif = true, date_fin = NULL`,
      [professeurId, classeId]
    );

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de l\'affectation du professeur',
    };
  }
}

/**
 * Retirer un professeur d'une classe (les autres professeurs restent affectés)
 */
export async function retirerProfesseurClasse(
  classeId: string,
  professeurId: string
): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const classe = await queryOne<{ id: string }>(
      'SELECT id FROM classes WHERE id = $1 AND organisation_id = $2',
      [classeId, organisationId]
    );

    if (!classe) {
      return { success: false, error: 'Classe non trouvée dans votre filière' };
    }

    await execute(
      `UPDATE affectations_profs_classes
       SET actif = false, date_fin = CURRENT_DATE
       WHERE classe_id = $1 AND professeur_id = $2 AND actif = true AND date_fin IS NULL`,
      [classeId, professeurId]
    );

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors du retrait du professeur',
    };
  }
}

/**
 * Récupérer les classes actives (version simplifiée pour formulaires devoirs)
 */
export async function getClassesActives(): Promise<ActionResult<{ id: string; nom: string }[]>> {
  try {
    const params: unknown[] = [await requireOrganisationId()];

    let sql = `SELECT id, nom FROM classes WHERE actif = true AND organisation_id = $1`;

    // Un professeur ne peut cibler que les classes qui lui sont affectees
    const classeIds = await getClasseIdsDuProfesseur();
    if (classeIds !== null) {
      if (classeIds.length === 0) {
        return { success: true, data: [] };
      }
      params.push(classeIds);
      sql += ` AND id = ANY($${params.length}::uuid[])`;
    }

    sql += ` ORDER BY LOWER(nom) ASC`;

    const data = await query<{ id: string; nom: string }>(sql, params);

    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des classes',
    };
  }
}
