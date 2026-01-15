'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateSecurePassword } from '@/lib/utils/password';
import { sendCredentialsEmail } from '@/lib/email/credentials';
import { syncRoleEntities, type RoleSyncResult } from '@/lib/helpers/role-sync';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';
import { logger } from '@/lib/utils/logger';

type UserRole = 'admin' | 'professeur' | 'parent';

export type CreateAccountResult = {
  success: boolean;
  error?: string;
  accountId?: string;
  syncActions?: RoleSyncResult['actions'];
};

export type CreateAccountData = {
  email: string;
  nom: string;
  prenom: string;
  roles: UserRole[];
};

/**
 * Crée un nouveau compte utilisateur avec rôles
 */
export async function createNewAccount(data: CreateAccountData): Promise<CreateAccountResult> {
  try {
    const supabase = await createClient();
    const supabaseAdmin = createAdminClient();
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    // Vérifier que l'email n'existe pas déjà
    const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
    const emailExists = existingUsers?.users.some(u => u.email === data.email);

    if (emailExists) {
      return { success: false, error: 'Un compte avec cet email existe déjà' };
    }

    // Générer mot de passe
    const password = generateSecurePassword();

    // Créer compte auth.users (avec client admin)
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password,
      email_confirm: true,
      user_metadata: {
        nom: data.nom,
        prenom: data.prenom,
      },
    });

    if (authError || !authData.user) {
      return { success: false, error: authError?.message || 'Erreur création auth' };
    }

    // Créer professeur_accounts avec rôles
    const { data: newAccount, error: accountError } = await supabase
      .from('professeur_accounts')
      .insert({
        user_id: authData.user.id,
        roles: data.roles,
        role: data.roles[0], // Pour compatibilité
        active_role: data.roles[0],
        organisation_id: organisationId,
        actif: true,
      })
      .select('id')
      .maybeSingle();

    if (accountError) {
      // Rollback: supprimer auth.users (avec client admin)
      await supabaseAdmin.auth.admin.deleteUser(authData.user.id);
      return { success: false, error: accountError.message };
    }

    if (!newAccount) {
      // Rollback: supprimer auth.users (avec client admin)
      await supabaseAdmin.auth.admin.deleteUser(authData.user.id);
      return { success: false, error: 'Échec de la création du compte' };
    }

    // Synchroniser les entités liées (professeurs, etc.)
    const syncResult = await syncRoleEntities(newAccount.id, data.roles, organisationId);

    if (!syncResult.success) {
      logger.error('[createNewAccount] Sync warning:', syncResult.error);
    }

    // Envoyer email avec identifiants (rôle principal)
    await sendCredentialsEmail({
      to: data.email,
      nom: data.nom,
      prenom: data.prenom,
      email: data.email,
      password,
      role: data.roles[0],
    });

    return {
      success: true,
      accountId: newAccount.id,
      syncActions: syncResult.actions,
    };
  } catch (error) {
    logger.error('[createNewAccount] Erreur:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue',
    };
  }
}
