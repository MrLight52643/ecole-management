'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { Tables, TablesInsert } from '@/types/database.types'

type ProfesseurAccount = Tables<'professeur_accounts'>
type Professeur = Tables<'professeurs'>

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
}

/**
 * Récupère tous les comptes utilisateurs (admin_system uniquement)
 */
export async function getAllAccounts(): Promise<{
  success: boolean
  data?: AccountWithDetails[]
  error?: string
}> {
  const supabase = await createClient()

  try {
    // Vérifier que l'utilisateur est admin_system
    const { data: currentUser } = await supabase.auth.getUser()
    if (!currentUser.user) {
      return { success: false, error: 'Non authentifié' }
    }

    const { data: accountData } = await supabase
      .from('professeur_accounts')
      .select('*')
      .eq('user_id', currentUser.user.id)
      .single()

    if (accountData?.role !== 'admin_system') {
      return { success: false, error: 'Accès réservé aux admin_system' }
    }

    // Récupérer tous les comptes avec leurs détails professeur si applicable
    const { data: accounts, error } = await supabase
      .from('professeur_accounts')
      .select('*, professeur:professeurs(*)')
      .order('created_at', { ascending: false })

    if (error) throw error

    return { success: true, data: accounts as AccountWithDetails[] }
  } catch (error: any) {
    console.error('[getAllAccounts] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Crée un nouveau compte utilisateur (admin_system uniquement)
 */
export async function createAccount(
  data: CreateAccountData
): Promise<{ success: boolean; error?: string; accountId?: string }> {
  const supabase = await createClient()

  try {
    // Vérifier que l'utilisateur est admin_system
    const { data: currentUser } = await supabase.auth.getUser()
    if (!currentUser.user) {
      return { success: false, error: 'Non authentifié' }
    }

    const { data: accountData } = await supabase
      .from('professeur_accounts')
      .select('*')
      .eq('user_id', currentUser.user.id)
      .single()

    if (accountData?.role !== 'admin_system') {
      return { success: false, error: 'Accès réservé aux admin_system' }
    }

    // Créer l'utilisateur Supabase Auth (nécessite service role)
    // Note: Cette partie nécessite un endpoint API avec le service role client
    const response = await fetch('/api/admin-system/create-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })

    const result = await response.json()

    if (!result.success) {
      return { success: false, error: result.error }
    }

    revalidatePath('/admin-system/comptes')
    return { success: true, accountId: result.accountId }
  } catch (error: any) {
    console.error('[createAccount] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Change le rôle d'un utilisateur (admin_system uniquement)
 */
export async function changeUserRole(
  accountId: string,
  newRole: 'admin' | 'professeur' | 'parent' | 'admin_system'
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  try {
    // Vérifier que l'utilisateur est admin_system
    const { data: currentUser } = await supabase.auth.getUser()
    if (!currentUser.user) {
      return { success: false, error: 'Non authentifié' }
    }

    const { data: accountData } = await supabase
      .from('professeur_accounts')
      .select('*')
      .eq('user_id', currentUser.user.id)
      .single()

    if (accountData?.role !== 'admin_system') {
      return { success: false, error: 'Accès réservé aux admin_system' }
    }

    // Empêcher de modifier son propre compte
    if (accountId === accountData.id) {
      return { success: false, error: 'Impossible de modifier votre propre rôle' }
    }

    // Mettre à jour le rôle
    const { error } = await supabase
      .from('professeur_accounts')
      .update({ role: newRole, updated_at: new Date().toISOString() })
      .eq('id', accountId)

    if (error) throw error

    revalidatePath('/admin-system/comptes')
    return { success: true }
  } catch (error: any) {
    console.error('[changeUserRole] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Réinitialise le mot de passe d'un utilisateur (admin_system uniquement)
 */
export async function resetUserPassword(
  userId: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  try {
    // Vérifier que l'utilisateur est admin_system
    const { data: currentUser } = await supabase.auth.getUser()
    if (!currentUser.user) {
      return { success: false, error: 'Non authentifié' }
    }

    const { data: accountData } = await supabase
      .from('professeur_accounts')
      .select('*')
      .eq('user_id', currentUser.user.id)
      .single()

    if (accountData?.role !== 'admin_system') {
      return { success: false, error: 'Accès réservé aux admin_system' }
    }

    // Réinitialiser le mot de passe (nécessite service role)
    const response = await fetch('/api/admin-system/reset-password', {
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
    console.error('[resetUserPassword] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Désactive/réactive un compte utilisateur (admin_system uniquement)
 */
export async function toggleAccountStatus(
  accountId: string,
  actif: boolean
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  try {
    // Vérifier que l'utilisateur est admin_system
    const { data: currentUser } = await supabase.auth.getUser()
    if (!currentUser.user) {
      return { success: false, error: 'Non authentifié' }
    }

    const { data: accountData } = await supabase
      .from('professeur_accounts')
      .select('*')
      .eq('user_id', currentUser.user.id)
      .single()

    if (accountData?.role !== 'admin_system') {
      return { success: false, error: 'Accès réservé aux admin_system' }
    }

    // Empêcher de désactiver son propre compte
    if (accountId === accountData.id && !actif) {
      return { success: false, error: 'Impossible de désactiver votre propre compte' }
    }

    // Mettre à jour le statut
    const { error } = await supabase
      .from('professeur_accounts')
      .update({ actif, updated_at: new Date().toISOString() })
      .eq('id', accountId)

    if (error) throw error

    revalidatePath('/admin-system/comptes')
    return { success: true }
  } catch (error: any) {
    console.error('[toggleAccountStatus] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Supprime définitivement un compte utilisateur (admin_system uniquement)
 */
export async function deleteAccount(
  accountId: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  try {
    // Vérifier que l'utilisateur est admin_system
    const { data: currentUser } = await supabase.auth.getUser()
    if (!currentUser.user) {
      return { success: false, error: 'Non authentifié' }
    }

    const { data: accountData } = await supabase
      .from('professeur_accounts')
      .select('*')
      .eq('user_id', currentUser.user.id)
      .single()

    if (accountData?.role !== 'admin_system') {
      return { success: false, error: 'Accès réservé aux admin_system' }
    }

    // Empêcher de supprimer son propre compte
    if (accountId === accountData.id) {
      return { success: false, error: 'Impossible de supprimer votre propre compte' }
    }

    // Récupérer l'user_id du compte à supprimer
    const { data: targetAccount } = await supabase
      .from('professeur_accounts')
      .select('user_id')
      .eq('id', accountId)
      .single()

    if (!targetAccount) {
      return { success: false, error: 'Compte introuvable' }
    }

    // Supprimer l'utilisateur (nécessite service role)
    const response = await fetch('/api/admin-system/delete-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: targetAccount.user_id }),
    })

    const result = await response.json()

    if (!result.success) {
      return { success: false, error: result.error }
    }

    revalidatePath('/admin-system/comptes')
    return { success: true }
  } catch (error: any) {
    console.error('[deleteAccount] Erreur:', error)
    return { success: false, error: error.message }
  }
}
