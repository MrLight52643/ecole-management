'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateSecurePassword } from '@/lib/utils/password';
import { sendCredentialsEmail } from '@/lib/email/credentials';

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
    const supabase = await createClient();
    const supabaseAdmin = createAdminClient();

    // 1. Vérifier si l'email existe déjà dans auth.users (avec client admin)
    const { data: users } = await supabaseAdmin.auth.admin.listUsers();
    const existingUser = users?.users.find(u => u.email === email);

    if (existingUser) {
      // Compte auth existe
      // Vérifier si professeur_accounts existe
      const { data: account } = await supabase
        .from('professeur_accounts')
        .select('id, roles')
        .eq('user_id', existingUser.id)
        .single();

      if (account) {
        // Compte professeur_accounts existe
        const currentRoles = (account.roles as string[]) || [];

        // Ajouter "parent" si pas déjà présent
        if (!currentRoles.includes('parent')) {
          const newRoles = [...currentRoles, 'parent'];

          await supabase
            .from('professeur_accounts')
            .update({
              roles: newRoles,
              updated_at: new Date().toISOString()
            })
            .eq('id', account.id);
        }

        // Créer la liaison parent-élève si eleveId fourni
        if (eleveId && account.id) {
          const { error: liaisonError } = await supabase
            .from('parent_eleves')
            .insert({
              parent_account_id: account.id,
              eleve_id: eleveId,
              organisation_id: organisationId,
              actif: true,
            });

          if (liaisonError) {
            console.error('[createOrLinkParentAccountNew] Erreur liaison parent-élève:', liaisonError);
          } else {
            console.log(`✅ Liaison parent-élève créée (compte existant, eleve: ${eleveId}, account: ${account.id})`);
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
        const { data: newAccount, error: accountError } = await supabase
          .from('professeur_accounts')
          .insert({
            user_id: existingUser.id,
            roles: ['parent'],
            role: 'parent', // Pour compatibilité
            active_role: 'parent',
            organisation_id: organisationId,
            actif: true,
          })
          .select('id')
          .single();

        if (accountError) {
          return { success: false, error: accountError.message };
        }

        // Créer la liaison parent-élève si eleveId fourni
        if (eleveId && newAccount.id) {
          const { error: liaisonError } = await supabase
            .from('parent_eleves')
            .insert({
              parent_account_id: newAccount.id,
              eleve_id: eleveId,
              organisation_id: organisationId,
              actif: true,
            });

          if (liaisonError) {
            console.error('[createOrLinkParentAccountNew] Erreur liaison parent-élève:', liaisonError);
          } else {
            console.log(`✅ Liaison parent-élève créée (account nouveau, eleve: ${eleveId}, account: ${newAccount.id})`);
          }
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

    // Créer compte auth (avec client admin)
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: metadata,
    });

    if (authError || !authData.user) {
      return { success: false, error: authError?.message || 'Erreur création auth' };
    }

    // Créer professeur_accounts avec rôle parent
    const { data: newAccount, error: accountError } = await supabase
      .from('professeur_accounts')
      .insert({
        user_id: authData.user.id,
        roles: ['parent'],
        role: 'parent',
        active_role: 'parent',
        organisation_id: organisationId,
        actif: true,
      })
      .select('id')
      .single();

    if (accountError) {
      // Rollback: supprimer compte auth (avec client admin)
      await supabaseAdmin.auth.admin.deleteUser(authData.user.id);
      return { success: false, error: accountError.message };
    }

    // Envoyer email avec identifiants
    await sendCredentialsEmail({
      to: email,
      nom: metadata.nom,
      prenom: metadata.prenom,
      email,
      password,
      role: 'parent',
    });

    // Créer la liaison parent-élève si eleveId fourni
    if (eleveId && newAccount.id) {
      const { error: liaisonError } = await supabase
        .from('parent_eleves')
        .insert({
          parent_account_id: newAccount.id,
          eleve_id: eleveId,
          organisation_id: organisationId,
          actif: true,
        });

      if (liaisonError) {
        console.error('[createOrLinkParentAccountNew] Erreur liaison parent-élève:', liaisonError);
        // Ne pas bloquer si la liaison échoue (l'admin pourra la créer manuellement)
      } else {
        console.log(`✅ Liaison parent-élève créée automatiquement (eleve: ${eleveId}, account: ${newAccount.id})`);
      }
    }

    return {
      success: true,
      accountId: newAccount.id,
      userId: authData.user.id,
      password,
      isNewAccount: true,
    };
  } catch (error) {
    console.error('[createOrLinkParentAccountNew] Erreur:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue',
    };
  }
}
