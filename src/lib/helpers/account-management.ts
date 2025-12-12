'use server';

import { createClient } from '@/lib/supabase/server';
import { generateSecurePassword } from '@/lib/utils/password';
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
  const supabase = await createClient();

  // Chercher dans user_roles
  const { data: userRoles } = await (supabase as any)
    .from('user_roles')
    .select('user_id, role')
    .eq('email', email);

  if (!userRoles || userRoles.length === 0) {
    return { exists: false };
  }

  const userId = userRoles[0].user_id;
  const roles = userRoles.map((r: any) => r.role as Role);

  return { exists: true, userId, roles };
}

/**
 * Crée un compte Supabase Auth + ajoute le role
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
    const supabase = await createClient();
    const password = generateSecurePassword();

    // Créer le compte auth
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: metadata,
    });

    if (authError || !authData.user) {
      return { success: false, error: authError?.message || 'Erreur lors de la création du compte' };
    }

    // Ajouter le role dans user_roles
    const { error: roleError } = await (supabase as any)
      .from('user_roles')
      .insert({
        user_id: authData.user.id,
        email,
        role,
        organisation_id: organisationId,
      });

    if (roleError) {
      // Rollback: supprimer le compte auth créé
      await supabase.auth.admin.deleteUser(authData.user.id);
      return { success: false, error: `Erreur lors de l'ajout du rôle: ${roleError.message}` };
    }

    return { success: true, userId: authData.user.id, password };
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
    const supabase = await createClient();

    // Vérifier si le role existe déjà
    const { data: existing } = await (supabase as any)
      .from('user_roles')
      .select('id')
      .eq('user_id', userId)
      .eq('role', role)
      .maybeSingle();

    if (existing) {
      return { success: true }; // Role déjà existant
    }

    // Ajouter le nouveau role
    const { error } = await (supabase as any)
      .from('user_roles')
      .insert({
        user_id: userId,
        email,
        role,
        organisation_id: organisationId,
      });

    if (error) {
      return { success: false, error: error.message };
    }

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
  const supabase = await createClient();

  // Vérifier si compte existe
  const existing = await checkExistingAccount(email);

  if (!existing.exists) {
    // Créer nouveau compte
    const result = await createAccountWithRole(email, 'parent', organisationId, metadata);
    if (!result.success) {
      return { success: false, error: result.error };
    }

    // Créer entrée dans parent_accounts
    const { data: parentAccount, error: parentError } = await (supabase as any)
      .from('parent_accounts')
      .insert({
        user_id: result.userId!,
        email,
        nom: metadata.nom,
        prenom: metadata.prenom,
        organisation_id: organisationId,
      })
      .select('id')
      .single();

    if (parentError) {
      return { success: false, error: `Erreur création parent_account: ${parentError.message}` };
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

  // Compte existe - Vérifier si parent_account existe
  const { data: parentAccount } = await (supabase as any)
    .from('parent_accounts')
    .select('id')
    .eq('user_id', existing.userId!)
    .maybeSingle();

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

  // Créer parent_account
  const { data: newParentAccount, error: parentError } = await (supabase as any)
    .from('parent_accounts')
    .insert({
      user_id: existing.userId!,
      email,
      nom: metadata.nom,
      prenom: metadata.prenom,
      organisation_id: organisationId,
    })
    .select('id')
    .single();

  if (parentError) {
    return { success: false, error: `Erreur création parent_account: ${parentError.message}` };
  }

  return {
    success: true,
    userId: existing.userId,
    parentAccountId: newParentAccount.id,
    isNewAccount: false,
  };
}

/**
 * Met à jour l'email d'un compte (auth + user_roles + tables liées)
 */
export async function updateAccountEmail(
  userId: string,
  oldEmail: string,
  newEmail: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();

    // Vérifier si le nouvel email existe déjà
    const { data: existingUser } = await supabase.auth.admin.listUsers();
    const emailExists = existingUser?.users.some(
      u => u.email === newEmail && u.id !== userId
    );

    if (emailExists) {
      return { success: false, error: 'Cet email est déjà utilisé par un autre compte' };
    }

    // Mettre à jour email dans auth
    const { error: authError } = await supabase.auth.admin.updateUserById(userId, {
      email: newEmail,
    });

    if (authError) {
      return { success: false, error: authError.message };
    }

    // Mettre à jour dans user_roles
    const { error: rolesError } = await (supabase as any)
      .from('user_roles')
      .update({ email: newEmail })
      .eq('user_id', userId);

    if (rolesError) {
      return { success: false, error: rolesError.message };
    }

    // Mettre à jour dans parent_accounts si existe
    await (supabase as any)
      .from('parent_accounts')
      .update({ email: newEmail })
      .eq('user_id', userId);

    // Mettre à jour dans professeurs si existe
    await supabase
      .from('professeurs')
      .update({ email: newEmail })
      .eq('email', oldEmail);

    // Mettre à jour dans eleves (email_tuteur) si existe
    await supabase
      .from('eleves')
      .update({ email_tuteur: newEmail })
      .eq('email_tuteur', oldEmail);

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue',
    };
  }
}
