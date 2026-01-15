'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'
import { Tables, TablesInsert, TablesUpdate } from '@/types/database.types'
import { logger } from '@/lib/utils/logger';

type ProfesseurAccount = Tables<'professeur_accounts'>
type Professeur = Tables<'professeurs'>

// Type pour les résultats d'action
export type ActionResult<T = unknown> = {
  success: boolean
  data?: T
  error?: string
}

// Types pour la création de comptes
export type CreateAccountData = {
  email: string
  password: string
  role: 'admin' | 'professeur' | 'parent'
  prenom?: string
  nom?: string
  telephone?: string
}

// Types pour la réponse
export type AccountWithDetails = ProfesseurAccount & {
  professeur?: Professeur | null
  auth_email?: string | null
  parent_metadata?: {
    nom?: string
    prenom?: string
    telephone?: string
  } | null
}

/**
 * Récupère tous les comptes utilisateurs (admin uniquement)
 */
export async function getAllAccounts(): Promise<{
  success: boolean
  data?: AccountWithDetails[]
  error?: string
}> {
  const supabase = await createClient()

  try {
    // Vérifier que l'utilisateur est admin
    const { data: currentUser } = await supabase.auth.getUser()
    if (!currentUser.user) {
      return { success: false, error: 'Non authentifié' }
    }

    const { data: accountData } = await supabase
      .from('professeur_accounts')
      .select('role, roles, active_role, organisation_id')
      .eq('user_id', currentUser.user.id)
      .maybeSingle()

    const account = accountData as { role: string; roles?: string[] | null; active_role?: string | null; organisation_id?: string | null } | null;

    const isAdminSystem =
      account?.role === 'admin' ||
      account?.roles?.includes('admin') ||
      account?.active_role === 'admin'

    if (!isAdminSystem) {
      return { success: false, error: 'Accès réservé aux admin' }
    }

    // Récupérer l'organisation du SuperAdmin connecté
    const currentOrgId = account?.organisation_id

    // Récupérer tous les comptes de la même organisation
    // Si organisation_id est NULL, le SuperAdmin voit TOUS les comptes (super-super-admin)
    logger.log('[getAllAccounts] Current user:', currentUser.user.email)
    logger.log('[getAllAccounts] Organisation ID:', currentOrgId)

    // Utiliser le client admin pour bypass RLS sur professeur_accounts
    const supabaseAdmin = createAdminClient()

    let query = supabaseAdmin
      .from('professeur_accounts')
      .select('*, professeur:professeurs(*)')
      .order('created_at', { ascending: false })

    if (currentOrgId) {
      logger.log('[getAllAccounts] Filtrage par organisation:', currentOrgId)
      query = query.eq('organisation_id', currentOrgId)
    } else {
      logger.log('[getAllAccounts] Aucun filtre organisation (super-super-admin)')
    }

    const { data: accounts, error } = await query

    logger.log('[getAllAccounts] Résultat query:')
    logger.log('  - Nombre de comptes:', accounts?.length || 0)
    logger.log('  - Erreur:', error?.message || 'aucune')

    if (error) throw error

    // Enrichir avec les user_metadata pour les parents
    const enrichedAccounts = await Promise.all(
      (accounts || []).map(async (account) => {
        const activeRole = account.active_role || account.roles?.[0] || account.role

        // Si c'est un parent, récupérer les métadonnées
        if (activeRole === 'parent' || account.roles?.includes('parent')) {
          try {
            const { data: userData } = await supabaseAdmin.auth.admin.getUserById(account.user_id)
            return {
              ...account,
              parent_metadata: {
                nom: userData?.user?.user_metadata?.nom || '',
                prenom: userData?.user?.user_metadata?.prenom || '',
                telephone: userData?.user?.user_metadata?.telephone || null,
              },
            }
          } catch (err) {
            logger.error('[getAllAccounts] Erreur récupération metadata:', err)
            return account
          }
        }

        return account
      })
    )

    return { success: true, data: enrichedAccounts as AccountWithDetails[] }
  } catch (error: any) {
    logger.error('[getAllAccounts] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Crée un nouveau compte utilisateur (admin uniquement)
 */
export async function createAccount(
  data: CreateAccountData
): Promise<{ success: boolean; error?: string; accountId?: string }> {
  const supabase = await createClient()

  try {
    // Vérifier que l'utilisateur est admin
    const { data: currentUser } = await supabase.auth.getUser()
    if (!currentUser.user) {
      return { success: false, error: 'Non authentifié' }
    }

    const { data: accountData } = await supabase
      .from('professeur_accounts')
      .select('role, roles, active_role, organisation_id')
      .eq('user_id', currentUser.user.id)
      .maybeSingle()

    const account = accountData as { role: string; roles?: string[] | null; active_role?: string | null; organisation_id?: string | null } | null;

    const isAdminSystem =
      account?.role === 'admin' ||
      account?.roles?.includes('admin') ||
      account?.active_role === 'admin'

    if (!isAdminSystem) {
      return { success: false, error: 'Accès réservé aux admin' }
    }

    // Créer l'utilisateur Supabase Auth (avec admin client)
    const supabaseAdmin = createAdminClient()

    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: {
        nom: data.nom,
        prenom: data.prenom,
      },
    })

    if (authError || !authData.user) {
      return { success: false, error: authError?.message || 'Erreur création auth' }
    }

    // Créer professeur_accounts avec le rôle
    const { data: newAccount, error: accountError } = await supabase
      .from('professeur_accounts')
      .insert({
        user_id: authData.user.id,
        roles: [data.role],
        role: data.role, // Pour compatibilité
        active_role: data.role,
        organisation_id: account?.organisation_id || undefined,
        actif: true,
      })
      .select('id')
      .maybeSingle()

    if (accountError || !newAccount) {
      // Rollback: supprimer auth.users
      await supabaseAdmin.auth.admin.deleteUser(authData.user.id)
      return { success: false, error: accountError?.message || 'Erreur lors de la création du compte' }
    }

    revalidatePath('/admin-system/comptes')
    return { success: true, accountId: newAccount.id }
  } catch (error: any) {
    logger.error('[createAccount] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Change le rôle d'un utilisateur (admin uniquement)
 */
export async function changeUserRole(
  accountId: string,
  newRole: 'admin' | 'professeur' | 'parent' | 'admin'
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  try {
    // Vérifier que l'utilisateur est admin
    const { data: currentUser } = await supabase.auth.getUser()
    if (!currentUser.user) {
      return { success: false, error: 'Non authentifié' }
    }

    const { data: accountData } = await supabase
      .from('professeur_accounts')
      .select('*')
      .eq('user_id', currentUser.user.id)
      .maybeSingle()

    const account = accountData as { role: string; id: string; organisation_id?: string | null } | null;

    if (account?.role !== 'admin') {
      return { success: false, error: 'Accès réservé aux admin' }
    }

    // Empêcher de modifier son propre compte
    if (accountId === account.id) {
      return { success: false, error: 'Impossible de modifier votre propre rôle' }
    }

    // Vérifier que le compte à modifier appartient à la même organisation
    const { data: targetAccountData } = await supabase
      .from('professeur_accounts')
      .select('organisation_id')
      .eq('id', accountId)
      .maybeSingle()

    const targetAccount = targetAccountData as { organisation_id?: string | null } | null

    // Si le SuperAdmin a une organisation, vérifier que le compte cible est dans la même org
    if (account.organisation_id && targetAccount?.organisation_id !== account.organisation_id) {
      return { success: false, error: 'Impossible de modifier un compte d\'une autre organisation' }
    }

    // Mettre à jour le rôle
    const { error } = await supabase
      .from('professeur_accounts')
      .update({ role: newRole })
      .eq('id', accountId)

    if (error) throw error

    revalidatePath('/admin-system/comptes')
    return { success: true }
  } catch (error: any) {
    logger.error('[changeUserRole] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Réinitialise le mot de passe d'un utilisateur (admin uniquement)
 */
export async function resetUserPassword(
  userId: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  try {
    // Vérifier que l'utilisateur est admin
    const { data: currentUser } = await supabase.auth.getUser()
    if (!currentUser.user) {
      return { success: false, error: 'Non authentifié' }
    }

    const { data: accountData } = await supabase
      .from('professeur_accounts')
      .select('role, roles, active_role, organisation_id')
      .eq('user_id', currentUser.user.id)
      .maybeSingle()

    const account = accountData as { role: string; roles?: string[] | null; active_role?: string | null; organisation_id?: string | null } | null;

    const isAdminSystem =
      account?.role === 'admin' ||
      account?.roles?.includes('admin') ||
      account?.active_role === 'admin'

    if (!isAdminSystem) {
      return { success: false, error: 'Accès réservé aux admin' }
    }

    // Réinitialiser le mot de passe (nécessite service role)
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3004'
    const response = await fetch(`${baseUrl}/api/admin-system/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, newPassword }),
    })

    const result = await response.json()

    if (!result.success) {
      return { success: false, error: result.error }
    }

    return { success: true }
  } catch (error: any) {
    logger.error('[resetUserPassword] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Désactive/réactive un compte utilisateur (admin uniquement)
 */
export async function toggleAccountStatus(
  accountId: string,
  actif: boolean
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  try {
    // Vérifier que l'utilisateur est admin
    const { data: currentUser } = await supabase.auth.getUser()
    if (!currentUser.user) {
      return { success: false, error: 'Non authentifié' }
    }

    const { data: accountData } = await supabase
      .from('professeur_accounts')
      .select('*')
      .eq('user_id', currentUser.user.id)
      .maybeSingle()

    const account = accountData as { role: string; id: string; organisation_id?: string | null } | null;

    if (account?.role !== 'admin') {
      return { success: false, error: 'Accès réservé aux admin' }
    }

    // Empêcher de désactiver son propre compte
    if (accountId === account.id && !actif) {
      return { success: false, error: 'Impossible de désactiver votre propre compte' }
    }

    // Vérifier que le compte appartient à la même organisation
    const { data: targetAccountData } = await supabase
      .from('professeur_accounts')
      .select('organisation_id')
      .eq('id', accountId)
      .maybeSingle()

    const targetAccount = targetAccountData as { organisation_id?: string | null } | null

    if (account.organisation_id && targetAccount?.organisation_id !== account.organisation_id) {
      return { success: false, error: 'Impossible de modifier un compte d\'une autre organisation' }
    }

    // Mettre à jour le statut
    const { error } = await (supabase.from('professeur_accounts') as any)
      .update({ actif, updated_at: new Date().toISOString() })
      .eq('id', accountId)

    if (error) throw error

    revalidatePath('/admin-system/comptes')
    return { success: true }
  } catch (error: any) {
    logger.error('[toggleAccountStatus] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Supprime définitivement un compte utilisateur (admin uniquement)
 */
export async function deleteAccount(
  accountId: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  try {
    // Vérifier que l'utilisateur est admin
    const { data: currentUser } = await supabase.auth.getUser()
    if (!currentUser.user) {
      return { success: false, error: 'Non authentifié' }
    }

    const { data: accountData } = await supabase
      .from('professeur_accounts')
      .select('*')
      .eq('user_id', currentUser.user.id)
      .maybeSingle()

    const account = accountData as { role: string; id: string; organisation_id?: string | null } | null;

    if (account?.role !== 'admin') {
      return { success: false, error: 'Accès réservé aux admin' }
    }

    // Empêcher de supprimer son propre compte
    if (accountId === account.id) {
      return { success: false, error: 'Impossible de supprimer votre propre compte' }
    }

    // Récupérer l'user_id du compte à supprimer
    const { data: targetAccountData } = await supabase
      .from('professeur_accounts')
      .select('user_id, organisation_id')
      .eq('id', accountId)
      .maybeSingle()

    const targetAccount = targetAccountData as { user_id: string; organisation_id?: string | null } | null

    if (!targetAccount) {
      return { success: false, error: 'Compte introuvable' }
    }

    // Vérifier que le compte appartient à la même organisation
    if (account.organisation_id && targetAccount.organisation_id !== account.organisation_id) {
      return { success: false, error: 'Impossible de supprimer un compte d\'une autre organisation' }
    }

    // ========================================
    // SUPPRESSION COMPLÈTE DU COMPTE
    // ========================================
    const userId = targetAccount.user_id
    logger.log('[deleteAccount] Début suppression complète pour user_id:', userId)

    // 1. Supprimer les affectations professeur-classe
    await supabase.from('affectations_profs_classes').delete().eq('professeur_id', userId)

    // 2. Supprimer le profil professeur (si existe)
    await supabase.from('professeurs').delete().eq('user_id', userId)

    // 3. Supprimer les liens parent-élève (récupérer d'abord l'account_id)
    const { data: accountToDelete } = await supabase
      .from('professeur_accounts')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle()

    if (accountToDelete) {
      await supabase.from('parent_eleves').delete().eq('parent_account_id', accountToDelete.id)
    }

    // 4. Supprimer le compte professeur_accounts
    const { error: professeurAccountError } = await supabase
      .from('professeur_accounts')
      .delete()
      .eq('user_id', userId)

    if (professeurAccountError) {
      logger.error('[deleteAccount] Erreur suppression professeur_account:', professeurAccountError)
      return { success: false, error: professeurAccountError.message }
    }

    // 6. Supprimer l'utilisateur auth avec le service role
    const { createClient: createSupabaseClient } = await import('@supabase/supabase-js')
    const supabaseAdmin = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    )

    const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(userId)

    if (authError) {
      logger.error('[deleteAccount] Erreur suppression auth:', authError)
      return { success: false, error: authError.message }
    }

    logger.log('[deleteAccount] ✅ Suppression complète réussie pour user_id:', userId)
    revalidatePath('/admin/parametres/comptes')
    return { success: true }
  } catch (error: any) {
    logger.error('[deleteAccount] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Récupérer un compte par son ID (admin uniquement)
 */
export async function getAccountById(accountId: string): Promise<{
  success: boolean
  data?: AccountWithDetails
  error?: string
}> {
  logger.log('[getAccountById] Called with accountId:', accountId, 'type:', typeof accountId)

  if (!accountId || accountId === 'undefined') {
    logger.error('[getAccountById] Invalid accountId received')
    return { success: false, error: 'ID de compte invalide' }
  }

  const supabase = await createClient()

  try {
    // Vérifier que l'utilisateur est admin
    const { data: currentUser } = await supabase.auth.getUser()
    if (!currentUser.user) {
      return { success: false, error: 'Non authentifié' }
    }

    const { data: accountData } = await supabase
      .from('professeur_accounts')
      .select('role, roles, active_role, organisation_id')
      .eq('user_id', currentUser.user.id)
      .maybeSingle()

    const account = accountData as { role: string; roles?: string[] | null; active_role?: string | null; organisation_id?: string | null } | null

    // Vérifier si admin via role OU roles array OU active_role
    const isAdminSystem =
      account?.role === 'admin' ||
      account?.roles?.includes('admin') ||
      account?.active_role === 'admin'

    if (!isAdminSystem) {
      logger.error('[getAccountById] Accès refusé - rôle:', account?.role, 'roles:', account?.roles, 'active_role:', account?.active_role)
      return { success: false, error: 'Accès réservé aux admin' }
    }

    // Récupérer l'organisation du SuperAdmin connecté
    const currentOrgId = account?.organisation_id

    // Récupérer le compte demandé avec filtre organisation
    let query = supabase
      .from('professeur_accounts')
      .select('*, professeur:professeurs(*)')
      .eq('id', accountId)

    // Si le SuperAdmin a une organisation, filtrer par celle-ci
    if (currentOrgId) {
      query = query.eq('organisation_id', currentOrgId)
    }

    const { data, error } = await query.maybeSingle()

    if (error) {
      logger.error('[getAccountById] Erreur Supabase:', JSON.stringify(error, null, 2))
      throw error
    }
    if (!data) {
      return { success: false, error: 'Compte non trouvé' }
    }

    // Récupérer l'email de connexion depuis auth.users avec service role
    let authEmail = null
    try {
      const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
      if (serviceRoleKey) {
        const { createClient: createAdminClient } = await import('@supabase/supabase-js')
        const adminClient = createAdminClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          serviceRoleKey,
          {
            auth: {
              autoRefreshToken: false,
              persistSession: false,
            },
          }
        )

        const { data: userData } = await adminClient.auth.admin.getUserById(data.user_id)
        authEmail = userData?.user?.email || null
      }
    } catch (err) {
      logger.error('[getAccountById] Erreur récupération email auth:', err)
    }

    return {
      success: true,
      data: {
        ...data,
        auth_email: authEmail
      } as AccountWithDetails
    }
  } catch (error: any) {
    logger.error('[getAccountById] Erreur complète:', error)
    return { success: false, error: error.message || 'Erreur lors de la récupération du compte' }
  }
}

/**
 * Modifier l'email de connexion d'un utilisateur (admin uniquement)
 */
export async function updateUserEmail(
  userId: string,
  newEmail: string
): Promise<ActionResult> {
  logger.log('[updateUserEmail] Called with userId:', userId, 'newEmail:', newEmail)

  const supabase = await createClient()

  try {
    // Vérifier que l'utilisateur est admin
    const { data: currentUser } = await supabase.auth.getUser()
    if (!currentUser.user) {
      return { success: false, error: 'Non authentifié' }
    }

    const { data: accountData } = await supabase
      .from('professeur_accounts')
      .select('role, roles, active_role')
      .eq('user_id', currentUser.user.id)
      .maybeSingle()

    const account = accountData as { role: string; roles?: string[] | null; active_role?: string | null } | null

    const isAdminSystem =
      account?.role === 'admin' ||
      account?.roles?.includes('admin') ||
      account?.active_role === 'admin'

    if (!isAdminSystem) {
      return { success: false, error: 'Accès réservé aux admin' }
    }

    // Mettre à jour l'email dans Supabase Auth avec service role
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!serviceRoleKey) {
      return { success: false, error: 'Service role key non configurée' }
    }

    const { createClient: createAdminClient } = await import('@supabase/supabase-js')
    const adminClient = createAdminClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    )

    const { error: updateError } = await adminClient.auth.admin.updateUserById(userId, {
      email: newEmail,
    })

    if (updateError) {
      logger.error('[updateUserEmail] Erreur mise à jour email:', updateError)
      return { success: false, error: updateError.message }
    }

    logger.log('[updateUserEmail] ✅ Email mis à jour avec succès')
    revalidatePath('/admin/parametres/comptes')
    return { success: true }
  } catch (error: any) {
    logger.error('[updateUserEmail] Erreur:', error)
    return { success: false, error: error.message }
  }
}
