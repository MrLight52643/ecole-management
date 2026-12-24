'use server';

import { revalidatePath } from 'next/cache';
import { query, queryOne, execute } from '@/lib/db';
import { getCurrentUserOrganisationId, requireOrganisationId } from '@/lib/helpers/organisation';
import { createOrLinkProfesseurAccount, updateAccountEmail } from '@/lib/helpers/account-management';
import type { Tables, TablesInsert, TablesUpdate } from '@/types/database.types';
import { logger } from '@/lib/utils/logger';
import { getCurrentUserRole } from '@/lib/auth/actions';
import { dateLocale } from '@/lib/utils/dates';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
};

type Professeur = Tables<'professeurs'>;

/**
 * Récupérer tous les professeurs actifs (filtrés par organisation)
 */
export async function getProfesseurs(): Promise<ActionResult<Professeur[]>> {
  try {
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const data = await query<Professeur>(
      `SELECT * FROM professeurs
       WHERE actif = true AND organisation_id = $1
       ORDER BY LOWER(nom) ASC, LOWER(prenom) ASC`,
      [organisationId]
    );

    return { success: true, data: data as Professeur[] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des professeurs',
    };
  }
}

/**
 * Récupérer un professeur par ID (vérifie l'organisation)
 */
export async function getProfesseurById(id: string): Promise<ActionResult<Professeur>> {
  try {
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const data = await queryOne<Professeur>(
      `SELECT * FROM professeurs WHERE id = $1 AND organisation_id = $2`,
      [id, organisationId]
    );

    if (!data) {
      return { success: false, error: 'Professeur non trouvé' };
    }

    return { success: true, data: data as Professeur };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération du professeur',
    };
  }
}

/**
 * Créer un nouveau professeur (dans l'organisation de l'admin)
 */
export async function createProfesseur(formData: {
  nom: string;
  prenom: string;
  email: string;
  telephone?: string;
}): Promise<ActionResult<Professeur>> {
  try {
    logger.log('🚀 [createProfesseur] Début création professeur:', formData);

    const organisationId = await getCurrentUserOrganisationId();
    logger.log('🔍 [createProfesseur] Organisation ID récupéré:', organisationId);

    if (!organisationId) {
      logger.error('❌ [createProfesseur] Organisation non trouvée');
      return { success: false, error: 'Organisation non trouvée' };
    }

    // Vérifier si l'email existe déjà DANS CETTE ORGANISATION
    logger.log('🔍 [createProfesseur] Vérification email existant...', formData.email);
    const existing = await queryOne<{ id: string }>(
      `SELECT id FROM professeurs WHERE email = $1 AND organisation_id = $2`,
      [formData.email, organisationId]
    );

    logger.log('🔍 [createProfesseur] Email existant?', existing ? 'Oui' : 'Non');

    if (existing) {
      logger.error('❌ [createProfesseur] Email déjà existant');
      return { success: false, error: 'Un professeur avec cet email existe déjà dans votre organisation' };
    }

    // Insérer le professeur
    logger.log('⏳ [createProfesseur] Insertion dans PostgreSQL...');
    const data = await queryOne<Professeur>(
      `INSERT INTO professeurs (nom, prenom, email, telephone, organisation_id, actif)
       VALUES ($1, $2, $3, $4, $5, true)
       RETURNING *`,
      [formData.nom, formData.prenom, formData.email, formData.telephone || null, organisationId]
    );

    if (!data) {
      logger.error('❌ [createProfesseur] Erreur insertion');
      return { success: false, error: 'Erreur lors de la création du professeur' };
    }

    logger.log('✅ [createProfesseur] Professeur créé dans DB:', data);

    // Créer ou lier le compte auth
    logger.log('⏳ [createProfesseur] Création/liaison compte auth...');
    const accountResult = await createOrLinkProfesseurAccount(
      formData.email,
      organisationId,
      {
        nom: formData.nom,
        prenom: formData.prenom,
      }
    );

    logger.log('🔍 [createProfesseur] Résultat compte auth:', accountResult);

    if (!accountResult.success) {
      logger.error('❌ [createProfesseur] Échec création compte, rollback...');
      // Rollback: supprimer le professeur créé
      await execute('DELETE FROM professeurs WHERE id = $1', [data.id]);
      return { success: false, error: accountResult.error };
    }

    revalidatePath('/admin/professeurs');

    const message = accountResult.isNewAccount
      ? `Professeur ${formData.prenom} ${formData.nom} créé avec succès. Un email avec les identifiants a été envoyé à ${formData.email}.`
      : `Professeur ${formData.prenom} ${formData.nom} créé avec succès. Le compte existant a été lié.`;

    logger.log('✅ [createProfesseur] Création complète réussie!', message);

    return {
      success: true,
      data: data as Professeur,
      message,
    };
  } catch (error) {
    logger.error('💥 [createProfesseur] Exception capturée:', error);
    if (error instanceof Error) {
      return { success: false, error: error.message };
    }
    return { success: false, error: 'Erreur lors de la création du professeur' };
  }
}

/**
 * Mettre à jour un professeur existant (vérifie l'organisation)
 */
export async function updateProfesseur(
  id: string,
  formData: {
    nom: string;
    prenom: string;
    email: string;
    telephone?: string;
  }
): Promise<ActionResult<Professeur>> {
  try {
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    // Récupérer l'ancien email du professeur
    const currentProf = await queryOne<{ email: string }>(
      `SELECT email FROM professeurs WHERE id = $1 AND organisation_id = $2`,
      [id, organisationId]
    );

    const oldEmail = currentProf?.email;

    // Vérifier si l'email existe déjà pour un autre professeur DANS CETTE ORGANISATION
    const existing = await queryOne<{ id: string }>(
      `SELECT id FROM professeurs WHERE email = $1 AND organisation_id = $2 AND id != $3`,
      [formData.email, organisationId, id]
    );

    if (existing) {
      return { success: false, error: 'Un autre professeur avec cet email existe déjà dans votre organisation' };
    }

    // Mettre à jour le professeur
    const data = await queryOne<Professeur>(
      `UPDATE professeurs
       SET nom = $1, prenom = $2, email = $3, telephone = $4, updated_at = NOW()
       WHERE id = $5 AND organisation_id = $6
       RETURNING *`,
      [formData.nom, formData.prenom, formData.email, formData.telephone || null, id, organisationId]
    );

    if (!data) {
      return { success: false, error: 'Professeur non trouvé' };
    }

    // Si l'email a changé, synchroniser le compte auth
    if (oldEmail && oldEmail !== formData.email) {
      const userRole = await queryOne<{ user_id: string }>(
        `SELECT user_id FROM user_roles WHERE email = $1 AND role = 'professeur'`,
        [oldEmail]
      );

      if (userRole) {
        await updateAccountEmail(userRole.user_id, oldEmail, formData.email);
      }
    }

    revalidatePath('/admin/professeurs');

    return {
      success: true,
      data: data as Professeur,
      message: `Professeur ${formData.prenom} ${formData.nom} modifié avec succès`,
    };
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message };
    }
    return { success: false, error: 'Erreur lors de la modification du professeur' };
  }
}

/**
 * Désactiver un professeur (soft delete)
 */
export async function deleteProfesseur(id: string): Promise<ActionResult> {
  try {
    // Vérifier si le professeur a des affectations actives
    const affectations = await query<{ id: string }>(
      `SELECT id FROM affectations_profs_classes
       WHERE professeur_id = $1 AND actif = true AND date_fin IS NULL`,
      [id]
    );

    if (affectations.length > 0) {
      return {
        success: false,
        error: `Ce professeur a ${affectations.length} affectation(s) active(s). Veuillez d'abord terminer ces affectations.`,
      };
    }

    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    // Désactivation logique (vérifie l'organisation)
    await execute(
      `UPDATE professeurs SET actif = false, updated_at = NOW()
       WHERE id = $1 AND organisation_id = $2`,
      [id, organisationId]
    );

    revalidatePath('/admin/professeurs');

    return {
      success: true,
      message: 'Professeur désactivé avec succès',
    };
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message };
    }
    return { success: false, error: 'Erreur lors de la suppression du professeur' };
  }
}

/**
 * Récupérer les classes affectées à un professeur
 */
export async function getClassesProfesseur(professeurId: string): Promise<ActionResult<Array<{
  id: string;
  classe: Tables<'classes'>;
  date_debut: string;
  date_fin: string | null;
  actif: boolean;
}>>> {
  try {
    const data = await query<{
      id: string;
      date_debut: string;
      date_fin: string | null;
      actif: boolean;
      classe_id: string;
      classe_nom: string;
      classe_actif: boolean;
      classe_organisation_id: string;
    }>(
      `SELECT apc.id, apc.date_debut, apc.date_fin, apc.actif,
              c.id as classe_id, c.nom as classe_nom, c.actif as classe_actif, c.organisation_id as classe_organisation_id
       FROM affectations_profs_classes apc
       LEFT JOIN classes c ON c.id = apc.classe_id
       WHERE apc.professeur_id = $1
       ORDER BY apc.date_debut DESC`,
      [professeurId]
    );

    const result = data.map(item => ({
      id: item.id,
      date_debut: item.date_debut,
      date_fin: item.date_fin,
      actif: item.actif,
      classe: {
        id: item.classe_id,
        nom: item.classe_nom,
        actif: item.classe_actif,
        organisation_id: item.classe_organisation_id,
      } as Tables<'classes'>,
    }));

    return { success: true, data: result };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des classes',
    };
  }
}

/**
 * Statistiques globales des professeurs
 */
export async function getStatistiquesProfesseurs(): Promise<ActionResult<{
  total: number;
  actifs: number;
  inactifs: number;
  avecClasses: number;
}>> {
  try {
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    // Total professeurs
    const totalResult = await queryOne<{ count: string }>(
      'SELECT COUNT(*) as count FROM professeurs WHERE organisation_id = $1',
      [organisationId]
    );
    const total = parseInt(totalResult?.count || '0');

    // Professeurs actifs
    const actifsResult = await queryOne<{ count: string }>(
      'SELECT COUNT(*) as count FROM professeurs WHERE actif = true AND organisation_id = $1',
      [organisationId]
    );
    const actifs = parseInt(actifsResult?.count || '0');

    // Professeurs avec affectations actives
    const affectations = await query<{ professeur_id: string }>(
      `SELECT DISTINCT apc.professeur_id
       FROM affectations_profs_classes apc
       INNER JOIN professeurs p ON p.id = apc.professeur_id
       WHERE apc.actif = true AND apc.date_fin IS NULL AND p.organisation_id = $1`,
      [organisationId]
    );

    const avecClasses = affectations.length;

    return {
      success: true,
      data: {
        total,
        actifs,
        inactifs: total - actifs,
        avecClasses,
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
 * Ajouter une affectation de classe à un professeur
 */
export async function ajouterAffectationProfesseur(
  professeurId: string,
  classeId: string,
  dateDebut?: string
): Promise<ActionResult> {
  try {
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    // Vérifier si le professeur existe et est actif
    const professeur = await queryOne<{ id: string; actif: boolean }>(
      'SELECT id, actif FROM professeurs WHERE id = $1 AND organisation_id = $2',
      [professeurId, organisationId]
    );

    if (!professeur) {
      return { success: false, error: 'Professeur non trouvé' };
    }

    if (!professeur.actif) {
      return { success: false, error: 'Le professeur doit être actif pour recevoir une affectation' };
    }

    // Vérifier si la classe existe et est active
    const classe = await queryOne<{ id: string; actif: boolean; nom: string }>(
      'SELECT id, actif, nom FROM classes WHERE id = $1 AND organisation_id = $2',
      [classeId, organisationId]
    );

    if (!classe) {
      return { success: false, error: 'Classe non trouvée' };
    }

    if (!classe.actif) {
      return { success: false, error: 'La classe doit être active pour recevoir une affectation' };
    }

    // Vérifier qu'il n'existe pas déjà une affectation active
    const existingAffectation = await queryOne<{ id: string }>(
      `SELECT id FROM affectations_profs_classes
       WHERE professeur_id = $1 AND classe_id = $2 AND actif = true AND date_fin IS NULL`,
      [professeurId, classeId]
    );

    if (existingAffectation) {
      return {
        success: false,
        error: `Le professeur est déjà affecté à la classe ${classe.nom}`
      };
    }

    // Créer l'affectation
    await execute(
      `INSERT INTO affectations_profs_classes (professeur_id, classe_id, date_debut, actif, organisation_id)
       VALUES ($1, $2, $3, true, $4)`,
      [professeurId, classeId, dateDebut || dateLocale(), organisationId]
    );

    revalidatePath(`/admin/professeurs/${professeurId}`);
    revalidatePath('/admin/professeurs');

    return {
      success: true,
      message: `Professeur affecté à la classe ${classe.nom} avec succès`,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de l'ajout de l'affectation",
    };
  }
}

/**
 * Terminer une affectation de classe d'un professeur
 */
export async function terminerAffectationProfesseur(
  affectationId: string,
  dateFin?: string
): Promise<ActionResult> {
  try {
    // Récupérer l'affectation pour validation
    const affectation = await queryOne<{
      id: string;
      professeur_id: string;
      actif: boolean;
      date_fin: string | null;
      classe_nom: string;
    }>(
      `SELECT apc.id, apc.professeur_id, apc.actif, apc.date_fin, c.nom as classe_nom
       FROM affectations_profs_classes apc
       LEFT JOIN classes c ON c.id = apc.classe_id
       WHERE apc.id = $1`,
      [affectationId]
    );

    if (!affectation) {
      return { success: false, error: 'Affectation non trouvée' };
    }

    if (!affectation.actif || affectation.date_fin) {
      return { success: false, error: 'Cette affectation est déjà terminée' };
    }

    // Terminer l'affectation
    await execute(
      `UPDATE affectations_profs_classes
       SET date_fin = $1, actif = false
       WHERE id = $2`,
      [dateFin || dateLocale(), affectationId]
    );

    revalidatePath(`/admin/professeurs/${affectation.professeur_id}`);
    revalidatePath('/admin/professeurs');

    return {
      success: true,
      message: `Affectation à la classe ${affectation.classe_nom} terminée avec succès`,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de la fin de l'affectation",
    };
  }
}

/**
 * Supprimer une affectation de classe d'un professeur
 */
export async function supprimerAffectationProfesseur(
  affectationId: string
): Promise<ActionResult> {
  try {
    // Récupérer l'affectation pour obtenir le professeur_id
    const affectation = await queryOne<{
      professeur_id: string;
      classe_nom: string;
    }>(
      `SELECT apc.professeur_id, c.nom as classe_nom
       FROM affectations_profs_classes apc
       LEFT JOIN classes c ON c.id = apc.classe_id
       WHERE apc.id = $1`,
      [affectationId]
    );

    if (!affectation) {
      return { success: false, error: 'Affectation non trouvée' };
    }

    // Supprimer l'affectation
    await execute('DELETE FROM affectations_profs_classes WHERE id = $1', [affectationId]);

    revalidatePath(`/admin/professeurs/${affectation.professeur_id}`);
    revalidatePath('/admin/professeurs');

    return {
      success: true,
      message: `Affectation à la classe ${affectation.classe_nom} supprimée avec succès`,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de la suppression de l'affectation",
    };
  }
}

/**
 * Récupérer tous les professeurs désactivés
 */
export async function getProfsDesactives(): Promise<ActionResult<Professeur[]>> {
  try {
    const orgId = await getCurrentUserOrganisationId();

    let sql = `SELECT * FROM professeurs WHERE actif = false`;
    const params: any[] = [];

    if (orgId !== undefined && orgId !== null) {
      sql += ' AND organisation_id = $1';
      params.push(orgId);
    }

    sql += ' ORDER BY LOWER(nom) ASC, LOWER(prenom) ASC';

    const data = await query<Professeur>(sql, params);

    return { success: true, data: data as Professeur[] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des professeurs désactivés',
    };
  }
}

/**
 * Réactiver un professeur (remettre actif à true)
 */
export async function reactiverProfesseur(professeurId: string): Promise<ActionResult<void>> {
  try {
    await execute(
      'UPDATE professeurs SET actif = true WHERE id = $1',
      [professeurId]
    );

    revalidatePath('/admin/professeurs');
    revalidatePath('/admin/archives');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de la réactivation",
    };
  }
}

/**
 * Supprimer définitivement un professeur et toutes ses données liées
 * ATTENTION : Cette action est IRRÉVERSIBLE
 */
export async function deleteProfesseurPermanently(professeurId: string): Promise<ActionResult<void>> {
  try {
    // Vérifier que le professeur appartient à l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId();

    const professeur = await queryOne<{ organisation_id: string; email: string }>(
      'SELECT organisation_id, email FROM professeurs WHERE id = $1',
      [professeurId]
    );

    if (!professeur) {
      return { success: false, error: 'Professeur introuvable' };
    }

    if (orgId && professeur.organisation_id !== orgId) {
      return { success: false, error: 'Vous ne pouvez pas supprimer un professeur d\'une autre organisation' };
    }

    // Supprimer toutes les données liées (dans l'ordre pour respecter les contraintes FK)
    // 1. Affectations classes
    await execute('DELETE FROM affectations_profs_classes WHERE professeur_id = $1', [professeurId]);

    // 2. Sessions cours
    await execute('DELETE FROM sessions_cours WHERE professeur_id = $1', [professeurId]);

    // 3. Récupérer le professeur_accounts lié
    const profAccount = await queryOne<{ id: string; user_id: string }>(
      'SELECT id, user_id FROM professeur_accounts WHERE professeur_id = $1',
      [professeurId]
    );

    if (profAccount) {
      // Récupérer les rôles
      const accountWithRoles = await queryOne<{ roles: string[]; role: string }>(
        'SELECT roles, role FROM professeur_accounts WHERE id = $1',
        [profAccount.id]
      );

      const hasMultipleRoles = accountWithRoles?.roles && accountWithRoles.roles.length > 1;
      const currentRoles = accountWithRoles?.roles || [];

      logger.log('[deleteProfesseurPermanently] Rôles actuels:', currentRoles);

      if (hasMultipleRoles) {
        // L'utilisateur a plusieurs rôles (admin, parent, etc.)
        logger.log('[deleteProfesseurPermanently] Multi-rôles détectés → Conservation du compte');

        const newRoles = currentRoles.filter((r: string) => r !== 'professeur');
        const newActiveRole = newRoles.includes('admin') ? 'admin' : newRoles[0];

        await execute(
          `UPDATE professeur_accounts
           SET professeur_id = NULL, roles = $1, active_role = $2
           WHERE id = $3`,
          [newRoles, newActiveRole, profAccount.id]
        );

        logger.log('[deleteProfesseurPermanently] Compte mis à jour avec nouveaux rôles:', newRoles);
      } else {
        // L'utilisateur n'a que le rôle professeur
        const parentLinks = await query<{ parent_account_id: string }>(
          'SELECT parent_account_id FROM parent_eleves WHERE parent_account_id = $1 LIMIT 1',
          [profAccount.id]
        );

        const isAlsoParent = parentLinks.length > 0;

        if (isAlsoParent) {
          // L'utilisateur est aussi parent → Convertir en compte parent uniquement
          logger.log('[deleteProfesseurPermanently] Aussi parent → Conversion en compte parent');
          await execute(
            `UPDATE professeur_accounts
             SET professeur_id = NULL, roles = ARRAY['parent'], active_role = 'parent', role = 'parent'
             WHERE id = $1`,
            [profAccount.id]
          );
        } else {
          // L'utilisateur n'a aucun autre rôle → Suppression totale
          logger.log('[deleteProfesseurPermanently] Aucun autre rôle → Suppression complète');

          await execute('DELETE FROM professeur_accounts WHERE professeur_id = $1', [professeurId]);

          // Supprimer le compte auth (table users)
          await execute('DELETE FROM users WHERE id = $1', [profAccount.user_id]);
          logger.log('[deleteProfesseurPermanently] Compte auth supprimé');
        }
      }
    }

    // Enfin, supprimer le professeur lui-même
    const { rowCount } = await execute('DELETE FROM professeurs WHERE id = $1', [professeurId]);

    if (rowCount === 0) {
      return { success: false, error: 'Erreur lors de la suppression du professeur' };
    }

    revalidatePath('/admin/professeurs');
    revalidatePath('/admin/archives');

    return {
      success: true,
      message: 'Professeur supprimé définitivement avec succès',
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression définitive du professeur',
    };
  }
}

/**
 * Récupérer tous les professeurs actifs (pour sélection dans UI)
 */
export async function getProfesseursActifs(): Promise<ActionResult<Professeur[]>> {
  try {
    const orgId = await getCurrentUserOrganisationId();

    let sql = `SELECT * FROM professeurs WHERE actif = true`;
    const params: any[] = [];

    if (orgId !== undefined && orgId !== null) {
      sql += ' AND organisation_id = $1';
      params.push(orgId);
    }

    sql += ' ORDER BY LOWER(nom) ASC, LOWER(prenom) ASC';

    const data = await query<Professeur>(sql, params);

    return { success: true, data: data as Professeur[] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des professeurs',
    };
  }
}

/**
 * Récupère les statistiques détaillées d'un professeur
 */
export async function getStatistiquesProfesseur(professeurId: string): Promise<ActionResult<{
  totalPresences: number;
  totalEleves: number;
  tauxPresence: number;
}>> {
  try {
    // Élèves uniques via les classes affectées
    const affectations = await query<{ classe_id: string }>(
      `SELECT classe_id FROM affectations_profs_classes
       WHERE professeur_id = $1 AND actif = true AND date_fin IS NULL`,
      [professeurId]
    );

    const classeIds = affectations.map(a => a.classe_id);
    let totalEleves = 0;

    if (classeIds.length > 0) {
      const placeholders = classeIds.map((_, i) => `$${i + 1}`).join(', ');
      const countResult = await queryOne<{ count: string }>(
        `SELECT COUNT(*) as count FROM eleves
         WHERE classe_id IN (${placeholders}) AND actif = true
         AND organisation_id = $${classeIds.length + 1}`,
        [...classeIds, await requireOrganisationId()]
      );
      totalEleves = parseInt(countResult?.count || '0');
    }

    // Présences saisies par ce professeur
    const presences = await query<{ statut: string }>(
      'SELECT statut FROM presences WHERE professeur_id = $1',
      [professeurId]
    );

    const totalPresences = presences.length;
    const presentsCount = presences.filter(p => p.statut === 'present' || p.statut === 'retard').length;

    const tauxPresence = totalPresences > 0 ? Math.round((presentsCount / totalPresences) * 100) : 0;

    return {
      success: true,
      data: {
        totalPresences,
        totalEleves,
        tauxPresence,
      },
    };
  } catch (error) {
    logger.error('Erreur getStatistiquesProfesseur:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur récupération stats',
    };
  }
}

export type ProfesseurAvecStats = Professeur & {
  classes: { id: string; nom: string }[];
  tauxPresence: number;
};

/**
 * Récupère les professeurs avec leurs classes et statistiques de présence
 */
export async function getProfesseursAvecStats(): Promise<ActionResult<ProfesseurAvecStats[]>> {
  try {
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    // Récupérer les professeurs
    const professeurs = await query<Professeur>(
      `SELECT * FROM professeurs WHERE organisation_id = $1 ORDER BY LOWER(nom) ASC`,
      [organisationId]
    );

    // Récupérer les affectations actives pour tous les professeurs
    const affectations = await query<{
      professeur_id: string;
      classe_id: string;
      classe_nom: string;
    }>(
      `SELECT apc.professeur_id, c.id as classe_id, c.nom as classe_nom
       FROM affectations_profs_classes apc
       LEFT JOIN classes c ON c.id = apc.classe_id
       WHERE apc.actif = true AND apc.date_fin IS NULL AND apc.organisation_id = $1`,
      [organisationId]
    );

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // Récupérer les présences par professeur (30 derniers jours)
    const presences = await query<{ professeur_id: string; statut: string }>(
      `SELECT professeur_id, statut FROM presences
       WHERE date >= $1 AND professeur_id IS NOT NULL`,
      [dateLocale(thirtyDaysAgo)]
    );

    // Grouper les classes par professeur
    const classesByProf: Record<string, { id: string; nom: string }[]> = {};
    affectations.forEach(aff => {
      if (aff.classe_id) {
        if (!classesByProf[aff.professeur_id]) {
          classesByProf[aff.professeur_id] = [];
        }
        classesByProf[aff.professeur_id].push({ id: aff.classe_id, nom: aff.classe_nom });
      }
    });

    // Calculer le taux de présence par professeur
    const presenceByProf: Record<string, { presents: number; total: number }> = {};
    presences.forEach(p => {
      const profId = p.professeur_id;
      if (!profId) return;
      if (!presenceByProf[profId]) {
        presenceByProf[profId] = { presents: 0, total: 0 };
      }
      presenceByProf[profId].total++;
      if (p.statut === 'present' || p.statut === 'retard') {
        presenceByProf[profId].presents++;
      }
    });

    // Assembler les données
    const result: ProfesseurAvecStats[] = professeurs.map((prof: Professeur) => ({
      ...prof,
      classes: classesByProf[prof.id] || [],
      tauxPresence: presenceByProf[prof.id]
        ? Math.round((presenceByProf[prof.id].presents / presenceByProf[prof.id].total) * 100)
        : 0,
    }));

    return { success: true, data: result };
  } catch (error) {
    logger.error('Erreur getProfesseursAvecStats:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur récupération professeurs',
    };
  }
}

// =====================================================
// ABSENCES DES PROFESSEURS (simple information admin)
// =====================================================

export type AbsenceProfesseur = {
  id: string;
  professeur_id: string;
  date: string;
  motif: string | null;
  prenom: string;
  nom: string;
};

/**
 * Absences des professeurs : à venir et des 60 derniers jours
 */
export async function getAbsencesProfesseurs(): Promise<ActionResult<AbsenceProfesseur[]>> {
  try {
    if ((await getCurrentUserRole()) !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const organisationId = await requireOrganisationId();

    const data = await query<AbsenceProfesseur>(
      `SELECT ap.id, ap.professeur_id, ap.date::text as date, ap.motif, p.prenom, p.nom
       FROM absences_professeurs ap
       JOIN professeurs p ON p.id = ap.professeur_id
       WHERE ap.organisation_id = $1 AND ap.date >= CURRENT_DATE - 60
       ORDER BY ap.date DESC, p.nom, p.prenom`,
      [organisationId]
    );

    return { success: true, data };
  } catch (error) {
    logger.error('Erreur getAbsencesProfesseurs:', error);
    return { success: false, error: 'Erreur lors de la récupération des absences' };
  }
}

/**
 * Marque un professeur absent à une date
 */
export async function ajouterAbsenceProfesseur(data: {
  professeur_id: string;
  date: string;
  motif?: string;
}): Promise<ActionResult> {
  try {
    if ((await getCurrentUserRole()) !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const organisationId = await requireOrganisationId();

    const professeur = await queryOne<{ id: string }>(
      'SELECT id FROM professeurs WHERE id = $1 AND organisation_id = $2',
      [data.professeur_id, organisationId]
    );
    if (!professeur) {
      return { success: false, error: 'Professeur introuvable' };
    }

    const inseree = await queryOne<{ id: string }>(
      `INSERT INTO absences_professeurs (organisation_id, professeur_id, date, motif)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (professeur_id, date) DO NOTHING
       RETURNING id`,
      [organisationId, data.professeur_id, data.date, data.motif?.trim() || null]
    );
    if (!inseree) {
      return { success: false, error: 'Ce professeur est déjà marqué absent à cette date' };
    }

    revalidatePath('/admin/professeurs');
    return { success: true };
  } catch (error) {
    logger.error('Erreur ajouterAbsenceProfesseur:', error);
    return { success: false, error: "Erreur lors de l'enregistrement de l'absence" };
  }
}

/**
 * Retire une absence : le professeur redevient présent ce jour-là
 */
export async function supprimerAbsenceProfesseur(id: string): Promise<ActionResult> {
  try {
    if ((await getCurrentUserRole()) !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const organisationId = await requireOrganisationId();

    await execute(
      'DELETE FROM absences_professeurs WHERE id = $1 AND organisation_id = $2',
      [id, organisationId]
    );

    revalidatePath('/admin/professeurs');
    return { success: true };
  } catch (error) {
    logger.error('Erreur supprimerAbsenceProfesseur:', error);
    return { success: false, error: "Erreur lors de la suppression de l'absence" };
  }
}
