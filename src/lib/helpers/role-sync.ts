'use server';

import { query, queryOne, execute, transaction } from '@/lib/db';
import { logger } from '@/lib/utils/logger';

type UserRole = 'admin' | 'professeur' | 'parent';

export type RoleSyncResult = {
  success: boolean;
  error?: string;
  actions?: {
    added: UserRole[];
    removed: UserRole[];
    accountDeleted?: boolean;
    professeurCreated?: boolean;
    professeurDeactivated?: boolean;
    parentLinksDeactivated?: boolean;
  };
};

/**
 * Synchronise les entités liées quand des rôles sont ajoutés/supprimés
 */
export async function syncRoleEntities(
  accountId: string,
  newRoles: UserRole[],
  organisationId: string,
  oldRoles?: UserRole[]
): Promise<RoleSyncResult> {
  try {
    logger.log('[syncRoleEntities] START - accountId:', accountId, 'newRoles:', newRoles, 'organisationId:', organisationId);

    // Récupérer les infos du compte
    const account = await queryOne<{
      user_id: string;
      roles: string[] | null;
      professeur_id: string | null;
    }>(
      'SELECT user_id, roles, professeur_id FROM professeur_accounts WHERE id = $1',
      [accountId]
    );

    logger.log('[syncRoleEntities] Account query result:', account);

    if (!account) {
      logger.error('[syncRoleEntities] Compte introuvable');
      return { success: false, error: 'Compte introuvable' };
    }

    if (!account.user_id) {
      logger.error('[syncRoleEntities] account.user_id est null/undefined');
      return { success: false, error: 'user_id manquant dans le compte' };
    }

    logger.log('[syncRoleEntities] Fetching user email for user_id:', account.user_id);

    // Récupérer l'email depuis la table users
    const user = await queryOne<{ email: string }>(
      'SELECT email FROM users WHERE id = $1',
      [account.user_id]
    );

    logger.log('[syncRoleEntities] User query result:', user);

    if (!user) {
      logger.error('[syncRoleEntities] Utilisateur introuvable');
      return { success: false, error: 'Utilisateur introuvable' };
    }

    const email = user.email;
    if (!email) {
      logger.error('[syncRoleEntities] Email manquant pour l\'utilisateur');
      return { success: false, error: 'Email manquant pour l\'utilisateur' };
    }

    // Utiliser les oldRoles passés en paramètre, sinon récupérer depuis le compte
    const previousRoles = oldRoles || (account.roles as UserRole[]) || [];

    logger.log('[syncRoleEntities] Comparaison rôles:', {
      previousRoles,
      newRoles,
      professeur_id: account.professeur_id,
      oldRolesProvided: !!oldRoles
    });

    // Rôles ajoutés
    const addedRoles = newRoles.filter(r => !previousRoles.includes(r));
    // Rôles supprimés
    const removedRoles = previousRoles.filter(r => !newRoles.includes(r));

    logger.log('[syncRoleEntities] Changements détectés:', {
      addedRoles,
      removedRoles
    });

    const actions = {
      added: addedRoles,
      removed: removedRoles,
      professeurCreated: false,
      professeurDeactivated: false,
      parentLinksDeactivated: false,
      accountDeleted: false,
    };

    // SI AUCUN RÔLE → SUPPRIMER COMPLÈTEMENT LE COMPTE
    if (newRoles.length === 0) {
      logger.log('[syncRoleEntities] Suppression complète du compte (0 rôles)');

      await transaction(async (client) => {
        // 1. Désactiver toutes les entités liées
        if (account.professeur_id) {
          await client.query(
            'UPDATE professeurs SET actif = false WHERE id = $1',
            [account.professeur_id]
          );
        }

        await client.query(
          'UPDATE parent_eleves SET actif = false WHERE parent_account_id = $1',
          [accountId]
        );

        // 2. Supprimer professeur_accounts
        await client.query('DELETE FROM professeur_accounts WHERE id = $1', [accountId]);

        // 3. Supprimer l'utilisateur
        await client.query('DELETE FROM users WHERE id = $1', [account.user_id]);
      });

      actions.accountDeleted = true;

      return { success: true, actions };
    }

    // --- GESTION DES RÔLES AJOUTÉS ---

    if (addedRoles.includes('professeur')) {
      // Vérifier si le professeur existe vraiment
      let needsCreation = !account.professeur_id;

      if (account.professeur_id) {
        // Vérifier que l'entrée existe toujours dans la table professeurs
        const existingProf = await queryOne<{ id: string }>(
          'SELECT id FROM professeurs WHERE id = $1',
          [account.professeur_id]
        );

        if (!existingProf) {
          logger.log('[syncRoleEntities] professeur_id existe mais entrée supprimée - recréation nécessaire');
          needsCreation = true;

          // Nettoyer le lien orphelin
          await execute(
            'UPDATE professeur_accounts SET professeur_id = NULL WHERE id = $1',
            [accountId]
          );
        } else {
          logger.log('[syncRoleEntities] Professeur existe déjà:', account.professeur_id);
        }
      }

      if (needsCreation) {
        logger.log('[syncRoleEntities] Création professeur pour:', email);

        // Récupérer nom/prénom si disponibles ou utiliser email
        const nom = email.split('@')[0] || 'Utilisateur';
        const prenom = '';

        logger.log('[syncRoleEntities] Données professeur:', { email, nom, prenom, organisationId });

        const prof = await queryOne<{ id: string }>(
          `INSERT INTO professeurs (email, nom, prenom, organisation_id, actif)
           VALUES ($1, $2, $3, $4, true)
           RETURNING id`,
          [email, nom, prenom, organisationId]
        );

        if (!prof) {
          logger.error('[syncRoleEntities] Erreur création professeur');
          return { success: false, error: 'Impossible de créer le professeur' };
        }

        logger.log('[syncRoleEntities] Professeur créé:', prof.id);

        // Lier le professeur au compte
        await execute(
          'UPDATE professeur_accounts SET professeur_id = $1 WHERE id = $2',
          [prof.id, accountId]
        );

        logger.log('[syncRoleEntities] Professeur lié au compte');
        actions.professeurCreated = true;
      }
    }

    if (addedRoles.includes('parent')) {
      // Pour le rôle parent, on ne crée pas automatiquement de liaison élève
      // Car il faut que l'admin spécifie explicitement quel(s) élève(s)
      // Donc on ne fait rien de plus ici, la liaison se fera via l'interface admin
      logger.log('[syncRoleEntities] Rôle parent ajouté - liaison manuelle requise');
    }

    // --- GESTION DES RÔLES SUPPRIMÉS ---

    if (removedRoles.includes('professeur')) {
      // SUPPRIMER le professeur complètement
      if (account.professeur_id) {
        logger.log('[syncRoleEntities] Suppression professeur:', account.professeur_id);

        await transaction(async (client) => {
          // 1. Retirer le lien dans professeur_accounts D'ABORD
          await client.query(
            'UPDATE professeur_accounts SET professeur_id = NULL WHERE id = $1',
            [accountId]
          );

          logger.log('[syncRoleEntities] Lien professeur_id retiré du compte');

          // 2. Supprimer les affectations classes
          await client.query(
            'DELETE FROM affectations_profs_classes WHERE professeur_id = $1',
            [account.professeur_id]
          );

          // 3. Supprimer le professeur
          await client.query('DELETE FROM professeurs WHERE id = $1', [account.professeur_id]);
        });

        logger.log('[syncRoleEntities] Professeur supprimé complètement');
        actions.professeurDeactivated = true;
      } else {
        logger.log('[syncRoleEntities] Pas de professeur_id à supprimer');
      }
    }

    if (removedRoles.includes('parent')) {
      // Désactiver les liaisons parent-élèves (réversible si le rôle est redonné)
      logger.log('[syncRoleEntities] Désactivation liens parent-élèves pour:', accountId);

      await execute(
        'UPDATE parent_eleves SET actif = false, updated_at = NOW() WHERE parent_account_id = $1',
        [accountId]
      );

      logger.log('[syncRoleEntities] Liens parent-élèves désactivés');
      actions.parentLinksDeactivated = true;
    }

    return { success: true, actions };
  } catch (error) {
    logger.error('[syncRoleEntities] Erreur:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue',
    };
  }
}
