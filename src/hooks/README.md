# 🪝 Hooks Personnalisés

Hooks React pour accéder aux données utilisateur et organisation **côté client uniquement**.

## ⚠️ IMPORTANT : Quand utiliser les hooks ?

### ✅ Utilisez les hooks dans les **Client Components**

```tsx
'use client'

import { useAuthClient, useOrganisationClient } from '@/hooks'

function MonComposant() {
  const { user, loading } = useAuthClient()
  const { orgId } = useOrganisationClient()

  if (loading) return <div>Chargement...</div>

  return <div>Bonjour {user?.email} - Org: {orgId}</div>
}
```

### ❌ N'utilisez PAS les hooks dans les **Server Actions / Server Components**

```tsx
// ❌ INTERDIT - Ceci provoque une erreur
'use server'

import { useAuthClient } from '@/hooks'  // ❌ ERREUR !

export async function getEleves() {
  const { user } = useAuthClient()  // ❌ Les hooks ne fonctionnent pas ici !
}
```

**À la place, utilisez directement les fonctions :**

```tsx
// ✅ CORRECT - Server Actions
'use server'

import { createClient } from '@/lib/supabase/server'
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation'

export async function getEleves() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const orgId = await getCurrentUserOrganisationId()  // ✅ Cache automatique !
}
```

---

## 📚 Hooks disponibles

### 1. `useAuthClient()`

Récupère l'utilisateur connecté côté client avec réactivité en temps réel.

```tsx
'use client'

import { useAuthClient } from '@/hooks'

function UserProfile() {
  const { user, loading, error } = useAuthClient()

  if (loading) return <Spinner />
  if (error) return <Error message={error} />
  if (!user) return <LoginPrompt />

  return (
    <div>
      <h1>Profil de {user.email}</h1>
      <p>ID: {user.id}</p>
    </div>
  )
}
```

**Retour :**
- `user: User | null` - Utilisateur Supabase
- `loading: boolean` - État de chargement
- `error: string | null` - Message d'erreur éventuel

**Fonctionnalités :**
- ✅ Écoute les changements d'authentification en temps réel
- ✅ Se met à jour automatiquement lors de login/logout
- ✅ Gère les erreurs automatiquement

---

### 2. `useIsAuthenticated()`

Version simplifiée pour vérifier si l'utilisateur est connecté.

```tsx
'use client'

import { useIsAuthenticated } from '@/hooks'

function ProtectedContent() {
  const { isAuthenticated, loading } = useIsAuthenticated()

  if (loading) return <Spinner />
  if (!isAuthenticated) return <Redirect to="/login" />

  return <div>Contenu protégé</div>
}
```

**Retour :**
- `isAuthenticated: boolean` - True si connecté
- `loading: boolean` - État de chargement
- `user: User | null` - Utilisateur (bonus)

---

### 3. `useOrganisationClient()`

Récupère l'organisation de l'utilisateur côté client.

```tsx
'use client'

import { useOrganisationClient } from '@/hooks'

function OrganisationSelector() {
  const { orgId, orgType, loading, error } = useOrganisationClient()

  if (loading) return <Spinner />
  if (error) return <Error message={error} />

  return (
    <div>
      <p>Organisation: {orgId}</p>
      <p>Type: {orgType}</p> {/* 'coran' | 'arabe' | null */}
    </div>
  )
}
```

**Retour :**
- `orgId: string | null | undefined` - ID de l'organisation
- `orgType: 'coran' | 'arabe' | null` - Type d'organisation
- `loading: boolean` - État de chargement
- `error: string | null` - Message d'erreur éventuel

**Performance :**
- ✅ Utilise automatiquement le cache React via `getCurrentUserOrganisationId()`
- ✅ Pas de requêtes dupliquées

---

### 4. `useIsAdminClient()`

Vérifie si l'utilisateur est admin côté client.

```tsx
'use client'

import { useIsAdminClient } from '@/hooks'

function AdminPanel() {
  const { isUserAdmin, loading } = useIsAdminClient()

  if (loading) return <Spinner />
  if (!isUserAdmin) return <AccessDenied />

  return <div>Panneau d'administration</div>
}
```

**Retour :**
- `isUserAdmin: boolean` - True si admin
- `loading: boolean` - État de chargement

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Next.js App Router                       │
├──────────────────────────────┬──────────────────────────────┤
│      Server Components       │      Client Components       │
│      (par défaut)            │      ('use client')          │
├──────────────────────────────┼──────────────────────────────┤
│ ✅ createClient()            │ ✅ useAuthClient()           │
│ ✅ getCurrentUserOrgId()     │ ✅ useOrganisationClient()   │
│ ✅ cache() automatique       │ ✅ Réactivité en temps réel  │
│                              │                              │
│ ❌ useAuthClient()           │ ❌ Server Actions directes   │
│ ❌ Hooks React interdits     │ ❌ createClient() server     │
└──────────────────────────────┴──────────────────────────────┘
```

---

## 🎯 Quand utiliser quoi ?

| Contexte | Solution | Exemple |
|----------|----------|---------|
| Server Component | `createClient()` + `cache()` | Pages par défaut |
| Server Action | `createClient()` + `cache()` | `lib/actions/*.ts` |
| Client Component (statique) | `useAuthClient()` | Profil utilisateur |
| Client Component (réactif) | `useAuthClient()` + listener | Chat en temps réel |
| Protection de route | Middleware + Server | `middleware.ts` |

---

## 📊 Impact de l'optimisation

**Avant (sans hooks, sans cache) :**
- 50 appels × 3 requêtes = 150 requêtes DB / page
- Code dupliqué dans 151 composants

**Après (avec cache + hooks) :**
- Server: 1 appel × 3 requêtes = 3 requêtes DB / page (**-98%**)
- Client: Hooks réutilisables avec réactivité en temps réel
- Code centralisé et maintenable

---

## 🔒 Sécurité

**✅ Bonnes pratiques :**
- Les hooks utilisent `createClient()` côté client (sécurisé)
- Les Server Actions utilisent `createClient()` côté serveur (RLS appliqué)
- Pas d'exposition de clés sensibles
- Cache scopé par requête (pas de fuite entre utilisateurs)

**⚠️ À éviter :**
- Ne jamais bypasser RLS avec `service_role_key` côté client
- Ne jamais stocker de tokens dans localStorage
- Toujours valider les permissions côté serveur

---

## 📝 Exemples complets

### Exemple 1 : Composant d'authentification

```tsx
'use client'

import { useAuthClient } from '@/hooks'
import { Button } from '@/components/ui/button'
import { logout } from '@/lib/actions/auth'

export function UserMenu() {
  const { user, loading } = useAuthClient()

  if (loading) return <div>Chargement...</div>

  if (!user) {
    return <Button href="/login">Se connecter</Button>
  }

  return (
    <div>
      <span>Bonjour {user.email}</span>
      <Button onClick={() => logout()}>Déconnexion</Button>
    </div>
  )
}
```

### Exemple 2 : Protection conditionnelle

```tsx
'use client'

import { useOrganisationClient, useIsAdminClient } from '@/hooks'

export function ConditionalFeature() {
  const { orgType } = useOrganisationClient()
  const { isUserAdmin } = useIsAdminClient()

  // Fonctionnalité uniquement pour filière Coran
  if (orgType !== 'coran') {
    return null
  }

  // Contenu admin uniquement
  if (!isUserAdmin) {
    return <div>Cette fonctionnalité est réservée aux admins</div>
  }

  return <div>Gestion récitations Coran</div>
}
```

### Exemple 3 : Server Action (PAS de hooks !)

```tsx
'use server'

import { createClient } from '@/lib/supabase/server'
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation'

export async function getElevesByOrganisation() {
  const supabase = await createClient()
  const orgId = await getCurrentUserOrganisationId()  // ✅ Cache automatique

  if (!orgId) {
    return { success: false, error: 'Organisation non trouvée' }
  }

  const { data, error } = await supabase
    .from('eleves')
    .select('*')
    .eq('organisation_id', orgId)

  return { success: true, data }
}
```

---

## 🚀 Migration progressive

Vous n'avez **PAS besoin** de migrer tout le code existant. Les hooks sont une **option supplémentaire** pour les nouveaux composants clients.

**Stratégie recommandée :**
1. ✅ Garder les Server Actions comme elles sont (déjà optimisées avec `cache()`)
2. ✅ Utiliser les hooks uniquement pour les nouveaux Client Components
3. ✅ Migrer progressivement les anciens Client Components si nécessaire
4. ❌ NE PAS convertir les Server Components en Client Components juste pour utiliser les hooks

---

## 📚 Ressources

- [Next.js Server vs Client Components](https://nextjs.org/docs/app/building-your-application/rendering/composition-patterns)
- [React cache()](https://react.dev/reference/react/cache)
- [Supabase Auth Helpers](https://supabase.com/docs/guides/auth/auth-helpers/nextjs)
