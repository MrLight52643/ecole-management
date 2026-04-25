# Plan de Migration Supabase Auth → NextAuth.js

## Contexte

Migration complète de l'authentification Supabase vers NextAuth.js pour une indépendance totale de Supabase.

**Date :** 2026-01-23
**Projet :** ecole-management
**Stack cible :** NextAuth.js v5 + PostgreSQL local + bcryptjs

---

## Vue d'ensemble des tâches

| Tâche | Description | Fichiers | Temps estimé | Dépendances |
|-------|-------------|----------|--------------|-------------|
| **T1** | Setup NextAuth + Config de base | 5 fichiers | 30 min | Aucune |
| **T2** | Créer table users + script migration | 3 fichiers | 20 min | T1 |
| **T3** | Migrer middleware auth | 2 fichiers | 20 min | T1 |
| **T4** | Migrer Server Actions auth | 4 fichiers | 45 min | T1, T2 |
| **T5** | Migrer API routes admin | 10 fichiers | 60 min | T1, T2 |
| **T6** | Désactiver RLS + migrer hooks client | 3 fichiers + SQL | 30 min | T1 |

---

##  Répartition pour parallélisation

```
┌─────────────────────────────────────────────────────────────────┐
│  SESSION 1 (principale)  │  SESSION 2        │  SESSION 3       │
├──────────────────────────┼───────────────────┼──────────────────┤
│  T1: Setup NextAuth      │  (attendre T1)    │  (attendre T1)   │
│         ↓                │         ↓         │         ↓        │
│  T2: Table users         │  T3: Middleware   │  T6: RLS+Hooks   │
│         ↓                │         ↓         │                  │
│  T4: Server Actions      │  T5: API routes   │                  │
└──────────────────────────┴───────────────────┴──────────────────┘
```

---

# TÂCHE 1 : Setup NextAuth + Configuration de base

## Objectif
Installer et configurer NextAuth.js avec CredentialsProvider pour l'authentification par email/mot de passe.

## Dépendances npm à installer

```bash
npm install next-auth@beta @auth/core bcryptjs
npm install -D @types/bcryptjs
```

## Fichiers à créer

### 1.1 - `src/app/api/auth/[...nextauth]/route.ts`

```typescript
import { handlers } from "@/lib/auth/auth"

export const { GET, POST } = handlers
```

### 1.2 - `src/lib/auth/auth.ts`

```typescript
import NextAuth from "next-auth"
import { authConfig } from "./auth.config"

export const {
  handlers,
  auth,
  signIn,
  signOut,
} = NextAuth(authConfig)
```

### 1.3 - `src/lib/auth/auth.config.ts`

```typescript
import type { NextAuthConfig } from "next-auth"
import Credentials from "next-auth/providers/credentials"
import bcrypt from "bcryptjs"
import { createAdminClient } from "@/lib/supabase/admin"

export const authConfig: NextAuthConfig = {
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null
        }

        const email = credentials.email as string
        const password = credentials.password as string

        // Récupérer l'utilisateur depuis la table users
        const supabase = createAdminClient()
        const { data: user, error } = await supabase
          .from('users')
          .select('id, email, password_hash')
          .eq('email', email.toLowerCase())
          .single()

        if (error || !user) {
          return null
        }

        // Vérifier le mot de passe
        const isValid = await bcrypt.compare(password, user.password_hash)
        if (!isValid) {
          return null
        }

        // Récupérer le rôle depuis professeur_accounts
        const { data: account } = await supabase
          .from('professeur_accounts')
          .select('id, role, roles, active_role, professeur_id')
          .eq('user_id', user.id)
          .single()

        return {
          id: user.id,
          email: user.email,
          role: account?.active_role || account?.role || 'parent',
          roles: account?.roles || [],
          accountId: account?.id,
          professeurId: account?.professeur_id,
        }
      }
    })
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.role = user.role
        token.roles = user.roles
        token.accountId = user.accountId
        token.professeurId = user.professeurId
      }
      return token
    },
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id as string
        session.user.role = token.role as string
        session.user.roles = token.roles as string[]
        session.user.accountId = token.accountId as string
        session.user.professeurId = token.professeurId as string
      }
      return session
    },
  },
  pages: {
    signIn: '/login',
    error: '/login',
  },
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 jours
  },
  secret: process.env.NEXTAUTH_SECRET,
}
```

### 1.4 - `src/types/next-auth.d.ts`

```typescript
import { DefaultSession, DefaultUser } from "next-auth"
import { JWT, DefaultJWT } from "next-auth/jwt"

declare module "next-auth" {
  interface Session {
    user: {
      id: string
      email: string
      role: string
      roles: string[]
      accountId?: string
      professeurId?: string
    } & DefaultSession["user"]
  }

  interface User extends DefaultUser {
    id: string
    role: string
    roles: string[]
    accountId?: string
    professeurId?: string
  }
}

declare module "next-auth/jwt" {
  interface JWT extends DefaultJWT {
    id: string
    role: string
    roles: string[]
    accountId?: string
    professeurId?: string
  }
}
```

### 1.5 - Variables d'environnement à ajouter

Ajouter dans `.env.local` et `.env` :

```env
NEXTAUTH_SECRET=générer_avec_openssl_rand_base64_32
NEXTAUTH_URL=http://localhost:3004
```

## Validation T1

- [ ] `npm install` réussit
- [ ] Les fichiers sont créés
- [ ] Pas d'erreurs TypeScript
- [ ] Route `/api/auth/providers` répond

---

# TÂCHE 2 : Créer table users + script migration

## Objectif
Créer une table `users` locale pour stocker les credentials et migrer les utilisateurs existants de Supabase.

## Fichiers à créer

### 2.1 - SQL : Créer la table users

Exécuter sur le VPS dans PostgreSQL :

```sql
-- Table users pour NextAuth
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  email_verified TIMESTAMP,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index pour recherche par email
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- Trigger pour updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
```

### 2.2 - `scripts/migrate-users-from-supabase.ts`

```typescript
/**
 * Script de migration des utilisateurs Supabase vers la table users locale
 *
 * Usage: npx ts-node scripts/migrate-users-from-supabase.ts
 */

import { createClient } from '@supabase/supabase-js'
import bcrypt from 'bcryptjs'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false }
})

async function migrateUsers() {
  console.log('Début de la migration des utilisateurs...')

  // 1. Récupérer tous les utilisateurs de Supabase Auth
  const { data: authUsers, error: authError } = await supabase.auth.admin.listUsers()

  if (authError) {
    console.error('Erreur récupération users:', authError)
    return
  }

  console.log(`${authUsers.users.length} utilisateurs trouvés`)

  // 2. Pour chaque utilisateur, créer une entrée dans la table users
  for (const authUser of authUsers.users) {
    // Générer un mot de passe temporaire hashé
    // Les utilisateurs devront réinitialiser leur mot de passe
    const tempPassword = 'TemporaryPassword123!'
    const passwordHash = await bcrypt.hash(tempPassword, 12)

    const { error: insertError } = await supabase
      .from('users')
      .upsert({
        id: authUser.id, // Garder le même UUID
        email: authUser.email?.toLowerCase(),
        password_hash: passwordHash,
        email_verified: authUser.email_confirmed_at,
        created_at: authUser.created_at,
      }, {
        onConflict: 'id'
      })

    if (insertError) {
      console.error(`Erreur pour ${authUser.email}:`, insertError)
    } else {
      console.log(`✓ Migré: ${authUser.email}`)
    }
  }

  console.log('Migration terminée!')
  console.log('IMPORTANT: Les utilisateurs doivent réinitialiser leur mot de passe.')
}

migrateUsers()
```

### 2.3 - Ajouter le type dans `src/types/database.types.ts`

Ajouter manuellement :

```typescript
// Dans l'interface Database > public > Tables, ajouter :
users: {
  Row: {
    id: string
    email: string
    password_hash: string
    email_verified: string | null
    created_at: string
    updated_at: string
  }
  Insert: {
    id?: string
    email: string
    password_hash: string
    email_verified?: string | null
    created_at?: string
    updated_at?: string
  }
  Update: {
    id?: string
    email?: string
    password_hash?: string
    email_verified?: string | null
    created_at?: string
    updated_at?: string
  }
}
```

## Validation T2

- [ ] Table `users` créée dans PostgreSQL
- [ ] Script de migration exécuté
- [ ] Tous les utilisateurs migrés avec succès
- [ ] Type ajouté dans database.types.ts

---

# TÂCHE 3 : Migrer le middleware

## Objectif
Remplacer la vérification Supabase par NextAuth dans le middleware Next.js.

## Fichiers à modifier

### 3.1 - `middleware.ts` (racine du projet)

**Avant :**
```typescript
import { updateSession } from '@/lib/supabase/middleware'

export async function middleware(request: NextRequest) {
  return await updateSession(request)
}
```

**Après :**
```typescript
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'

// Routes publiques (pas besoin d'auth)
const publicRoutes = [
  '/login',
  '/inscription',
  '/api/auth',
  '/api/health',
  '/offline',
  '/_next',
  '/favicon.ico',
  '/manifest.json',
  '/sw.js',
]

// Routes par rôle
const roleRoutes: Record<string, string[]> = {
  admin: ['/admin'],
  prof: ['/prof'],
  parent: ['/parent'],
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Routes publiques : laisser passer
  if (publicRoutes.some(route => pathname.startsWith(route))) {
    return NextResponse.next()
  }

  // Vérifier le token JWT
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET
  })

  // Pas de token = rediriger vers login
  if (!token) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('callbackUrl', pathname)
    return NextResponse.redirect(loginUrl)
  }

  // Vérifier les permissions par rôle
  const userRole = token.role as string

  // Route admin : vérifier rôle admin
  if (pathname.startsWith('/admin') && userRole !== 'admin' && userRole !== 'admin_system') {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  // Route prof : vérifier rôle prof ou admin
  if (pathname.startsWith('/prof') && !['prof', 'professeur', 'admin', 'admin_system'].includes(userRole)) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  // Route parent : vérifier rôle parent ou admin
  if (pathname.startsWith('/parent') && !['parent', 'admin', 'admin_system'].includes(userRole)) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  // Redirection racine selon rôle
  if (pathname === '/') {
    if (userRole === 'admin' || userRole === 'admin_system') {
      return NextResponse.redirect(new URL('/admin', request.url))
    } else if (userRole === 'prof' || userRole === 'professeur') {
      return NextResponse.redirect(new URL('/prof', request.url))
    } else if (userRole === 'parent') {
      return NextResponse.redirect(new URL('/parent', request.url))
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
```

### 3.2 - Supprimer `src/lib/supabase/middleware.ts`

Ce fichier n'est plus nécessaire. Le supprimer ou le renommer en `.backup`.

## Validation T3

- [ ] Middleware modifié
- [ ] Routes publiques accessibles sans auth
- [ ] Routes protégées redirigent vers /login
- [ ] Redirection par rôle fonctionne

---

# TÂCHE 4 : Migrer Server Actions auth

## Objectif
Remplacer toutes les fonctions d'authentification Supabase par NextAuth.

## Fichiers à modifier

### 4.1 - `src/lib/auth/actions.ts`

**Remplacer entièrement par :**

```typescript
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
      // Vérifier que l'email existe et est admin
      const supabase = createAdminClient()
      const { data: account } = await supabase
        .from('professeur_accounts')
        .select('role, user_id')
        .eq('user_id', (
          await supabase.from('users').select('id').eq('email', email.toLowerCase()).single()
        ).data?.id)
        .single()

      if (account?.role !== 'admin' && account?.role !== 'admin_system') {
        return { success: false, error: 'Accès non autorisé' }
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

    // Récupérer le rôle pour la redirection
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
 * Déconnexion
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

    // Vérifier si l'email existe déjà
    const { data: existingUser } = await supabase
      .from('users')
      .select('id')
      .eq('email', email.toLowerCase())
      .single()

    if (existingUser) {
      return { success: false, error: 'Cet email est déjà utilisé' }
    }

    // Hasher le mot de passe
    const passwordHash = await bcrypt.hash(password, 12)

    // Créer l'utilisateur
    const { data: newUser, error } = await supabase
      .from('users')
      .insert({
        email: email.toLowerCase(),
        password_hash: passwordHash,
      })
      .select('id')
      .single()

    if (error) {
      return { success: false, error: 'Erreur lors de la création du compte' }
    }

    return { success: true }

  } catch (error) {
    console.error('Erreur signup:', error)
    return { success: false, error: 'Erreur lors de l\'inscription' }
  }
}

/**
 * Récupérer l'utilisateur connecté
 */
export async function getCurrentUser() {
  const session = await auth()
  return session?.user || null
}

/**
 * Vérifier si l'utilisateur est connecté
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
 * Récupérer le rôle de l'utilisateur connecté
 */
export async function getCurrentUserRole(): Promise<string | null> {
  const session = await auth()
  return session?.user?.role || null
}

/**
 * Exiger un rôle spécifique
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
 * Récupérer le compte complet avec les infos professeur
 */
export async function getCurrentAccount() {
  const session = await auth()
  if (!session?.user?.id) return null

  const supabase = createAdminClient()
  const { data: account } = await supabase
    .from('professeur_accounts')
    .select(`
      *,
      professeur:professeurs(*)
    `)
    .eq('user_id', session.user.id)
    .single()

  return account
}
```

### 4.2 - `src/lib/actions/auth-password.ts`

**Remplacer par :**

```typescript
'use server'

import { auth } from '@/lib/auth/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import bcrypt from 'bcryptjs'

type PasswordResult = {
  success: boolean
  error?: string
}

/**
 * Changer le mot de passe
 */
export async function changePassword(
  oldPassword: string,
  newPassword: string
): Promise<PasswordResult> {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: 'Non authentifié' }
    }

    const supabase = createAdminClient()

    // Récupérer le hash actuel
    const { data: user, error: fetchError } = await supabase
      .from('users')
      .select('password_hash')
      .eq('id', session.user.id)
      .single()

    if (fetchError || !user) {
      return { success: false, error: 'Utilisateur non trouvé' }
    }

    // Vérifier l'ancien mot de passe
    const isValid = await bcrypt.compare(oldPassword, user.password_hash)
    if (!isValid) {
      return { success: false, error: 'Mot de passe actuel incorrect' }
    }

    // Hasher le nouveau mot de passe
    const newHash = await bcrypt.hash(newPassword, 12)

    // Mettre à jour
    const { error: updateError } = await supabase
      .from('users')
      .update({ password_hash: newHash })
      .eq('id', session.user.id)

    if (updateError) {
      return { success: false, error: 'Erreur lors de la mise à jour' }
    }

    return { success: true }

  } catch (error) {
    console.error('Erreur changePassword:', error)
    return { success: false, error: 'Erreur inattendue' }
  }
}

/**
 * Demande de réinitialisation de mot de passe
 */
export async function requestPasswordReset(email: string): Promise<PasswordResult> {
  try {
    const supabase = createAdminClient()

    // Vérifier que l'email existe
    const { data: user } = await supabase
      .from('users')
      .select('id')
      .eq('email', email.toLowerCase())
      .single()

    if (!user) {
      // Ne pas révéler si l'email existe ou non
      return { success: true }
    }

    // TODO: Implémenter l'envoi d'email avec token de reset
    // Pour l'instant, on génère un mot de passe temporaire
    const tempPassword = Math.random().toString(36).slice(-8) + 'A1!'
    const hash = await bcrypt.hash(tempPassword, 12)

    await supabase
      .from('users')
      .update({ password_hash: hash })
      .eq('id', user.id)

    // TODO: Envoyer l'email avec le mot de passe temporaire via Brevo
    console.log(`Mot de passe temporaire pour ${email}: ${tempPassword}`)

    return { success: true }

  } catch (error) {
    console.error('Erreur requestPasswordReset:', error)
    return { success: false, error: 'Erreur inattendue' }
  }
}
```

### 4.3 - `src/lib/helpers/auth-professeur.ts`

**Remplacer par :**

```typescript
import { auth } from '@/lib/auth/auth'

/**
 * Récupérer l'ID du professeur connecté
 */
export async function getCurrentProfesseurId(): Promise<string | null> {
  const session = await auth()
  return session?.user?.professeurId || null
}
```

### 4.4 - `src/lib/helpers/account-management.ts`

**Adapter les fonctions pour utiliser la table users locale au lieu de auth.admin :**

- `createAccountWithRole()` → INSERT dans `users` + `professeur_accounts`
- `deleteAccount()` → DELETE dans `users` + `professeur_accounts`

## Validation T4

- [ ] Toutes les fonctions auth compilent
- [ ] Login fonctionne
- [ ] Logout fonctionne
- [ ] getCurrentUser retourne les bonnes infos
- [ ] Rôles fonctionnent

---

# TÂCHE 5 : Migrer API routes admin

## Objectif
Remplacer les appels `supabase.auth.admin.*` par des requêtes SQL directes.

## Fichiers à modifier

Tous dans `src/app/api/admin-system/`

### 5.1 - Pattern commun à appliquer

**Avant (Supabase) :**
```typescript
const supabase = createServerClient()
const { data: { user } } = await supabase.auth.getUser()
```

**Après (NextAuth) :**
```typescript
import { auth } from '@/lib/auth/auth'

const session = await auth()
if (!session?.user) {
  return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
}
const user = session.user
```

### 5.2 - `create-user/route.ts`

Remplacer :
- `auth.admin.createUser()` → INSERT dans table `users` avec bcrypt
- `auth.admin.listUsers()` → SELECT depuis table `users`
- `auth.admin.deleteUser()` → DELETE depuis table `users`

### 5.3 - `delete-user/route.ts`

Remplacer :
- `auth.admin.deleteUser()` → DELETE depuis table `users`

### 5.4 - `reset-password/route.ts`

Remplacer :
- `auth.admin.updateUserById()` → UPDATE password_hash dans table `users`

### 5.5 - `update-email/route.ts`

Remplacer :
- Vérification auth → `auth()` de NextAuth
- Update email dans table `users`

### 5.6 - `get-auth-email/route.ts`

Remplacer :
- `auth.admin.getUserById()` → SELECT depuis table `users`

### 5.7 - Autres routes

Même pattern : remplacer les appels `supabase.auth.*` par :
1. `auth()` pour vérifier la session
2. Requêtes SQL directes sur la table `users`

## Validation T5

- [ ] Toutes les routes API compilent
- [ ] Création d'utilisateur fonctionne
- [ ] Suppression d'utilisateur fonctionne
- [ ] Reset password fonctionne

---

# TÂCHE 6 : Désactiver RLS + migrer hooks client

## Objectif
Désactiver le Row Level Security (qui dépend de auth.uid()) et migrer les hooks client vers NextAuth.

## 6.1 - SQL : Désactiver RLS

Exécuter sur le VPS :

```sql
-- Désactiver RLS sur toutes les tables
ALTER TABLE eleves DISABLE ROW LEVEL SECURITY;
ALTER TABLE parents DISABLE ROW LEVEL SECURITY;
ALTER TABLE professeurs DISABLE ROW LEVEL SECURITY;
ALTER TABLE classes DISABLE ROW LEVEL SECURITY;
ALTER TABLE groupes DISABLE ROW LEVEL SECURITY;
ALTER TABLE presences DISABLE ROW LEVEL SECURITY;
ALTER TABLE inscriptions DISABLE ROW LEVEL SECURITY;
ALTER TABLE professeur_accounts DISABLE ROW LEVEL SECURITY;
ALTER TABLE sessions_actives DISABLE ROW LEVEL SECURITY;
ALTER TABLE push_subscriptions DISABLE ROW LEVEL SECURITY;
ALTER TABLE recitations DISABLE ROW LEVEL SECURITY;
ALTER TABLE comportement DISABLE ROW LEVEL SECURITY;
ALTER TABLE devoirs DISABLE ROW LEVEL SECURITY;
ALTER TABLE sessions_cours DISABLE ROW LEVEL SECURITY;
ALTER TABLE bareme_comportement DISABLE ROW LEVEL SECURITY;
ALTER TABLE parent_eleves DISABLE ROW LEVEL SECURITY;
ALTER TABLE points_comportement DISABLE ROW LEVEL SECURITY;
ALTER TABLE affectations_profs_classes DISABLE ROW LEVEL SECURITY;
ALTER TABLE users DISABLE ROW LEVEL SECURITY;

-- Supprimer les policies (optionnel, pour nettoyer)
-- DROP POLICY IF EXISTS "policy_name" ON table_name;
```

## 6.2 - `src/hooks/use-auth-client.ts`

**Remplacer par :**

```typescript
'use client'

import { useSession } from 'next-auth/react'

/**
 * Hook pour récupérer l'utilisateur côté client
 */
export function useAuthClient() {
  const { data: session, status } = useSession()

  return {
    user: session?.user || null,
    loading: status === 'loading',
    isAuthenticated: status === 'authenticated',
  }
}

/**
 * Hook simple pour vérifier l'authentification
 */
export function useIsAuthenticated() {
  const { status } = useSession()
  return status === 'authenticated'
}
```

## 6.3 - `src/app/layout.tsx` ou provider

Ajouter le SessionProvider de NextAuth :

```typescript
import { SessionProvider } from 'next-auth/react'

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        <SessionProvider>
          {children}
        </SessionProvider>
      </body>
    </html>
  )
}
```

## 6.4 - Mettre à jour les imports

Rechercher et remplacer dans tout le projet :

```typescript
// Avant
import { useAuthClient } from '@/hooks/use-auth-client'
const { user } = useAuthClient()

// Après (même API, juste s'assurer que ça utilise le nouveau hook)
import { useAuthClient } from '@/hooks/use-auth-client'
const { user, loading, isAuthenticated } = useAuthClient()
```

## Validation T6

- [ ] RLS désactivé sur toutes les tables
- [ ] Hook useAuthClient fonctionne
- [ ] SessionProvider ajouté
- [ ] Composants clients fonctionnent

---

# Checklist finale post-migration

## Tests à effectuer

- [ ] Login admin fonctionne
- [ ] Login prof fonctionne
- [ ] Login parent fonctionne
- [ ] Logout fonctionne
- [ ] Middleware redirige correctement
- [ ] Création de compte fonctionne
- [ ] Changement de mot de passe fonctionne
- [ ] Reset password fonctionne
- [ ] Accès aux données (élèves, présences, etc.) fonctionne

## Nettoyage

- [ ] Supprimer `src/lib/supabase/middleware.ts`
- [ ] Supprimer les imports Supabase auth inutilisés
- [ ] Supprimer les variables d'environnement Supabase si plus utilisées (garder si DB reste sur Supabase)

## Variables d'environnement finales

```env
# NextAuth
NEXTAUTH_SECRET=xxx
NEXTAUTH_URL=https://ton-domaine.com

# Base de données (si PostgreSQL local)
DATABASE_URL=postgresql://user:password@localhost:5432/ecole_management

# OU Supabase (si tu gardes la DB Supabase)
NEXT_PUBLIC_SUPABASE_URL=xxx
NEXT_PUBLIC_SUPABASE_ANON_KEY=xxx
SUPABASE_SERVICE_ROLE_KEY=xxx
```

---

# Commandes utiles

```bash
# Installer les dépendances
npm install next-auth@beta @auth/core bcryptjs
npm install -D @types/bcryptjs

# Générer le secret NextAuth
openssl rand -base64 32

# Lancer en dev
npm run dev

# Vérifier les types
npx tsc --noEmit
```

---

# MIGRATION DES DONNÉES (après migration du code)

Une fois que toutes les tâches T1-T6 sont terminées et le code migré, voici comment migrer les données utilisateurs.

## Étape M1 : Créer la table users sur le VPS

Connecte-toi au VPS et accède à PostgreSQL :

```bash
ssh root@IP_DU_VPS
cd /opt/ecole-management/ecole-management
docker compose exec postgres psql -U ecole_user -d ecole_management
```

Exécute le SQL :

```sql
-- Table users pour NextAuth
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  email_verified TIMESTAMP,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index pour recherche par email
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- Trigger pour updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
```

Quitte psql avec `\q`.

---

## Étape M2 : Récupérer les utilisateurs Supabase

### Option A : Via le script (recommandé)

Sur ton PC, exécute :

```bash
cd /mnt/c/Users/oka26/ecole-management
npx ts-node scripts/migrate-users-from-supabase.ts
```

### Option B : Export manuel depuis Supabase Dashboard

1. Va sur https://supabase.com/dashboard
2. Sélectionne ton projet → **SQL Editor**
3. Exécute :

```sql
SELECT id, email, created_at, email_confirmed_at
FROM auth.users
ORDER BY created_at;
```

4. Copie les résultats (CSV ou JSON)

---

## Étape M3 : Préparer les mots de passe

**PROBLÈME** : Les mots de passe Supabase ne sont pas récupérables (hashés avec bcrypt côté Supabase).

**SOLUTIONS** :

| Option | Avantage | Inconvénient |
|--------|----------|--------------|
| **A. Mot de passe temporaire unique** | Simple | Tous les users ont le même mdp temporaire |
| **B. Mot de passe temporaire par user** | Plus sécurisé | Doit envoyer un email à chaque user |
| **C. Reset obligatoire** | Le plus sécurisé | Les users doivent faire "mot de passe oublié" |

### Option A : Mot de passe temporaire unique

Définis un mot de passe temporaire pour tous (ex: `Mosquee2024!`).

Génère le hash :

```bash
node -e "const bcrypt = require('bcryptjs'); console.log(bcrypt.hashSync('Mosquee2024!', 12))"
```

Résultat exemple : `$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4.G4RYE5mVIvG8Hy`

### Option B : Générer un mdp par utilisateur

Modifie le script `migrate-users-from-supabase.ts` pour générer un mdp unique par user et l'envoyer par email via Brevo.

---

## Étape M4 : Insérer les utilisateurs dans la table locale

### Si tu as utilisé le script (Option A de M2)

Le script insère directement dans la table `users`. Vérifie :

```bash
docker compose exec postgres psql -U ecole_user -d ecole_management -c "SELECT id, email FROM users;"
```

### Si tu as exporté manuellement (Option B de M2)

Insère les utilisateurs avec le hash du mot de passe temporaire :

```sql
INSERT INTO users (id, email, password_hash, created_at) VALUES
  ('uuid-user-1', 'user1@email.com', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4.G4RYE5mVIvG8Hy', '2024-01-15'),
  ('uuid-user-2', 'user2@email.com', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4.G4RYE5mVIvG8Hy', '2024-02-20'),
  -- ... autres utilisateurs
;
```

**IMPORTANT** : Utilise les mêmes UUID que dans Supabase pour que les liens avec `professeur_accounts` restent valides.

---

## Étape M5 : Désactiver RLS sur le VPS

```bash
docker compose exec postgres psql -U ecole_user -d ecole_management
```

```sql
-- Désactiver RLS sur toutes les tables
ALTER TABLE eleves DISABLE ROW LEVEL SECURITY;
ALTER TABLE parents DISABLE ROW LEVEL SECURITY;
ALTER TABLE professeurs DISABLE ROW LEVEL SECURITY;
ALTER TABLE classes DISABLE ROW LEVEL SECURITY;
ALTER TABLE groupes DISABLE ROW LEVEL SECURITY;
ALTER TABLE presences DISABLE ROW LEVEL SECURITY;
ALTER TABLE inscriptions DISABLE ROW LEVEL SECURITY;
ALTER TABLE professeur_accounts DISABLE ROW LEVEL SECURITY;
ALTER TABLE sessions_actives DISABLE ROW LEVEL SECURITY;
ALTER TABLE push_subscriptions DISABLE ROW LEVEL SECURITY;
ALTER TABLE recitations DISABLE ROW LEVEL SECURITY;
ALTER TABLE comportement DISABLE ROW LEVEL SECURITY;
ALTER TABLE devoirs DISABLE ROW LEVEL SECURITY;
ALTER TABLE sessions_cours DISABLE ROW LEVEL SECURITY;
ALTER TABLE bareme_comportement DISABLE ROW LEVEL SECURITY;
ALTER TABLE parent_eleves DISABLE ROW LEVEL SECURITY;
ALTER TABLE points_comportement DISABLE ROW LEVEL SECURITY;
ALTER TABLE affectations_profs_classes DISABLE ROW LEVEL SECURITY;
ALTER TABLE users DISABLE ROW LEVEL SECURITY;
```

Quitte avec `\q`.

---

## Étape M6 : Déployer le nouveau code

Sur ton PC :

```bash
cd /mnt/c/Users/oka26/ecole-management
git add .
git commit -m "feat: migrate from Supabase Auth to NextAuth.js"
git push
```

Le CI/CD déploie automatiquement. Ou manuellement sur le VPS :

```bash
cd /opt/ecole-management/ecole-management
git pull
docker compose up -d --build
```

---

## Étape M7 : Ajouter les variables d'environnement

Sur le VPS, modifie le `.env` :

```bash
nano /opt/ecole-management/ecole-management/.env
```

Ajoute :

```env
NEXTAUTH_SECRET=<généré avec openssl rand -base64 32>
NEXTAUTH_URL=http://IP_DU_VPS:3004
```

Redémarre l'app :

```bash
docker compose restart app
```

---

## Étape M8 : Tester

1. Va sur `http://IP_DU_VPS:3004/login`
2. Connecte-toi avec un compte migré :
   - Email : `admin@mosquee-omar.fr` (ou ton email admin)
   - Mot de passe : `Mosquee2024!` (ou ton mot de passe temporaire)
3. Vérifie :
   - [ ] Connexion fonctionne
   - [ ] Redirection vers le bon dashboard (admin/prof/parent)
   - [ ] Déconnexion fonctionne
   - [ ] Accès aux données (élèves, présences, etc.)

---

## Étape M9 : Prévenir les utilisateurs

Envoie un email à tous les utilisateurs :

```
Objet : Changement de mot de passe requis

Bonjour,

Suite à une mise à jour de notre système, vous devez définir un nouveau mot de passe.

1. Connectez-vous avec le mot de passe temporaire : Mosquee2024!
2. Allez dans Paramètres → Changer le mot de passe
3. Définissez votre nouveau mot de passe personnel

Cordialement,
L'équipe de la Mosquée Omar
```

---

## Récapitulatif du flux complet

```
MIGRATION DU CODE (T1-T6)
    │
    ├── T1: Setup NextAuth
    ├── T2: Table users + script
    ├── T3: Middleware
    ├── T4: Server Actions
    ├── T5: API routes admin
    └── T6: Hooks client
    │
    ▼
MIGRATION DES DONNÉES (M1-M9)
    │
    ├── M1: Créer table users sur VPS
    ├── M2: Récupérer users Supabase
    ├── M3: Préparer mots de passe
    ├── M4: Insérer users dans table locale
    ├── M5: Désactiver RLS
    ├── M6: Déployer le code
    ├── M7: Variables d'environnement
    ├── M8: Tester
    └── M9: Prévenir les utilisateurs
    │
    ▼
✅ MIGRATION TERMINÉE
```

---

**Document créé le 2026-01-23**
**Auteur : Claude Code**
