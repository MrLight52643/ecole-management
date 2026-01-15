'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'
import { logger } from '@/lib/utils/logger';

/**
 * Récupère les informations du profil utilisateur
 */
export async function getUserProfile(): Promise<{
  success: boolean
  data?: {
    email: string
    role: string
    professeur?: {
      nom: string
      prenom: string
      telephone: string | null
      email: string
    } | null
    parent?: {
      nom: string
      prenom: string
      telephone: string | null
    } | null
  }
  error?: string
}> {
  const supabase = await createClient()

  try {
    // Récupérer l'utilisateur connecté
    logger.log('[getUserProfile] 1. Récupération utilisateur...')
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    logger.log('[getUserProfile] User:', user?.email, 'Error:', userError?.message)

    if (userError || !user) {
      logger.log('[getUserProfile] ❌ Non authentifié')
      return { success: false, error: 'Non authentifié' }
    }

    // Récupérer le compte professeur_accounts
    logger.log('[getUserProfile] 2. Récupération compte pour user_id:', user.id)
    const { data: account, error: accountError } = await supabase
      .from('professeur_accounts')
      .select('role, roles, active_role, professeur_id')
      .eq('user_id', user.id)
      .maybeSingle()

    logger.log('[getUserProfile] Account:', account, 'Error:', accountError?.message)

    if (accountError || !account) {
      logger.log('[getUserProfile] ❌ Compte introuvable')
      return { success: false, error: 'Compte introuvable' }
    }

    // Déterminer le rôle actif
    const activeRole = account.active_role || account.roles?.[0] || account.role
    logger.log('[getUserProfile] 3. Rôle actif:', activeRole, 'professeur_id:', account.professeur_id)

    // Si professeur, récupérer ses données métier
    let professeurData = null
    if (activeRole === 'professeur' || account.roles?.includes('professeur')) {
      logger.log('[getUserProfile] 4. Utilisateur est professeur')

      if (account.professeur_id) {
        logger.log('[getUserProfile] 5a. Récupération fiche professeur:', account.professeur_id)
        const { data: professeur } = await supabase
          .from('professeurs')
          .select('nom, prenom, telephone, email')
          .eq('id', account.professeur_id)
          .maybeSingle()

        logger.log('[getUserProfile] Professeur trouvé:', professeur)
        professeurData = professeur
      } else {
        logger.log('[getUserProfile] 5b. Fallback user_metadata')
        // Compte professeur sans fiche professeur liée
        // Utiliser les métadonnées utilisateur comme fallback
        professeurData = {
          nom: user.user_metadata?.nom || '',
          prenom: user.user_metadata?.prenom || '',
          telephone: user.user_metadata?.telephone || null,
          email: user.email!,
        }
        logger.log('[getUserProfile] professeurData fallback:', professeurData)
      }
    }

    // Si parent, récupérer les données depuis user_metadata
    let parentData = null
    if (activeRole === 'parent' || account.roles?.includes('parent')) {
      parentData = {
        nom: user.user_metadata?.nom || '',
        prenom: user.user_metadata?.prenom || '',
        telephone: user.user_metadata?.telephone || null,
      }
    }

    const result = {
      success: true,
      data: {
        email: user.email!,
        role: activeRole,
        professeur: professeurData,
        parent: parentData,
      },
    }

    logger.log('[getUserProfile] ✅ Résultat final:', {
      email: user.email,
      role: activeRole,
      hasProfesseur: !!professeurData,
      hasParent: !!parentData,
    })

    return result
  } catch (error: any) {
    logger.error('[getUserProfile] ❌ Exception:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Modifie le mot de passe de l'utilisateur
 */
export async function updatePassword(data: {
  currentPassword: string
  newPassword: string
}): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  try {
    // Récupérer l'utilisateur connecté
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      return { success: false, error: 'Non authentifié' }
    }

    // Vérifier le mot de passe actuel en essayant de se connecter
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: user.email!,
      password: data.currentPassword,
    })

    if (signInError) {
      return { success: false, error: 'Mot de passe actuel incorrect' }
    }

    // Mettre à jour le mot de passe
    const { error: updateError } = await supabase.auth.updateUser({
      password: data.newPassword,
    })

    if (updateError) {
      return { success: false, error: updateError.message }
    }

    return { success: true }
  } catch (error: any) {
    logger.error('[updatePassword] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Modifie les informations du professeur (nom, prénom, téléphone)
 */
export async function updateProfesseurProfile(data: {
  nom: string
  prenom: string
  telephone: string
}): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  try {
    // Récupérer l'utilisateur connecté
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      return { success: false, error: 'Non authentifié' }
    }

    // Récupérer le compte professeur_accounts
    const { data: account, error: accountError } = await supabase
      .from('professeur_accounts')
      .select('professeur_id')
      .eq('user_id', user.id)
      .maybeSingle()

    if (accountError || !account || !account.professeur_id) {
      return { success: false, error: 'Compte professeur introuvable' }
    }

    // Mettre à jour les données du professeur
    const { error: updateError } = await supabase
      .from('professeurs')
      .update({
        nom: data.nom,
        prenom: data.prenom,
        telephone: data.telephone || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', account.professeur_id)

    if (updateError) {
      return { success: false, error: updateError.message }
    }

    // Revalider les pages concernées
    revalidatePath('/prof/parametres')
    revalidatePath('/prof/dashboard')

    return { success: true }
  } catch (error: any) {
    logger.error('[updateProfesseurProfile] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Modifie les informations du parent (nom, prénom, téléphone)
 */
export async function updateParentProfile(data: {
  nom: string
  prenom: string
  telephone: string
}): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  try {
    // Récupérer l'utilisateur connecté
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      return { success: false, error: 'Non authentifié' }
    }

    // Vérifier que c'est bien un parent
    const { data: account } = await supabase
      .from('professeur_accounts')
      .select('roles, role, active_role')
      .eq('user_id', user.id)
      .maybeSingle()

    const activeRole = account?.active_role || account?.roles?.[0] || account?.role

    if (activeRole !== 'parent' && !account?.roles?.includes('parent')) {
      return { success: false, error: 'Cette action est réservée aux parents' }
    }

    // Mettre à jour les user_metadata
    const { error: updateError } = await supabase.auth.updateUser({
      data: {
        nom: data.nom,
        prenom: data.prenom,
        telephone: data.telephone || null,
      },
    })

    if (updateError) {
      return { success: false, error: updateError.message }
    }

    // Revalider les pages concernées
    revalidatePath('/parent/parametres')
    revalidatePath('/parent/dashboard')

    return { success: true }
  } catch (error: any) {
    logger.error('[updateParentProfile] Erreur:', error)
    return { success: false, error: error.message }
  }
}
