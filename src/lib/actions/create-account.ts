'use server';

import { query, queryOne, execute, transaction } from '@/lib/db';
import { generateSecurePassword, hashPassword } from '@/lib/utils/password';
import { sendCredentialsEmail } from '@/lib/email/credentials';
import { syncRoleEntities, type RoleSyncResult } from '@/lib/helpers/role-sync';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';
import { logger } from '@/lib/utils/logger';
import { randomUUID } from 'crypto';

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
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    // Vérifier que l'email n'existe pas déjà
    const existingUser = await queryOne<{ id: string }>(
      'SELECT id FROM users WHERE email = $1',
      [data.email.toLowerCase()]
    );

    if (existingUser) {
      return { success: false, error: 'Un compte avec cet email existe déjà' };
    }

    // Générer mot de passe et le hasher
    const password = generateSecurePassword();
    const hashedPassword = await hashPassword(password);

    // Créer le compte dans une transaction
    const result = await transaction(async (client) => {
      // Créer l'utilisateur dans la table users
      const userId = randomUUID();
      await client.query(
        `INSERT INTO users (id, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
         VALUES ($1, $2, $3, NOW(), $4, NOW(), NOW())`,
        [
          userId,
          data.email.toLowerCase(),
          hashedPassword,
          JSON.stringify({ nom: data.nom, prenom: data.prenom }),
        ]
      );

      // Créer professeur_accounts avec rôles
      const accountResult = await client.query(
        `INSERT INTO professeur_accounts (user_id, roles, role, active_role, organisation_id, actif)
         VALUES ($1, $2, $3, $4, $5, true)
         RETURNING id`,
        [userId, data.roles, data.roles[0], data.roles[0], organisationId]
      );

      const newAccount = accountResult.rows[0];
      if (!newAccount) {
        throw new Error('Échec de la création du compte');
      }

      return { userId, accountId: newAccount.id };
    });

    // Synchroniser les entités liées (professeurs, etc.)
    const syncResult = await syncRoleEntities(result.accountId, data.roles, organisationId);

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
      accountId: result.accountId,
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
