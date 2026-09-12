'use server';

import { query, queryOne, execute, transaction } from '@/lib/db';
import { generateSecurePassword, hashPassword } from '@/lib/utils/password';
import { sendCredentialsEmail } from '@/lib/email/credentials';

type Role = 'admin' | 'professeur' | 'parent';

/**
 * Vérifie si un email existe déjà et retourne les infos du compte
 */
export async function checkExistingAccount(email: string): Promise<{
  exists: boolean;
  userId?: string;
  roles?: Role[];
}> {
  // Chercher dans la table users
  const user = await queryOne<{ id: string }>(
    'SELECT id FROM users WHERE email = $1',
    [email.toLowerCase()]
  );

  if (!user) {
    return { exists: false };
  }

  // Récupérer les rôles depuis professeur_accounts
  const account = await queryOne<{ roles: string[] | null }>(
    'SELECT roles FROM professeur_accounts WHERE user_id = $1',
    [user.id]
  );

  const roles = (account?.roles || []) as Role[];

  return { exists: true, userId: user.id, roles };
}

/**
 * Crée un compte utilisateur + ajoute le role
 */
export async function createAccountWithRole(
  email: string,
  role: Role,
  organisationId: string,
  metadata?: {
    nom?: string;
    prenom?: string;
  }
): Promise<{ success: boolean; userId?: string; password?: string; error?: string }> {
  try {
    const password = generateSecurePassword();
    const passwordHash = await hashPassword(password);

    const result = await transaction(async (client) => {
      // Créer l'utilisateur
      const userResult = await client.query(
        `INSERT INTO users (email, password_hash, email_verified)
         VALUES ($1, $2, NOW())
         RETURNING id`,
        [email.toLowerCase(), passwordHash]
      );

      const userId = userResult.rows[0]?.id;

      if (!userId) {
        throw new Error('Erreur lors de la création de l\'utilisateur');
      }

      // Créer l'entrée dans professeur_accounts avec le rôle
      await client.query(
        `INSERT INTO professeur_accounts (user_id, roles, role, active_role, organisation_id, actif)
         VALUES ($1, $2, $3, $4, $5, true)`,
        [userId, [role], role, role, organisationId]
      );

      return { userId };
    });

    return { success: true, userId: result.userId, password };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue',
    };
  }
}

/**
 * Ajoute un role à un compte existant
 */
export async function addRoleToAccount(
  userId: string,
  email: string,
  role: Role,
  organisationId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    // Vérifier si le compte professeur_accounts existe
    const account = await queryOne<{ id: string; roles: string[] | null }>(
      'SELECT id, roles FROM professeur_accounts WHERE user_id = $1',
      [userId]
    );

    if (!account) {
      // Créer le compte professeur_accounts
      await execute(
        `INSERT INTO professeur_accounts (user_id, roles, role, active_role, organisation_id, actif)
         VALUES ($1, $2, $3, $4, $5, true)`,
        [userId, [role], role, role, organisationId]
      );
      return { success: true };
    }

    // Vérifier si le rôle existe déjà
    const existingRoles = account.roles || [];
    if (existingRoles.includes(role)) {
      return { success: true }; // Role déjà existant
    }

    // Ajouter le nouveau rôle
    const newRoles = [...existingRoles, role];
    await execute(
      'UPDATE professeur_accounts SET roles = $1, updated_at = NOW() WHERE id = $2',
      [newRoles, account.id]
    );

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue',
    };
  }
}

/**
 * Crée ou lie un compte professeur
 */
export async function createOrLinkProfesseurAccount(
  email: string,
  organisationId: string,
  metadata: { nom: string; prenom: string }
): Promise<{
  success: boolean;
  userId?: string;
  password?: string;
  isNewAccount?: boolean;
  error?: string;
}> {
  // Vérifier si compte existe
  const existing = await checkExistingAccount(email);

  if (!existing.exists) {
    // Créer nouveau compte
    const result = await createAccountWithRole(email, 'professeur', organisationId, metadata);
    if (!result.success) {
      return { success: false, error: result.error };
    }

    // Envoyer email avec identifiants
    await sendCredentialsEmail({
      to: email,
      nom: metadata.nom,
      prenom: metadata.prenom,
      email,
      password: result.password!,
      role: 'professeur',
    });

    return {
      success: true,
      userId: result.userId,
      password: result.password,
      isNewAccount: true,
    };
  }

  // Compte existe
  if (existing.roles?.includes('professeur')) {
    return { success: false, error: 'Un professeur avec cet email existe déjà' };
  }

  // Ajouter role professeur au compte existant
  const result = await addRoleToAccount(existing.userId!, email, 'professeur', organisationId);
  if (!result.success) {
    return { success: false, error: result.error };
  }

  return {
    success: true,
    userId: existing.userId,
    isNewAccount: false,
  };
}

/**
 * Crée ou lie un compte parent
 */
export async function createOrLinkParentAccount(
  email: string,
  organisationId: string,
  metadata: { nom: string; prenom: string }
): Promise<{
  success: boolean;
  userId?: string;
  password?: string;
  isNewAccount?: boolean;
  parentAccountId?: string;
  error?: string;
}> {
  // Vérifier si compte existe
  const existing = await checkExistingAccount(email);

  if (!existing.exists) {
    // Créer nouveau compte
    const result = await createAccountWithRole(email, 'parent', organisationId, metadata);
    if (!result.success) {
      return { success: false, error: result.error };
    }

    // Récupérer l'ID du professeur_account créé
    const parentAccount = await queryOne<{ id: string }>(
      'SELECT id FROM professeur_accounts WHERE user_id = $1',
      [result.userId!]
    );

    if (!parentAccount) {
      return { success: false, error: 'Erreur récupération professeur_account' };
    }

    // Envoyer email avec identifiants
    await sendCredentialsEmail({
      to: email,
      nom: metadata.nom,
      prenom: metadata.prenom,
      email,
      password: result.password!,
      role: 'parent',
    });

    return {
      success: true,
      userId: result.userId,
      password: result.password,
      parentAccountId: parentAccount.id,
      isNewAccount: true,
    };
  }

  // Compte existe - Vérifier si professeur_account existe
  const parentAccount = await queryOne<{ id: string }>(
    'SELECT id FROM professeur_accounts WHERE user_id = $1',
    [existing.userId!]
  );

  if (parentAccount) {
    // Parent account existe déjà
    return {
      success: true,
      userId: existing.userId,
      parentAccountId: parentAccount.id,
      isNewAccount: false,
    };
  }

  // Ajouter role parent si pas déjà présent
  if (!existing.roles?.includes('parent')) {
    const roleResult = await addRoleToAccount(existing.userId!, email, 'parent', organisationId);
    if (!roleResult.success) {
      return { success: false, error: roleResult.error };
    }
  }

  // Récupérer l'ID du professeur_account
  const newParentAccount = await queryOne<{ id: string }>(
    'SELECT id FROM professeur_accounts WHERE user_id = $1',
    [existing.userId!]
  );

  if (!newParentAccount) {
    return { success: false, error: 'Erreur récupération professeur_account' };
  }

  return {
    success: true,
    userId: existing.userId,
    parentAccountId: newParentAccount.id,
    isNewAccount: false,
  };
}

/**
 * Met à jour l'email d'un compte (users + tables liées)
 */
export async function updateAccountEmail(
  userId: string,
  oldEmail: string,
  newEmail: string
): Promise<{ success: boolean; error?: string }> {
  try {
    // Vérifier si le nouvel email existe déjà
    const existingUser = await queryOne<{ id: string }>(
      'SELECT id FROM users WHERE LOWER(email) = $1 AND id != $2',
      [newEmail.toLowerCase(), userId]
    );

    if (existingUser) {
      return { success: false, error: 'Cet email est déjà utilisé par un autre compte' };
    }

    // Mettre à jour email dans users
    await execute('UPDATE users SET email = $1 WHERE id = $2', [newEmail.toLowerCase(), userId]);

    // Mettre à jour dans professeurs si existe
    await execute(
      'UPDATE professeurs SET email = $1 WHERE LOWER(email) = $2',
      [newEmail.toLowerCase(), oldEmail.toLowerCase()]
    );

    // Mettre à jour dans eleves (email_tuteur) si existe
    await execute(
      'UPDATE eleves SET email_tuteur = $1 WHERE LOWER(email_tuteur) = $2',
      [newEmail.toLowerCase(), oldEmail.toLowerCase()]
    );

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue',
    };
  }
}
