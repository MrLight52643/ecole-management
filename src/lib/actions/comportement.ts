'use server';

import { revalidatePath } from 'next/cache';
import { query, queryOne, execute } from '@/lib/db';
import { getCurrentUserRole, getCurrentAccount } from '@/lib/auth/actions';
import { getCurrentUserOrganisationId, requireOrganisationId } from '@/lib/helpers/organisation';
import { getParentSubscriptionsForEleve } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
import { logger } from '@/lib/utils/logger';
import { dateLocale } from '@/lib/utils/dates';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

/**
 * Forcer la réinitialisation mensuelle du comportement (ADMIN uniquement)
 * Utile pour les tests ou si le trigger automatique a un problème
 */
export async function forcerResetComportementMensuel(): Promise<ActionResult<{ affectes: number }>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    // Appeler la fonction PostgreSQL
    await execute(`SELECT reinitialiser_comportement_mensuel()`);

    // Compter les élèves affectés (réinitialisés à 100 points)
    const countResult = await queryOne<{ count: number }>(
      `SELECT COUNT(*) as count
       FROM solde_points_eleves s
       JOIN eleves e ON e.id = s.eleve_id
       WHERE s.points_actuels = 100 AND e.organisation_id = $1`,
      [await requireOrganisationId()]
    );

    revalidatePath('/admin/eleves');

    return {
      success: true,
      data: { affectes: Number(countResult?.count) || 0 },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la réinitialisation',
    };
  }
}

// =====================================================
// Types
// =====================================================

export type DeductionAvecDetails = {
  id: string;
  eleve_id: string;
  professeur_id: string;
  classe_id: string;
  motif: string;
  points_deduits: number;
  remarque: string | null;
  punition?: string | null;
  date_deduction: string;
  created_at: string;
};

export type PunitionAvecDetails = {
  id: string;
  eleve_id: string;
  type_punition: string;
  seuil_atteint: number;
  description: string;
  statut: string;
  date_punition: string;
  date_execution: string | null;
  note_execution: string | null;
  recitation_id?: string | null;
  deduction_id?: string | null;
  motif_deduction?: string | null;
};

export type PunitionClasse = PunitionAvecDetails & {
  recitation_id: string | null;
  deduction_id: string | null;
  professeur_id: string | null;
  eleve: { prenom: string; nom: string } | null;
  classe: { nom: string } | null;
  deduction: { motif: string; points_deduits: number } | null;
  professeur: { prenom: string; nom: string } | null;
  // null : aucune notification tracee (anterieure a l'accuse de lecture)
  vu_parent?: boolean | null;
};

// =====================================================
// Récupération de données
// =====================================================

/**
 * Récupérer le solde de comportement d'un élève
 */
export async function getSoldeEleve(
  eleveId: string
): Promise<ActionResult<{ points_actuels: number; total_deduit: number }>> {
  try {
    // Récupérer le solde actuel depuis la table dédiée
    const soldeData = await queryOne<{ points_actuels: number; total_deduit: number }>(
      `SELECT points_actuels, total_deduit FROM solde_points_eleves WHERE eleve_id = $1`,
      [eleveId]
    );

    // Si pas de ligne pour cet élève, retourner les valeurs par défaut
    if (!soldeData) {
      return {
        success: true,
        data: {
          points_actuels: 100,
          total_deduit: 0,
        },
      };
    }

    return {
      success: true,
      data: {
        points_actuels: soldeData.points_actuels,
        total_deduit: soldeData.total_deduit,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération du solde',
    };
  }
}

/**
 * Récupérer les déductions de points d'un élève
 */
export async function getDeductionsEleve(
  eleveId: string,
  options: { limit?: number } = {}
): Promise<ActionResult<DeductionAvecDetails[]>> {
  try {
    let sql = `SELECT * FROM deductions_points WHERE eleve_id = $1 ORDER BY date_deduction DESC`;
    const params: unknown[] = [eleveId];

    if (options.limit) {
      sql += ` LIMIT $2`;
      params.push(options.limit);
    }

    const data = await query<DeductionAvecDetails>(sql, params);

    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des déductions',
    };
  }
}

/**
 * Récupérer les punitions d'un élève
 */
export async function getPunitionsEleve(
  eleveId: string,
  options: { limit?: number } = {}
): Promise<ActionResult<PunitionAvecDetails[]>> {
  try {
    let sql = `SELECT p.*, d.motif as motif_deduction
       FROM punitions p
       LEFT JOIN deductions_points d ON d.id = p.deduction_id
       WHERE p.eleve_id = $1
       ORDER BY p.date_punition DESC`;
    const params: unknown[] = [eleveId];

    if (options.limit) {
      sql += ` LIMIT $2`;
      params.push(options.limit);
    }

    const data = await query<PunitionAvecDetails>(sql, params);

    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des punitions',
    };
  }
}

/**
 * Vérifie que l'utilisateur peut agir sur une punition
 * Un professeur ne peut agir que sur les élèves de ses classes affectées
 */
async function verifierAccesPunition(punitionId: string): Promise<{ erreur: string } | { ok: true }> {
  const role = await getCurrentUserRole();

  if (role !== 'professeur' && role !== 'admin') {
    return { erreur: 'Accès réservé aux professeurs et administrateurs' };
  }

  const punition = await queryOne<{ eleve_id: string }>(
    'SELECT eleve_id FROM punitions WHERE id = $1',
    [punitionId]
  );

  if (!punition) {
    return { erreur: 'Punition introuvable' };
  }

  if (role === 'professeur') {
    const account = await getCurrentAccount();

    if (!account || !account.professeur_id) {
      return { erreur: 'Professeur non trouvé' };
    }

    const acces = await queryOne<{ id: string }>(
      `SELECT e.id FROM eleves e
       JOIN affectations_profs_classes apc ON apc.classe_id = e.classe_id
       WHERE e.id = $1 AND apc.professeur_id = $2 AND apc.actif = true`,
      [punition.eleve_id, account.professeur_id]
    );

    if (!acces) {
      return { erreur: 'Accès refusé' };
    }
  }

  return { ok: true };
}

/**
 * Récupérer les punitions des élèves des classes du professeur (toutes pour un admin)
 */
export async function getPunitionsClassesProfesseur(): Promise<ActionResult<{
  punitions: PunitionClasse[];
  monProfesseurId: string | null;
}>> {
  try {
    const role = await getCurrentUserRole();

    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs et administrateurs' };
    }

    const organisationId = await requireOrganisationId();
    const account = await getCurrentAccount();
    const monProfesseurId = account?.professeur_id || null;

    let sql = `
      SELECT p.*,
        json_build_object('prenom', e.prenom, 'nom', e.nom) as eleve,
        CASE WHEN c.id IS NOT NULL THEN json_build_object('nom', c.nom) ELSE NULL END as classe,
        CASE WHEN d.id IS NOT NULL
             THEN json_build_object('motif', d.motif, 'points_deduits', d.points_deduits)
             ELSE NULL
        END as deduction,
        COALESCE(d.professeur_id, r.professeur_id) as professeur_id,
        CASE WHEN prof.id IS NOT NULL
             THEN json_build_object('prenom', prof.prenom, 'nom', prof.nom)
             ELSE NULL
        END as professeur,
        (SELECT bool_or(n.clique_at IS NOT NULL) FROM notifications_envoyees n
         WHERE n.ref_id = COALESCE(d.id, r.id) AND n.eleve_id = p.eleve_id) as vu_parent
      FROM punitions p
      LEFT JOIN eleves e ON e.id = p.eleve_id
      LEFT JOIN classes c ON c.id = e.classe_id
      LEFT JOIN deductions_points d ON d.id = p.deduction_id
      LEFT JOIN recitations_coran r ON r.id = p.recitation_id
      LEFT JOIN professeurs prof ON prof.id = COALESCE(d.professeur_id, r.professeur_id)
      WHERE p.organisation_id = $1
    `;
    const params: unknown[] = [organisationId];

    if (role === 'professeur') {
      if (!monProfesseurId) {
        return { success: false, error: 'Professeur non trouvé' };
      }

      params.push(monProfesseurId);
      sql += ` AND e.classe_id IN (
        SELECT classe_id FROM affectations_profs_classes
        WHERE professeur_id = $${params.length} AND actif = true
      )`;
    }

    sql += ` ORDER BY p.statut ASC, p.date_punition DESC`;

    const punitions = await query<PunitionClasse>(sql, params);

    return { success: true, data: { punitions: punitions || [], monProfesseurId } };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des punitions',
    };
  }
}

/**
 * Modifier une punition (type et description)
 */
export async function modifierPunition(
  punitionId: string,
  data: { type_punition: 'petite' | 'grosse'; description: string }
): Promise<ActionResult<void>> {
  try {
    const acces = await verifierAccesPunition(punitionId);
    if ('erreur' in acces) {
      return { success: false, error: acces.erreur };
    }

    if (!data.description.trim()) {
      return { success: false, error: 'La description est obligatoire' };
    }

    await execute(
      `UPDATE punitions SET type_punition = $1, description = $2, updated_at = now() WHERE id = $3`,
      [data.type_punition, data.description.trim(), punitionId]
    );

    revalidatePath('/prof/comportement');
    revalidatePath('/admin/comportements');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la modification de la punition',
    };
  }
}

/**
 * Supprimer une punition
 */
export async function supprimerPunition(punitionId: string): Promise<ActionResult<void>> {
  try {
    const acces = await verifierAccesPunition(punitionId);
    if ('erreur' in acces) {
      return { success: false, error: acces.erreur };
    }

    await execute('DELETE FROM punitions WHERE id = $1', [punitionId]);

    revalidatePath('/prof/comportement');
    revalidatePath('/admin/comportements');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression de la punition',
    };
  }
}

/**
 * Valider une punition : elle a ete effectuee par l'eleve
 */
export async function validerPunition(
  punitionId: string,
  noteExecution?: string
): Promise<ActionResult<void>> {
  try {
    const acces = await verifierAccesPunition(punitionId);
    if ('erreur' in acces) {
      return { success: false, error: acces.erreur };
    }

    await execute(
      `UPDATE punitions SET statut = 'effectuee', date_execution = CURRENT_DATE, note_execution = $1, updated_at = now()
       WHERE id = $2`,
      [noteExecution?.trim() || null, punitionId]
    );

    revalidatePath('/prof/comportement');
    revalidatePath('/admin/comportements');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la validation de la punition',
    };
  }
}

// =====================================================
// Type pour barème comportement
// =====================================================

export type MotifComportement = {
  id: string;
  motif: string;
  points_deduits: number;
  categorie: string | null;
  description: string | null;
  actif: boolean;
  organisation_id: string | null;
};

export type SoldeAvecEleve = {
  eleve_id: string;
  points_actuels: number;
  total_deduit: number;
  eleve: {
    nom: string;
    prenom: string;
  };
};

// =====================================================
// Bareme & Deductions
// =====================================================

/**
 * Récupérer les motifs de comportement (pour professeurs)
 */
export async function getMotifsComportement(): Promise<ActionResult<MotifComportement[]>> {
  try {
    const orgId = await getCurrentUserOrganisationId();

    let sql = `SELECT * FROM motifs_comportement WHERE actif = true`;
    const params: unknown[] = [];

    if (orgId) {
      sql += ` AND (organisation_id = $1 OR organisation_id IS NULL)`;
      params.push(orgId);
    }

    sql += ` ORDER BY categorie ASC, motif ASC`;

    const data = await query<MotifComportement>(sql, params);

    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des motifs',
    };
  }
}

// Alias pour compatibilité
export const getBaremeComportement = getMotifsComportement;

/**
 * Créer une déduction de points
 * motifId: null pour cause libre, UUID pour motif prédéfini
 */
export async function creerDeduction(data: {
  eleveId: string;
  classeId: string;
  motifId: string | null;  // Changé de baremeId à motifId
  motif: string;           // Texte libre OU nom du motif sélectionné
  pointsDeduits: number;
  remarque?: string;
  punition?: string;        // Punition optionnelle définie par le prof/admin
  creerPunition?: boolean;  // Suivre la punition : elle devra être validée une fois effectuée
}): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs et admins' };
    }

    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    // Récupérer l'organisation
    const organisationId = await getCurrentUserOrganisationId();

    // Créer la déduction
    const deduction = await queryOne<{ id: string }>(
      `INSERT INTO deductions_points (eleve_id, professeur_id, classe_id, motif_id, motif, points_deduits, remarque, punition, date_deduction, organisation_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id`,
      [
        data.eleveId,
        account.professeur_id || null,
        data.classeId,
        data.motifId,
        data.motif,
        data.pointsDeduits,
        data.remarque || null,
        data.punition || null,
        dateLocale(),
        organisationId || null,
      ]
    );

    // Punition a faire : suivie dans le systeme de punitions, validee une fois effectuee
    const descriptionPunition = data.punition?.trim() || data.remarque?.trim();

    if (data.creerPunition && descriptionPunition && deduction) {
      await execute(
        `INSERT INTO punitions (
          eleve_id, deduction_id, type_punition, seuil_atteint, description, statut, date_punition, organisation_id
        ) VALUES ($1, $2, 'petite', 0, $3, 'en_attente', CURRENT_DATE, $4)`,
        [data.eleveId, deduction.id, descriptionPunition, organisationId || null]
      );
    }

    // Envoyer notification push aux parents
    logger.log('📤 [creerDeduction] Préparation notification pour élève:', data.eleveId);

    const eleve = await queryOne<{ nom: string; prenom: string }>(
      `SELECT nom, prenom FROM eleves WHERE id = $1`,
      [data.eleveId]
    );

    if (eleve) {
      const eleveNom = `${eleve.prenom} ${eleve.nom}`;
      logger.log('📤 [creerDeduction] Élève trouvé:', eleveNom);

      const subscriptions = await getParentSubscriptionsForEleve(data.eleveId);
      logger.log(`📤 [creerDeduction] ${subscriptions.length} subscription(s) trouvée(s)`);

      let notifBody = `a perdu ${data.pointsDeduits} point(s) - ${data.motif}`;
      if (data.punition) {
        notifBody += ` (Punition: ${data.punition})`;
      }

      logger.log('📤 [creerDeduction] Envoi notification...');
      logger.log('📤 [creerDeduction] Title:', eleveNom);
      logger.log('📤 [creerDeduction] Body:', notifBody);

      const result = await sendPushToSubscriptions(subscriptions, {
        title: eleveNom,
        body: notifBody,
        icon: '/icon-192x192.png',
        data: {
          type: 'deduction',
          eleveId: data.eleveId,
          url: `/parent/enfants/${data.eleveId}`,
          refId: deduction?.id,
        },
      }).catch((error) => {
        logger.error('❌ [creerDeduction] Erreur envoi notification:', error);
        return { sent: 0, failed: subscriptions.length };
      });

      logger.log(`✅ [creerDeduction] Résultat: ${result.sent} envoyées, ${result.failed} échouées`);
    } else {
      logger.log('⚠️ [creerDeduction] Élève non trouvé, notification non envoyée');
    }

    revalidatePath('/prof/comportement');
    revalidatePath(`/admin/eleves/${data.eleveId}`);
    revalidatePath('/admin/comportements');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la création de la déduction',
    };
  }
}

/**
 * Récupérer les soldes d'une classe
 */
export async function getSoldesClasse(classeId: string): Promise<ActionResult<SoldeAvecEleve[]>> {
  try {
    // Récupérer les élèves de la classe avec leurs soldes
    const elevesData = await query<{ id: string; nom: string; prenom: string }>(
      `SELECT id, nom, prenom FROM eleves WHERE classe_id = $1 AND actif = true AND organisation_id = $2 ORDER BY LOWER(nom) ASC`,
      [classeId, await requireOrganisationId()]
    );

    if (!elevesData || elevesData.length === 0) {
      return { success: true, data: [] };
    }

    // Récupérer les soldes pour ces élèves
    const eleveIds = elevesData.map((e) => e.id);
    const placeholders = eleveIds.map((_, i) => `$${i + 1}`).join(', ');
    const soldesData = await query<{ eleve_id: string; points_actuels: number; total_deduit: number }>(
      `SELECT eleve_id, points_actuels, total_deduit FROM solde_points_eleves WHERE eleve_id IN (${placeholders})`,
      eleveIds
    );

    // Créer un map des soldes par eleve_id
    const soldesMap = new Map(
      (soldesData || []).map((s) => [s.eleve_id, s])
    );

    // Combiner les données
    const result: SoldeAvecEleve[] = elevesData.map((eleve) => {
      const solde = soldesMap.get(eleve.id);
      return {
        eleve_id: eleve.id,
        points_actuels: solde?.points_actuels ?? 100,
        total_deduit: solde?.total_deduit ?? 0,
        eleve: {
          nom: eleve.nom,
          prenom: eleve.prenom,
        },
      };
    });

    return { success: true, data: result };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des soldes',
    };
  }
}

// =====================================================
// ADMIN: Gestion des motifs prédéfinis
// =====================================================

/**
 * Créer un motif prédéfini (ADMIN uniquement)
 */
export async function creerMotif(data: {
  motif: string;
  pointsDeduits: number;
  categorie?: string;
  description?: string;
}): Promise<ActionResult<MotifComportement>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const orgId = await getCurrentUserOrganisationId();

    const motif = await queryOne<MotifComportement>(
      `INSERT INTO motifs_comportement (motif, points_deduits, categorie, description, organisation_id, actif)
       VALUES ($1, $2, $3, $4, $5, true)
       RETURNING *`,
      [data.motif, data.pointsDeduits, data.categorie || null, data.description || null, orgId]
    );

    revalidatePath('/admin/comportements');
    revalidatePath('/prof/comportement');

    return { success: true, data: motif as MotifComportement };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la création du motif',
    };
  }
}

/**
 * Modifier un motif prédéfini (ADMIN uniquement)
 */
export async function modifierMotif(
  motifId: string,
  data: {
    motif?: string;
    pointsDeduits?: number;
    categorie?: string | null;
    description?: string | null;
    actif?: boolean;
  }
): Promise<ActionResult<MotifComportement>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const setClauses: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (data.motif !== undefined) {
      setClauses.push(`motif = $${paramIndex++}`);
      params.push(data.motif);
    }
    if (data.pointsDeduits !== undefined) {
      setClauses.push(`points_deduits = $${paramIndex++}`);
      params.push(data.pointsDeduits);
    }
    if (data.categorie !== undefined) {
      setClauses.push(`categorie = $${paramIndex++}`);
      params.push(data.categorie);
    }
    if (data.description !== undefined) {
      setClauses.push(`description = $${paramIndex++}`);
      params.push(data.description);
    }
    if (data.actif !== undefined) {
      setClauses.push(`actif = $${paramIndex++}`);
      params.push(data.actif);
    }

    if (setClauses.length === 0) {
      return { success: false, error: 'Aucune donnée à mettre à jour' };
    }

    params.push(motifId);

    const motif = await queryOne<MotifComportement>(
      `UPDATE motifs_comportement SET ${setClauses.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
      params
    );

    revalidatePath('/admin/comportements');
    revalidatePath('/prof/comportement');

    return { success: true, data: motif as MotifComportement };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la modification du motif',
    };
  }
}

/**
 * Supprimer un motif prédéfini (ADMIN uniquement)
 */
export async function supprimerMotif(motifId: string): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    await execute(`DELETE FROM motifs_comportement WHERE id = $1`, [motifId]);

    revalidatePath('/admin/comportements');
    revalidatePath('/prof/comportement');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression du motif',
    };
  }
}

/**
 * Récupérer tous les motifs (actifs et inactifs) pour l'admin
 */
export async function getTousLesMotifs(): Promise<ActionResult<MotifComportement[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const orgId = await getCurrentUserOrganisationId();

    let sql = `SELECT * FROM motifs_comportement`;
    const params: unknown[] = [];

    if (orgId) {
      sql += ` WHERE (organisation_id = $1 OR organisation_id IS NULL)`;
      params.push(orgId);
    }

    sql += ` ORDER BY categorie ASC, motif ASC`;

    const data = await query<MotifComportement>(sql, params);

    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des motifs',
    };
  }
}

// =====================================================
// ADMIN: Historique complet des déductions
// =====================================================

export type DeductionHistorique = {
  id: string;
  eleve_id: string;
  professeur_id: string | null;
  classe_id: string;
  motif_id: string | null;
  motif: string;
  points_deduits: number;
  remarque: string | null;
  date_deduction: string;
  created_at: string;
  eleve: {
    nom: string;
    prenom: string;
  } | null;
  professeur: {
    nom: string;
    prenom: string;
  } | null;
  classe: {
    nom: string;
  } | null;
  // null : aucune notification tracee (anterieure a l'accuse de lecture)
  vu_parent?: boolean | null;
};

/**
 * Récupérer tout l'historique des déductions (ADMIN uniquement)
 */
export async function getHistoriqueComplet(options?: {
  limit?: number;
  offset?: number;
}): Promise<ActionResult<DeductionHistorique[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const orgId = await getCurrentUserOrganisationId();

    let sql = `
      SELECT d.*,
        json_build_object('nom', e.nom, 'prenom', e.prenom) as eleve,
        json_build_object('nom', p.nom, 'prenom', p.prenom) as professeur,
        json_build_object('nom', c.nom) as classe,
        (SELECT bool_or(n.clique_at IS NOT NULL) FROM notifications_envoyees n
         WHERE n.ref_id = d.id AND n.eleve_id = d.eleve_id) as vu_parent
      FROM deductions_points d
      LEFT JOIN eleves e ON e.id = d.eleve_id
      LEFT JOIN professeurs p ON p.id = d.professeur_id
      LEFT JOIN classes c ON c.id = d.classe_id
    `;
    const params: unknown[] = [];
    let paramIndex = 1;

    if (orgId) {
      sql += ` WHERE d.organisation_id = $${paramIndex++}`;
      params.push(orgId);
    }

    sql += ` ORDER BY d.date_deduction DESC, d.created_at DESC`;

    if (options?.limit) {
      sql += ` LIMIT $${paramIndex++}`;
      params.push(options.limit);
    }

    if (options?.offset) {
      sql += ` OFFSET $${paramIndex++}`;
      params.push(options.offset);
    }

    const data = await query<DeductionHistorique>(sql, params);

    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération de l\'historique',
    };
  }
}

/**
 * Supprimer une déduction de l'historique (ADMIN uniquement)
 */
export async function supprimerDeduction(deductionId: string): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    await execute(`DELETE FROM deductions_points WHERE id = $1`, [deductionId]);

    revalidatePath('/admin/comportements');
    revalidatePath('/prof/comportement');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression de la déduction',
    };
  }
}

/**
 * Supprimer plusieurs déductions (ADMIN uniquement)
 */
export async function supprimerDeductionsMultiples(deductionIds: string[]): Promise<ActionResult<{ count: number }>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const placeholders = deductionIds.map((_, i) => `$${i + 1}`).join(', ');
    const result = await execute(
      `DELETE FROM deductions_points WHERE id IN (${placeholders})`,
      deductionIds
    );

    revalidatePath('/admin/comportements');
    revalidatePath('/prof/comportement');

    return { success: true, data: { count: result.rowCount } };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression des déductions',
    };
  }
}

// =====================================================
// ADMIN: Ajustement manuel des points
// =====================================================

/**
 * Ajuster manuellement les points d'un élève (ADMIN uniquement)
 * Type 'ajout' : ajoute des points (ex: récompense, correction erreur)
 * Type 'retrait' : retire des points (déduction administrative)
 */
export async function ajusterPointsAdmin(data: {
  eleveId: string;
  type: 'ajout' | 'retrait';
  points: number;
  motif: string;
  remarque?: string;
}): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    if (data.points < 0) {
      return { success: false, error: 'Le nombre de points ne peut pas être négatif' };
    }

    if (!data.motif.trim()) {
      return { success: false, error: 'Le motif est obligatoire' };
    }

    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    // Récupérer l'élève pour obtenir sa classe
    const eleve = await queryOne<{ classe_id: string | null }>(
      `SELECT classe_id FROM eleves WHERE id = $1`,
      [data.eleveId]
    );

    if (!eleve?.classe_id) {
      return { success: false, error: 'L\'élève n\'est pas affecté à une classe' };
    }

    // Récupérer l'organisation
    const organisationId = await getCurrentUserOrganisationId();

    // Créer la déduction avec points négatifs pour ajout
    const pointsDeduits = data.type === 'ajout' ? -data.points : data.points;
    const motifComplet = `[ADMIN ${data.type.toUpperCase()}] ${data.motif}`;

    const ajustement = await queryOne<{ id: string }>(
      `INSERT INTO deductions_points (eleve_id, professeur_id, classe_id, motif_id, motif, points_deduits, remarque, date_deduction, organisation_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id`,
      [
        data.eleveId,
        account.professeur_id || null,
        eleve.classe_id,
        null,
        motifComplet,
        pointsDeduits,
        data.remarque || null,
        dateLocale(),
        organisationId || null,
      ]
    );

    // Envoyer notification push aux parents (comme dans creerDeduction)
    logger.log('📤 [ajusterPointsAdmin] Préparation notification pour élève:', data.eleveId);

    const eleveNotif = await queryOne<{ nom: string; prenom: string }>(
      `SELECT nom, prenom FROM eleves WHERE id = $1`,
      [data.eleveId]
    );

    if (eleveNotif) {
      const eleveNom = `${eleveNotif.prenom} ${eleveNotif.nom}`;
      logger.log('📤 [ajusterPointsAdmin] Élève trouvé:', eleveNom);

      const subscriptions = await getParentSubscriptionsForEleve(data.eleveId);
      logger.log(`📤 [ajusterPointsAdmin] ${subscriptions.length} subscription(s) trouvée(s)`);

      const notifBody =
        data.type === 'ajout'
          ? `a reçu ${data.points} point(s) - ${data.motif}`
          : `a perdu ${data.points} point(s) - ${data.motif}`;

      logger.log('📤 [ajusterPointsAdmin] Envoi notification...');
      logger.log('📤 [ajusterPointsAdmin] Title:', eleveNom);
      logger.log('📤 [ajusterPointsAdmin] Body:', notifBody);

      const result = await sendPushToSubscriptions(subscriptions, {
        title: eleveNom,
        body: notifBody,
        icon: '/icon-192x192.png',
        data: {
          type: 'deduction',
          eleveId: data.eleveId,
          url: `/parent/enfants/${data.eleveId}`,
          refId: ajustement?.id,
        },
      }).catch((error) => {
        logger.error('❌ [ajusterPointsAdmin] Erreur envoi notification:', error);
        return { sent: 0, failed: subscriptions.length };
      });

      logger.log(`✅ [ajusterPointsAdmin] Résultat: ${result.sent} envoyées, ${result.failed} échouées`);
    } else {
      logger.log('⚠️ [ajusterPointsAdmin] Élève non trouvé pour notification');
    }

    revalidatePath('/admin/comportements');
    revalidatePath(`/admin/eleves/${data.eleveId}`);
    revalidatePath('/prof/comportement');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de l\'ajustement des points',
    };
  }
}
