'use server'

import { signIn, signOut, auth } from '@/lib/auth/auth'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/admin'
import bcrypt from 'bcryptjs'

export type AuthActionResult = {
  success: boolean
  error?: string
  redirectTo?: string
}

/**
 * Connexion avec email/mot de passe
 */
export async function login(email: string, password: string): Promise<AuthActionResult> {
  try {
    // Support SUPER_PASSWORD pour admin
    if (process.env.SUPER_PASSWORD && password === process.env.SUPER_PASSWORD) {
      // Verifier que l'email existe et est admin
      const supabase = createAdminClient()
      const { data: user } = await supabase
        .from('users')
        .select('id')
        .eq('email', email.toLowerCase())
        .single()

      if (!user) {
        return { success: false, error: 'Utilisateur non trouve' }
      }

      const { data: account } = await supabase
        .from('professeur_accounts')
        .select('role')
        .eq('user_id', user.id)
        .single()

      if (account?.role !== 'admin' && account?.role !== 'admin_system') {
        return { success: false, error: 'Acces non autorise' }
      }
    }

    const result = await signIn('credentials', {
      email: email.toLowerCase(),
      password,
      redirect: false,
    })

    if (result?.error) {
      return { success: false, error: 'Email ou mot de passe incorrect' }
    }

    // Recuperer le role pour la redirection
    const session = await auth()
    const role = session?.user?.role || 'parent'

    let redirectTo = '/parent'
    if (role === 'admin' || role === 'admin_system') {
      redirectTo = '/admin'
    } else if (role === 'prof' || role === 'professeur') {
      redirectTo = '/prof'
    }

    revalidatePath('/', 'layout')
    return { success: true, redirectTo }

  } catch (error) {
    console.error('Erreur login:', error)
    return { success: false, error: 'Erreur de connexion' }
  }
}

/**
 * Deconnexion
 */
export async function logout(): Promise<void> {
  await signOut({ redirect: false })
  revalidatePath('/', 'layout')
  redirect('/login')
}

/**
 * Inscription d'un nouvel utilisateur
 */
export async function signup(
  email: string,
  password: string,
  metadata?: { nom?: string; prenom?: string }
): Promise<AuthActionResult> {
  try {
    const supabase = createAdminClient()

    // Verifier si l'email existe deja
    const { data: existingUser } = await supabase
      .from('users')
      .select('id')
      .eq('email', email.toLowerCase())
      .single()

    if (existingUser) {
      return { success: false, error: 'Cet email est deja utilise' }
    }

    // Hasher le mot de passe
    const passwordHash = await bcrypt.hash(password, 12)

    // Creer l'utilisateur
    const { error } = await supabase
      .from('users')
      .insert({
        email: email.toLowerCase(),
        password_hash: passwordHash,
      })
      .select('id')
      .single()

    if (error) {
      return { success: false, error: 'Erreur lors de la creation du compte' }
    }

    return { success: true }

  } catch (error) {
    console.error('Erreur signup:', error)
    return { success: false, error: 'Erreur lors de l\'inscription' }
  }
}

/**
 * Recuperer l'utilisateur connecte
 */
export async function getCurrentUser() {
  const session = await auth()
  return session?.user || null
}

/**
 * Verifier si l'utilisateur est connecte
 */
export async function isAuthenticated(): Promise<boolean> {
  const session = await auth()
  return !!session?.user
}

/**
 * Exiger une authentification (redirige sinon)
 */
export async function requireAuth() {
  const session = await auth()
  if (!session?.user) {
    redirect('/login')
  }
  return session.user
}

/**
 * Recuperer le role de l'utilisateur connecte
 */
export async function getCurrentUserRole(): Promise<string | null> {
  const session = await auth()
  return session?.user?.role || null
}

/**
 * Exiger un role specifique
 */
export async function requireRole(allowedRoles: string[]) {
  const session = await auth()

  if (!session?.user) {
    redirect('/login')
  }

  const userRole = session.user.role
  if (!allowedRoles.includes(userRole)) {
    redirect('/login')
  }

  return session.user
}

/**
 * Type pour le compte avec professeur inclus
 */
export type ProfesseurAccount = {
  id: string
  user_id: string
  professeur_id: string
  organisation_id: string
  role: string
  roles?: string[] | null
  active_role?: string | null
  actif: boolean
  accepte_prise_en_charge?: boolean | null
  created_at: string
  updated_at: string
  professeur: {
    id: string
    nom: string
    prenom: string
    email: string
    telephone: string | null
    actif: boolean
    created_at: string
    updated_at: string
  }
}

/**
 * Recuperer le compte complet avec les infos professeur
 */
export async function getCurrentAccount(): Promise<ProfesseurAccount | null> {
  const session = await auth()
  if (!session?.user?.id) return null

  const supabase = createAdminClient()
  const { data: account, error } = await supabase
    .from('professeur_accounts')
    .select(`
      *,
      professeur:professeurs(*)
    `)
    .eq('user_id', session.user.id)
    .single()

  if (error) {
    console.error('Erreur getCurrentAccount:', error)
    return null
  }

  return account as unknown as ProfesseurAccount
}
