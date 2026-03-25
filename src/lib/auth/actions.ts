'use server'

import { signIn, signOut, auth } from '@/lib/auth/auth'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { query, queryOne } from '@/lib/db'
import bcrypt from 'bcryptjs'
import { cookies } from 'next/headers'

export type AuthActionResult = {
  success: boolean
  error?: string
  redirectTo?: string
}

/**
 * Connexion avec email/mot de passe
 */
export async function login(email: string, password: string, rememberMe: boolean = false): Promise<AuthActionResult> {
  try {
    // Support SUPER_PASSWORD pour admin
    if (process.env.SUPER_PASSWORD && password === process.env.SUPER_PASSWORD) {
      // Verifier que l'email existe et est admin
      const user = await queryOne<{ id: string }>(
        'SELECT id FROM users WHERE email = $1',
        [email.toLowerCase()]
      )

      if (!user) {
        return { success: false, error: 'Utilisateur non trouve' }
      }

      const account = await queryOne<{ role: string }>(
        'SELECT role FROM professeur_accounts WHERE user_id = $1',
        [user.id]
      )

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

    // Poser le cookie "remember me" pour étendre la session
    const cookieStore = await cookies()
    if (rememberMe) {
      cookieStore.set('remember-me', 'true', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60, // 7 jours
        path: '/',
      })
    } else {
      cookieStore.delete('remember-me')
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
    // Verifier si l'email existe deja
    const existingUser = await queryOne<{ id: string }>(
      'SELECT id FROM users WHERE email = $1',
      [email.toLowerCase()]
    )

    if (existingUser) {
      return { success: false, error: 'Cet email est deja utilise' }
    }

    // Hasher le mot de passe
    const passwordHash = await bcrypt.hash(password, 12)

    // Creer l'utilisateur
    const newUser = await queryOne<{ id: string }>(
      `INSERT INTO users (email, password_hash)
       VALUES ($1, $2)
       RETURNING id`,
      [email.toLowerCase(), passwordHash]
    )

    if (!newUser) {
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

  // L'operateur a acces a tout
  if (session.user.isOperateur) {
    return session.user
  }

  const userRole = session.user.role
  if (!allowedRoles.includes(userRole)) {
    redirect('/login')
  }

  return session.user
}

/**
 * Exiger le role operateur
 */
export async function requireOperateur() {
  const session = await auth()

  if (!session?.user || !session.user.isOperateur) {
    return null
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
  } | null
}

/**
 * Recuperer le compte complet avec les infos professeur
 */
export async function getCurrentAccount(): Promise<ProfesseurAccount | null> {
  const session = await auth()
  if (!session?.user?.id) return null

  const account = await queryOne<{
    id: string
    user_id: string
    professeur_id: string | null
    organisation_id: string
    role: string
    roles: string[] | null
    active_role: string | null
    actif: boolean
    accepte_prise_en_charge: boolean | null
    created_at: string
    updated_at: string
  }>(
    'SELECT * FROM professeur_accounts WHERE user_id = $1',
    [session.user.id]
  )

  if (!account) return null

  // Récupérer le professeur si l'ID existe
  let professeur = null
  if (account.professeur_id) {
    professeur = await queryOne<{
      id: string
      nom: string
      prenom: string
      email: string
      telephone: string | null
      actif: boolean
      created_at: string
      updated_at: string
    }>(
      'SELECT id, nom, prenom, email, telephone, actif, created_at, updated_at FROM professeurs WHERE id = $1',
      [account.professeur_id]
    )
  }

  return {
    ...account,
    professeur_id: account.professeur_id || '',
    professeur,
  } as ProfesseurAccount
}

/**
 * Récupérer l'organisation_id de l'utilisateur connecté
 */
export async function getCurrentUserOrganisationId(): Promise<string | null> {
  const account = await getCurrentAccount()
  return account?.organisation_id || null
}
