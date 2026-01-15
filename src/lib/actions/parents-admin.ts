'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { logger } from '@/lib/utils/logger';

/**
 * Récupère tous les comptes parents avec leurs informations
 */
export async function getAllParents(): Promise<{
  success: boolean
  parents?: any[]
  error?: string
}> {
  try {
    const supabase = await createClient()

    // Récupérer tous les comptes avec role 'parent'
    const { data: accounts, error: accountsError } = await supabase
      .from('professeur_accounts')
      .select(`
        id,
        user_id,
        role,
        actif,
        created_at,
        updated_at,
        accepte_prise_en_charge
      `)
      .contains('roles', ['parent'])
      .order('created_at', { ascending: false })

    if (accountsError) {
      logger.error('[getAllParents] Erreur récupération comptes:', accountsError)
      return { success: false, error: accountsError.message }
    }

    // Pour chaque compte, récupérer l'email depuis auth.users
    const parentsWithDetails = await Promise.all(
      accounts.map(async (account) => {
        const acc = account as any;
        // Récupérer l'email depuis auth
        const { data: { user }, error: userError } = await supabase.auth.admin.getUserById(
          acc.user_id
        )

        // Récupérer le nombre d'enfants affectés
        const { count: nombreEnfants } = await supabase
          .from('parent_eleves')
          .select('*', { count: 'exact', head: true })
          .eq('parent_account_id', acc.id)
          .eq('actif', true)

        return {
          ...acc,
          email: user?.email || 'Email non disponible',
          nombre_enfants: nombreEnfants || 0,
        }
      })
    )

    return { success: true, parents: parentsWithDetails }
  } catch (error: any) {
    logger.error('[getAllParents] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Récupère les détails d'un compte parent spécifique
 */
export async function getParentDetails(parentAccountId: string): Promise<{
  success: boolean
  parent?: any
  error?: string
}> {
  try {
    const supabase = await createClient()

    // Récupérer le compte
    const { data: account, error: accountError } = await supabase
      .from('professeur_accounts')
      .select('*')
      .eq('id', parentAccountId)
      .maybeSingle()

    if (accountError) {
      logger.error('[getParentDetails] Erreur récupération compte:', accountError)
      return { success: false, error: accountError.message }
    }

    const acc = account as any;
    // Récupérer l'email
    const { data: { user }, error: userError } = await supabase.auth.admin.getUserById(
      acc.user_id
    )

    // Récupérer les enfants affectés
    const { data: enfants, error: enfantsError } = await supabase
      .from('parent_eleves')
      .select(`
        id,
        eleve_id,
        relation,
        contact_principal,
        actif,
        created_at,
        eleve:eleves!eleve_id (
          id,
          nom,
          prenom,
          date_naissance,
          classe_id,
          actif,
          classe:classes!classe_id (
            id,
            nom
          )
        )
      `)
      .eq('parent_account_id', parentAccountId)
      .order('created_at', { ascending: false })

    if (enfantsError) {
      logger.error('[getParentDetails] Erreur récupération enfants:', enfantsError)
    }

    return {
      success: true,
      parent: {
        ...acc,
        email: user?.email || 'Email non disponible',
        enfants: enfants || [],
      },
    }
  } catch (error: any) {
    logger.error('[getParentDetails] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Met à jour l'email d'un compte parent
 */
export async function updateParentEmail(
  parentAccountId: string,
  newEmail: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient()

    // Vérifier que l'utilisateur est admin
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return { success: false, error: 'Non authentifié' }
    }

    const { data: account } = await supabase
      .from('professeur_accounts')
      .select('role')
      .eq('user_id', user.id)
      .maybeSingle()

    const acc1 = account as any;
    if (acc1?.role !== 'admin' && !acc1?.role?.includes('admin')) {
      return { success: false, error: 'Permission refusée' }
    }

    // Récupérer le user_id du parent
    const { data: parentAccount } = await supabase
      .from('professeur_accounts')
      .select('user_id')
      .eq('id', parentAccountId)
      .maybeSingle()

    const parentAcc = parentAccount as any;
    if (!parentAcc) {
      return { success: false, error: 'Compte parent introuvable' }
    }

    // Mettre à jour l'email via l'API Admin
    const { error: updateError } = await supabase.auth.admin.updateUserById(
      parentAcc.user_id,
      { email: newEmail }
    )

    if (updateError) {
      logger.error('[updateParentEmail] Erreur mise à jour email:', updateError)
      return { success: false, error: updateError.message }
    }

    // Mettre à jour updated_at dans professeur_accounts
    await (supabase
      .from('professeur_accounts') as any)
      .update({ updated_at: new Date().toISOString() })
      .eq('id', parentAccountId)

    revalidatePath('/admin/parents')
    revalidatePath(`/admin/parents/${parentAccountId}`)

    return { success: true }
  } catch (error: any) {
    logger.error('[updateParentEmail] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Réinitialise le mot de passe d'un compte parent
 */
export async function resetParentPassword(
  parentAccountId: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient()

    // Vérifier que l'utilisateur est admin
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return { success: false, error: 'Non authentifié' }
    }

    const { data: account } = await supabase
      .from('professeur_accounts')
      .select('role')
      .eq('user_id', user.id)
      .maybeSingle()

    const acc1 = account as any;
    if (acc1?.role !== 'admin' && !acc1?.role?.includes('admin')) {
      return { success: false, error: 'Permission refusée' }
    }

    // Récupérer le user_id du parent
    const { data: parentAccount } = await supabase
      .from('professeur_accounts')
      .select('user_id')
      .eq('id', parentAccountId)
      .maybeSingle()

    const parentAcc2 = parentAccount as any;
    if (!parentAcc2) {
      return { success: false, error: 'Compte parent introuvable' }
    }

    // Mettre à jour le mot de passe via l'API Admin
    const { error: updateError } = await supabase.auth.admin.updateUserById(
      parentAcc2.user_id,
      { password: newPassword }
    )

    if (updateError) {
      logger.error('[resetParentPassword] Erreur mise à jour password:', updateError)
      return { success: false, error: updateError.message }
    }

    revalidatePath('/admin/parents')
    revalidatePath(`/admin/parents/${parentAccountId}`)

    return { success: true }
  } catch (error: any) {
    logger.error('[resetParentPassword] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Ajoute un élève à un compte parent
 */
export async function addEnfantToParent(
  parentAccountId: string,
  eleveId: string,
  relation: string,
  contactPrincipal: boolean = false
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient()

    // Vérifier que l'élève n'est pas déjà affecté à ce parent
    const { data: existing } = await supabase
      .from('parent_eleves')
      .select('id')
      .eq('parent_account_id', parentAccountId)
      .eq('eleve_id', eleveId)
      .eq('actif', true)
      .maybeSingle()

    if (existing) {
      return { success: false, error: 'Cet élève est déjà affecté à ce parent' }
    }

    // Ajouter la relation
    const { error: insertError } = await (supabase
      .from('parent_eleves') as any)
      .insert({
        parent_account_id: parentAccountId,
        eleve_id: eleveId,
        relation,
        contact_principal: contactPrincipal,
        actif: true,
      })

    if (insertError) {
      logger.error('[addEnfantToParent] Erreur insertion:', insertError)
      return { success: false, error: insertError.message }
    }

    revalidatePath('/admin/parents')
    revalidatePath(`/admin/parents/${parentAccountId}`)

    return { success: true }
  } catch (error: any) {
    logger.error('[addEnfantToParent] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Retire un élève d'un compte parent (désactive la relation)
 */
export async function removeEnfantFromParent(
  relationId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient()

    // Désactiver la relation au lieu de la supprimer
    const { error: updateError } = await (supabase
      .from('parent_eleves') as any)
      .update({ actif: false })
      .eq('id', relationId)

    if (updateError) {
      logger.error('[removeEnfantFromParent] Erreur mise à jour:', updateError)
      return { success: false, error: updateError.message }
    }

    revalidatePath('/admin/parents')

    return { success: true }
  } catch (error: any) {
    logger.error('[removeEnfantFromParent] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Met à jour les informations d'une relation parent-élève
 */
export async function updateParentEleveRelation(
  relationId: string,
  data: {
    relation?: string
    contact_principal?: boolean
  }
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient()

    const { error: updateError } = await (supabase
      .from('parent_eleves') as any)
      .update(data)
      .eq('id', relationId)

    if (updateError) {
      logger.error('[updateParentEleveRelation] Erreur mise à jour:', updateError)
      return { success: false, error: updateError.message }
    }

    revalidatePath('/admin/parents')

    return { success: true }
  } catch (error: any) {
    logger.error('[updateParentEleveRelation] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Toggle le statut actif d'un compte parent
 */
export async function toggleParentStatus(
  parentAccountId: string
): Promise<{ success: boolean; newStatus?: boolean; error?: string }> {
  try {
    const supabase = await createClient()

    // Récupérer le statut actuel
    const { data: account } = await supabase
      .from('professeur_accounts')
      .select('actif')
      .eq('id', parentAccountId)
      .maybeSingle()

    const acc3 = account as any;
    if (!acc3) {
      return { success: false, error: 'Compte parent introuvable' }
    }

    const newStatus = !acc3.actif

    // Mettre à jour le statut
    const { error: updateError } = await (supabase
      .from('professeur_accounts') as any)
      .update({ actif: newStatus, updated_at: new Date().toISOString() })
      .eq('id', parentAccountId)

    if (updateError) {
      logger.error('[toggleParentStatus] Erreur mise à jour:', updateError)
      return { success: false, error: updateError.message }
    }

    revalidatePath('/admin/parents')
    revalidatePath(`/admin/parents/${parentAccountId}`)

    return { success: true, newStatus }
  } catch (error: any) {
    logger.error('[toggleParentStatus] Erreur:', error)
    return { success: false, error: error.message }
  }
}
