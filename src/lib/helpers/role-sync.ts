'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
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
    const supabase = await createClient();
    const supabaseAdmin = createAdminClient();

    logger.log('[syncRoleEntities] START - accountId:', accountId, 'newRoles:', newRoles, 'organisationId:', organisationId);

    // Récupérer les infos du compte
    const { data: account, error: accountError } = await supabase
      .from('professeur_accounts')
      .select('user_id, roles, professeur_id')
      .eq('id', accountId)
      .maybeSingle();

    logger.log('[syncRoleEntities] Account query result:', { account, accountError });

    if (accountError || !account) {
      logger.error('[syncRoleEntities] Compte introuvable - accountError:', accountError);
      return { success: false, error: 'Compte introuvable' };
    }

    if (!account.user_id) {
      logger.error('[syncRoleEntities] account.user_id est null/undefined');
      return { success: false, error: 'user_id manquant dans le compte' };
    }

    logger.log('[syncRoleEntities] Fetching auth user for user_id:', account.user_id);

    // Récupérer l'email depuis auth.users (avec client admin)
    const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.getUserById(
      account.user_id
    );

    logger.log('[syncRoleEntities] Auth user query result:', {
      hasUser: !!authUser?.user,
      email: authUser?.user?.email,
      authError
    });

    if (authError || !authUser.user) {
      logger.error('[syncRoleEntities] Utilisateur auth introuvable - authError:', authError);
      return { success: false, error: 'Utilisateur auth introuvable' };
    }

    const email = authUser.user.email;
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

      // 1. Désactiver toutes les entités liées
      if (account.professeur_id) {
        await supabase
          .from('professeurs')
          .update({ actif: false })
          .eq('id', account.professeur_id);
      }

      await supabase
        .from('parent_eleves')
        .update({ actif: false })
        .eq('parent_account_id', accountId);

      // 2. Supprimer professeur_accounts
      await supabase
        .from('professeur_accounts')
        .delete()
        .eq('id', accountId);

      // 3. Supprimer auth.users (avec client admin)
      await supabaseAdmin.auth.admin.deleteUser(account.user_id);

      actions.accountDeleted = true;

      return { success: true, actions };
    }

    // --- GESTION DES RÔLES AJOUTÉS ---

    if (addedRoles.includes('professeur')) {
      // Vérifier si le professeur existe vraiment
      let needsCreation = !account.professeur_id;

      if (account.professeur_id) {
        // Vérifier que l'entrée existe toujours dans la table professeurs
        const { data: existingProf } = await supabase
          .from('professeurs')
          .select('id')
          .eq('id', account.professeur_id)
          .maybeSingle();

        if (!existingProf) {
          logger.log('[syncRoleEntities] professeur_id existe mais entrée supprimée - recréation nécessaire');
          needsCreation = true;

          // Nettoyer le lien orphelin
          await supabase
            .from('professeur_accounts')
            .update({ professeur_id: null })
            .eq('id', accountId);
        } else {
          logger.log('[syncRoleEntities] Professeur existe déjà:', account.professeur_id);
        }
      }

      if (needsCreation) {
        logger.log('[syncRoleEntities] Création professeur pour:', email);

        // Récupérer nom/prénom depuis métadonnées ou utiliser email
        const nom = authUser.user.user_metadata?.nom || authUser.user.email?.split('@')[0] || 'Utilisateur';
        const prenom = authUser.user.user_metadata?.prenom || '';

        logger.log('[syncRoleEntities] Données professeur:', { email, nom, prenom, organisationId });

        const { data: prof, error: profError } = await supabase
          .from('professeurs')
          .insert({
            email,
            nom,
            prenom,
            organisation_id: organisationId,
            actif: true,
          })
          .select('id')
          .maybeSingle();

        if (profError || !prof) {
          logger.error('[syncRoleEntities] Erreur création professeur:', profError);
          return { success: false, error: `Erreur création professeur: ${profError?.message || 'Impossible de créer le professeur'}` };
        }

        logger.log('[syncRoleEntities] Professeur créé:', prof.id);

        // Lier le professeur au compte
        const { error: linkError } = await supabase
          .from('professeur_accounts')
          .update({ professeur_id: prof.id })
          .eq('id', accountId);

        if (linkError) {
          logger.error('[syncRoleEntities] Erreur liaison professeur:', linkError);
          return { success: false, error: `Erreur liaison professeur: ${linkError.message}` };
        }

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

        // 1. IMPORTANT : Retirer le lien dans professeur_accounts D'ABORD
        // pour éviter le CASCADE qui supprimerait le compte
        await supabase
          .from('professeur_accounts')
          .update({ professeur_id: null })
          .eq('id', accountId);

        logger.log('[syncRoleEntities] Lien professeur_id retiré du compte');

        // 2. Supprimer les affectations classes
        const { error: affectError } = await supabase
          .from('affectations_profs_classes')
          .delete()
          .eq('professeur_id', account.professeur_id);

        if (affectError) {
          logger.error('[syncRoleEntities] Erreur suppression affectations:', affectError);
        }

        // 3. Supprimer le professeur (maintenant safe, le lien est déjà retiré)
        const { error: profError } = await supabase
          .from('professeurs')
          .delete()
          .eq('id', account.professeur_id);

        if (profError) {
          logger.error('[syncRoleEntities] Erreur suppression professeur:', profError);
          return { success: false, error: `Erreur suppression professeur: ${profError.message}` };
        }

        logger.log('[syncRoleEntities] Professeur supprimé complètement');
        actions.professeurDeactivated = true;
      } else {
        logger.log('[syncRoleEntities] Pas de professeur_id à supprimer');
      }
    }

    if (removedRoles.includes('parent')) {
      // SUPPRIMER les liaisons parent-élèves complètement
      logger.log('[syncRoleEntities] Suppression liens parent-élèves pour:', accountId);

      const { error: linkError } = await supabase
        .from('parent_eleves')
        .delete()
        .eq('parent_account_id', accountId);

      if (linkError) {
        logger.error('[syncRoleEntities] Erreur suppression liens parent:', linkError);
      } else {
        logger.log('[syncRoleEntities] Liens parent-élèves supprimés');
      }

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
