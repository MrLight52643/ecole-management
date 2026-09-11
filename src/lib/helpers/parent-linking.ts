'use server';

import { query, queryOne, execute } from '@/lib/db';
import { generateSecurePassword, hashPassword } from '@/lib/utils/password';
import { sendCredentialsEmail } from '@/lib/email/credentials';
import { logger } from '@/lib/utils/logger';

/**
 * Crée ou lie un compte parent (nouveau système avec professeur_accounts)
 * @param eleveId - Si fourni, crée automatiquement la liaison dans parent_eleves
 */
export async function createOrLinkParentAccountNew(
  email: string,
  organisationId: string,
  metadata: { nom: string; prenom: string },
  eleveId?: string
): Promise<{
  success: boolean;
  accountId?: string;
  userId?: string;
  password?: string;
  isNewAccount?: boolean;
  error?: string;
}> {
  try {
    // Normaliser l'email (insensible à la casse)
    const normalizedEmail = email.toLowerCase().trim();

    // 1. Vérifier si l'email existe déjà dans users
    const existingUser = await queryOne<{ id: string; email: string }>(
      'SELECT id, email FROM users WHERE LOWER(email) = $1',
      [normalizedEmail]
    );

    if (existingUser) {
      // Compte auth existe
      // Vérifier si professeur_accounts existe
      const account = await queryOne<{ id: string; roles: string[] | null }>(
        'SELECT id, roles FROM professeur_accounts WHERE user_id = $1',
        [existingUser.id]
      );

      if (account) {
        // Compte professeur_accounts existe
        const currentRoles = account.roles || [];

        // Ajouter "parent" si pas déjà présent
        if (!currentRoles.includes('parent')) {
          const newRoles = [...currentRoles, 'parent'];

          await execute(
            'UPDATE professeur_accounts SET roles = $1, updated_at = NOW() WHERE id = $2',
            [newRoles, account.id]
          );
        }

        // Créer la liaison parent-élève si eleveId fourni
        if (eleveId && account.id) {
          // Vérifier si la liaison existe déjà
          const existingLink = await queryOne<{ id: string; actif: boolean }>(
            'SELECT id, actif FROM parent_eleves WHERE parent_account_id = $1 AND eleve_id = $2',
            [account.id, eleveId]
          );

          if (!existingLink) {
            await execute(
              `INSERT INTO parent_eleves (parent_account_id, eleve_id, organisation_id, actif)
               VALUES ($1, $2, $3, true)`,
              [account.id, eleveId, organisationId]
            );
            logger.log(`✅ Liaison parent-élève créée (compte existant, eleve: ${eleveId}, account: ${account.id})`);
          } else if (!existingLink.actif) {
            await execute(
              'UPDATE parent_eleves SET actif = true, updated_at = NOW() WHERE id = $1',
              [existingLink.id]
            );
            logger.log(`✅ Liaison parent-élève réactivée (eleve: ${eleveId}, account: ${account.id})`);
          } else {
            logger.log(`ℹ️  Liaison parent-élève existe déjà (compte existant, eleve: ${eleveId}, account: ${account.id})`);
          }
        }

        return {
          success: true,
          accountId: account.id,
          userId: existingUser.id,
          isNewAccount: false,
        };
      } else {
        // Auth existe mais pas de professeur_accounts → créer
        const newAccount = await queryOne<{ id: string }>(
          `INSERT INTO professeur_accounts (user_id, roles, role, active_role, organisation_id, actif)
           VALUES ($1, $2, 'parent', 'parent', $3, true)
           RETURNING id`,
          [existingUser.id, ['parent'], organisationId]
        );

        if (!newAccount) {
          return { success: false, error: 'Impossible de créer le compte professeur' };
        }

        // Créer la liaison parent-élève si eleveId fourni
        if (eleveId && newAccount.id) {
          await execute(
            `INSERT INTO parent_eleves (parent_account_id, eleve_id, organisation_id, actif)
             VALUES ($1, $2, $3, true)`,
            [newAccount.id, eleveId, organisationId]
          );
          logger.log(`✅ Liaison parent-élève créée (account nouveau, eleve: ${eleveId}, account: ${newAccount.id})`);
        }

        return {
          success: true,
          accountId: newAccount.id,
          userId: existingUser.id,
          isNewAccount: false,
        };
      }
    }

    // 2. Aucun compte n'existe → créer tout
    const password = generateSecurePassword();
    const passwordHash = await hashPassword(password);

    // Créer compte users
    const newUser = await queryOne<{ id: string }>(
      `INSERT INTO users (email, password_hash)
       VALUES ($1, $2)
       RETURNING id`,
      [normalizedEmail, passwordHash]
    );

    if (!newUser) {
      return { success: false, error: 'Erreur création utilisateur' };
    }

    // Créer professeur_accounts avec rôle parent
    const newAccount = await queryOne<{ id: string }>(
      `INSERT INTO professeur_accounts (user_id, roles, role, active_role, organisation_id, actif)
       VALUES ($1, $2, 'parent', 'parent', $3, true)
       RETURNING id`,
      [newUser.id, ['parent'], organisationId]
    );

    if (!newAccount) {
      // Rollback: supprimer compte auth
      await execute('DELETE FROM users WHERE id = $1', [newUser.id]);
      return { success: false, error: 'Impossible de créer le compte professeur' };
    }

    // Envoyer email avec identifiants
    await sendCredentialsEmail({
      to: normalizedEmail,
      nom: metadata.nom,
      prenom: metadata.prenom,
      email: normalizedEmail,
      password,
      role: 'parent',
    });

    // Créer la liaison parent-élève si eleveId fourni
    if (eleveId && newAccount.id) {
      await execute(
        `INSERT INTO parent_eleves (parent_account_id, eleve_id, organisation_id, actif)
         VALUES ($1, $2, $3, true)`,
        [newAccount.id, eleveId, organisationId]
      );
      logger.log(`✅ Liaison parent-élève créée automatiquement (eleve: ${eleveId}, account: ${newAccount.id})`);
    }

    return {
      success: true,
      accountId: newAccount.id,
      userId: newUser.id,
      password,
      isNewAccount: true,
    };
  } catch (error) {
    logger.error('[createOrLinkParentAccountNew] Erreur:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue',
    };
  }
}
