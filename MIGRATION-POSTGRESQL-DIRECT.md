# Migration Complète : Supabase Client → PostgreSQL Direct

## Contexte

Migration de tous les appels Supabase Client vers des requêtes PostgreSQL directes via le package `pg`.

**Date de début :** 2026-01-23
**Dernière mise à jour :** 2026-01-24

 ---

# ⚠️ ÉTAT ACTUEL DE LA MIGRATION

## ✅ FICHIERS DÉJÀ MIGRÉS

### Infrastructure
- ✅ `src/lib/db/index.ts` - Client PostgreSQL (query, queryOne, execute, transaction)

### Authentification (NextAuth)
- ✅ `src/lib/auth/auth.ts` - Configuration NextAuth
- ✅ `src/lib/auth/auth.config.ts` - Credentials provider avec PostgreSQL
- ✅ `src/lib/auth/actions.ts` - login, signup, getCurrentAccount, getCurrentUserRole

### Helpers
- ✅ `src/lib/helpers/organisation.ts` - getCurrentUserOrganisationId() via NextAuth + PostgreSQL
- ✅ `src/lib/helpers/parent-linking.ts` - Création comptes parents sans Supabase Auth
- ✅ `src/lib/helpers/auth-professeur.ts` - getCurrentProfesseurId() via NextAuth
- ✅ `src/lib/utils/password.ts` - hashPassword() avec bcryptjs

### Actions
- ✅ `src/lib/actions/eleves.ts` - CRUD élèves complet, archivage, statistiques
- ✅ `src/lib/actions/groupes.ts` - CRUD groupes/classes, affectations profs
- ✅ `src/lib/actions/presences.ts` - Marquage présences, justifications, notifications push
- ✅ `src/lib/actions/dashboard.ts` - Stats, évolutions, alertes, comparatifs
- ✅ `src/lib/actions/professeurs.ts` - getClassesProfesseurAvecEleves()
- ✅ `src/lib/actions/parent.ts` - Portail parent complet (~1200 lignes)
- ✅ `src/lib/actions/inscriptions.ts` - Inscriptions publiques, validation, refus (~1000 lignes)
- ✅ `src/lib/actions/recitations.ts` - Récitations Coran, évaluations arabe (~1200 lignes)
- ✅ `src/lib/actions/comportement.ts` - Déductions points, motifs, punitions (~880 lignes)
- ✅ `src/lib/actions/auth-password.ts` - changePassword, requestPasswordReset (~100 lignes)
- ✅ `src/lib/actions/justifications.ts` - getToutesJustifications, soumettreJustification, valider/refuser (~630 lignes)
- ✅ `src/lib/actions/professeur.ts` - Actions prof connecté, marquerPresences, statistiques (~1037 lignes)
- ✅ `src/lib/actions/professeurs-admin.ts` - CRUD profs admin, affectations, statistiques (~1082 lignes)
- ✅ `src/lib/actions/parametres-systeme.ts` - Paramètres système (~147 lignes)
- ✅ `src/lib/actions/profile.ts` - Profil utilisateur (~274 lignes)
- ✅ `src/lib/actions/create-account.ts` - Création comptes (~122 lignes)
- ✅ `src/lib/actions/cycle-scolaire.ts` - Cycles scolaires (~534 lignes)
- ✅ `src/lib/actions/devoirs.ts` - Gestion devoirs (~480 lignes)
- ✅ `src/lib/actions/sessions-cours.ts` - Sessions de cours actives (~570 lignes)
- ✅ `src/lib/actions/eleves-archives.ts` - Archives élèves (~172 lignes)
- ✅ `src/lib/actions/professeur-classes.ts` - Classes du professeur (~136 lignes)
- ✅ `src/lib/actions/archive.ts` - Archivage (~188 lignes)
- ✅ `src/lib/actions/archives.ts` - Gestion archives (~55 lignes)
- ✅ `src/lib/actions/multi-roles.ts` - Gestion multi-rôles (~124 lignes)
- ✅ `src/lib/actions/fix-orphan-profs.ts` - Fix profs orphelins (~250 lignes)

### Notifications
- ✅ `src/lib/notifications/getSubscriptions.ts` - Subscriptions push notifications

---

## ⚠️ SUPABASE STORAGE CONSERVÉ

Le seul fichier utilisant encore Supabase est pour le **Storage** (upload de photos) :
```
src/lib/actions/eleves.ts                # Suppression photos via Supabase Storage (conservé)
```

Les composants suivants utilisent aussi Supabase Storage :
```
src/components/upload-photo-eleve.tsx
src/components/upload-assurance-eleve.tsx
src/components/ui/photo-upload.tsx
```

### Commandes pour trouver les fichiers restants
```bash
# Fichiers actions avec Supabase
grep -r "createClient\|createAdminClient" src/lib/actions --include="*.ts"

# Routes API
grep -r "createClient\|createAdminClient" src/app/api --include="*.ts"

# Composants
grep -r "from '@/lib/supabase" src/app --include="*.tsx" --include="*.ts"
```

---

## 📋 RÈGLES IMPORTANTES

1. **Auth** : Utiliser `auth()` de NextAuth, pas `supabase.auth.getUser()`

2. **Organisation** : Toujours filtrer par `getCurrentUserOrganisationId()`

3. **Création utilisateurs** :
   - Hasher avec `hashPassword()` de `src/lib/utils/password.ts`
   - Insérer directement dans table `users`

4. **Suppression utilisateurs** : `DELETE FROM users WHERE id = $1`

5. **Supabase Storage** : GARDER les imports Supabase uniquement pour le storage (photos, assurances)

6. **Placeholders dynamiques** pour les clauses IN :
   ```typescript
   const ids = ['id1', 'id2', 'id3'];
   const placeholders = ids.map((_, i) => `$${i + 1}`).join(', ');
   await query(`SELECT * FROM table WHERE id IN (${placeholders})`, ids);
   ```

7. **Tableaux PostgreSQL** (contains) :
   ```typescript
   // Supabase: .contains('roles', ['admin'])
   // PostgreSQL: WHERE roles @> ARRAY['admin']::text[]
   ```

8. **NE PAS exécuter `npm run build`** - Demander à l'utilisateur de le faire

---

## 1. Prérequis

### 1.1 - Package `pg` déjà installé
```bash
npm install pg
npm install -D @types/pg
```

### 1.2 - Variable d'environnement
Dans `.env` et `docker-compose.yml` :
```env
DATABASE_URL=postgresql://ecole_user:PASSWORD@postgres:5432/ecole_management
```

---

## 2. Créer un client PostgreSQL réutilisable

### Créer `src/lib/db/index.ts`

```typescript
import { Pool, QueryResult } from 'pg'

// Pool de connexion singleton
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
})

// Types génériques pour les requêtes
export type QueryRows<T> = T[]

export async function query<T = Record<string, unknown>>(
  text: string,
  params?: unknown[]
): Promise<QueryRows<T>> {
  const result = await pool.query(text, params)
  return result.rows as T[]
}

export async function queryOne<T = Record<string, unknown>>(
  text: string,
  params?: unknown[]
): Promise<T | null> {
  const result = await pool.query(text, params)
  return (result.rows[0] as T) || null
}

export async function execute(
  text: string,
  params?: unknown[]
): Promise<{ rowCount: number }> {
  const result = await pool.query(text, params)
  return { rowCount: result.rowCount || 0 }
}

// Pour les transactions
export async function transaction<T>(
  callback: (client: import('pg').PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await callback(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export { pool }
```

---

## 3. Pattern de migration

### AVANT (Supabase)
```typescript
import { createAdminClient } from '@/lib/supabase/admin'

export async function getEleves() {
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('eleves')
    .select('id, nom, prenom, classe_id')
    .eq('actif', true)
    .order('nom')

  if (error) throw error
  return data
}
```

### APRÈS (PostgreSQL Direct)
```typescript
import { query } from '@/lib/db'

export async function getEleves() {
  return query<{ id: string; nom: string; prenom: string; classe_id: string }>(
    `SELECT id, nom, prenom, classe_id
     FROM eleves
     WHERE actif = true
     ORDER BY nom`
  )
}
```

---

## 4. Fichiers à migrer

### 4.1 - Actions principales (priorité haute)

| Fichier | Fonctions principales |
|---------|----------------------|
| `src/lib/actions/eleves.ts` | CRUD élèves |
| `src/lib/actions/professeurs.ts` | CRUD professeurs |
| `src/lib/actions/groupes.ts` | CRUD groupes/classes |
| `src/lib/actions/presences.ts` | Gestion présences |
| `src/lib/actions/dashboard.ts` | Stats dashboard |
| `src/lib/actions/parent.ts` | Fonctions parent |
| `src/lib/actions/justifications.ts` | Justifications absences |
| `src/lib/actions/recitations.ts` | Récitations Coran |
| `src/lib/actions/comportement.ts` | Points comportement |
| `src/lib/actions/inscriptions.ts` | Inscriptions |
| `src/lib/actions/devoirs.ts` | Devoirs |
| `src/lib/actions/sessions-cours.ts` | Sessions de cours |

### 4.2 - Actions secondaires

| Fichier | Fonctions principales |
|---------|----------------------|
| `src/lib/actions/professeur.ts` | Actions côté prof |
| `src/lib/actions/professeurs-admin.ts` | Admin profs |
| `src/lib/actions/professeur-classes.ts` | Affectations |
| `src/lib/actions/parents-admin.ts` | Admin parents |
| `src/lib/actions/prises-en-charge.ts` | Prises en charge |
| `src/lib/actions/notes-admin.ts` | Notes admin |
| `src/lib/actions/evaluations-arabe.ts` | Évaluations arabe |
| `src/lib/actions/parametres-systeme.ts` | Paramètres |
| `src/lib/actions/cycle-scolaire.ts` | Cycle scolaire |
| `src/lib/actions/archives.ts` | Archives |
| `src/lib/actions/eleves-archives.ts` | Élèves archivés |
| `src/lib/actions/multi-roles.ts` | Multi-rôles |
| `src/lib/actions/profile.ts` | Profil utilisateur |
| `src/lib/actions/create-account.ts` | Création compte |
| `src/lib/actions/admin-system.ts` | Admin système |
| `src/lib/actions/fix-orphan-profs.ts` | Fix orphelins |
| `src/lib/actions/archive.ts` | Archive |

### 4.3 - Helpers

| Fichier | Description |
|---------|-------------|
| `src/lib/helpers/organisation.ts` | Gestion organisations |
| `src/lib/helpers/account-management.ts` | Gestion comptes |
| `src/lib/helpers/parent-linking.ts` | Liaison parents |
| `src/lib/helpers/role-sync.ts` | Sync rôles |

### 4.4 - API Routes

| Fichier | Description |
|---------|-------------|
| `src/app/api/admin-system/create-user/route.ts` | Création user |
| `src/app/api/admin-system/delete-user/route.ts` | Suppression user |
| `src/app/api/admin-system/reset-password/route.ts` | Reset password |
| `src/app/api/admin-system/update-email/route.ts` | Update email |
| `src/app/api/admin-system/get-auth-email/route.ts` | Get email |
| `src/app/api/admin-system/update-roles/route.ts` | Update rôles |
| `src/app/api/admin-system/update-professeur/route.ts` | Update prof |
| `src/app/api/admin-system/update-metadata/route.ts` | Update metadata |
| `src/app/api/admin-system/toggle-status/route.ts` | Toggle status |
| `src/app/api/admin/eleves/search/route.ts` | Recherche élèves |

### 4.5 - Notifications

| Fichier | Description |
|---------|-------------|
| `src/lib/notifications/sendWebPush.ts` | Envoi push |
| `src/lib/notifications/getSubscriptions.ts` | Get subscriptions |
| `src/app/api/notifications/subscribe/route.ts` | Subscribe |
| `src/app/api/notifications/unsubscribe/route.ts` | Unsubscribe |
| `src/app/api/notifications/unsubscribe-all/route.ts` | Unsubscribe all |
| `src/app/api/notifications/status/route.ts` | Status |
| `src/app/api/notifications/test-arabe/route.ts` | Test |
| `src/app/api/notifications/debug/route.ts` | Debug |
| `src/app/api/notifications/inscriptions-en-attente/route.ts` | Inscriptions |
| `src/app/api/notifications/list-eleves/route.ts` | List élèves |
| `src/app/api/notifications/debug-eleve/route.ts` | Debug élève |
| `src/app/api/notifications/test-deduction/route.ts` | Test déduction |

### 4.6 - Auth

| Fichier | Status |
|---------|--------|
| `src/lib/auth/auth.ts` | ✅ Migré (NextAuth) |
| `src/lib/auth/auth.config.ts` | ✅ Migré (PostgreSQL direct) |
| `src/lib/auth/actions.ts` | ✅ Migré (login, signup, getCurrentAccount) |
| `src/lib/actions/auth-password.ts` | ✅ Migré (changePassword, requestPasswordReset) |

### 4.7 - Composants TSX (15 fichiers)

| Fichier | Description | Type |
|---------|-------------|------|
| `src/components/upload-photo-eleve.tsx` | Upload photos élèves | **Storage** |
| `src/components/upload-assurance-eleve.tsx` | Upload assurances | **Storage** |
| `src/components/ui/photo-upload.tsx` | Composant upload générique | **Storage** |
| `src/app/admin/eleves/[id]/page.tsx` | Page détail élève | DB |
| `src/app/admin/eleves/[id]/export-pdf-button.tsx` | Export PDF élève | DB |
| `src/app/admin/eleves/[id]/eleve-autorisation-sortie-toggle.tsx` | Toggle autorisation | DB |
| `src/app/admin/devoirs/page.tsx` | Liste devoirs admin | DB |
| `src/app/prof/eleves/[id]/page.tsx` | Page élève (vue prof) | DB |
| `src/app/prof/devoirs/page.tsx` | Liste devoirs prof | DB |
| `src/app/prof/recitations/recitations-stats.tsx` | Stats récitations | DB |
| `src/app/prof/comportement/comportement-stats.tsx` | Stats comportement | DB |
| `src/app/parent/devoirs/page.tsx` | Devoirs (vue parent) | DB |
| `src/app/reset-password/reset-password-form.tsx` | Formulaire reset password | Auth |
| `src/app/debug-role/page.tsx` | Page debug (peut supprimer) | Debug |
| `src/hooks/EXAMPLE.tsx` | Exemple hook (peut supprimer) | Example |

### 4.8 - Supabase Storage (ATTENTION)

Les fichiers suivants utilisent **Supabase Storage** pour l'upload de fichiers :
- `src/components/upload-photo-eleve.tsx`
- `src/components/upload-assurance-eleve.tsx`
- `src/components/ui/photo-upload.tsx`
- `src/lib/utils/upload.ts`

**Options pour remplacer Supabase Storage :**

| Option | Avantages | Inconvénients |
|--------|-----------|---------------|
| **A. Filesystem local** | Simple, gratuit | Pas de CDN, backup manuel |
| **B. MinIO (S3 compatible)** | API S3, self-hosted | Configuration serveur |
| **C. Cloudflare R2** | Pas d'egress fees, CDN | Service externe |
| **D. AWS S3** | Standard industrie | Coûts egress |
| **E. Garder Supabase Storage** | Rien à changer | Dépendance Supabase |

**Recommandation :** Option A (filesystem local) ou E (garder Supabase Storage uniquement pour les fichiers).

---

## 5. Migration Supabase Storage → Filesystem Local

Si tu choisis l'option A (filesystem local), voici comment faire :

### 5.0.1 - Créer le helper d'upload local

Créer `src/lib/storage/local.ts` :

```typescript
import fs from 'fs/promises'
import path from 'path'
import { randomUUID } from 'crypto'

const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads'

export async function uploadFile(
  file: File,
  folder: string
): Promise<{ path: string; url: string }> {
  // Créer le dossier si nécessaire
  const folderPath = path.join(UPLOAD_DIR, folder)
  await fs.mkdir(folderPath, { recursive: true })

  // Générer un nom unique
  const ext = path.extname(file.name)
  const filename = `${randomUUID()}${ext}`
  const filePath = path.join(folderPath, filename)

  // Sauvegarder le fichier
  const buffer = Buffer.from(await file.arrayBuffer())
  await fs.writeFile(filePath, buffer)

  return {
    path: `${folder}/${filename}`,
    url: `/uploads/${folder}/${filename}`
  }
}

export async function deleteFile(filePath: string): Promise<void> {
  const fullPath = path.join(UPLOAD_DIR, filePath)
  try {
    await fs.unlink(fullPath)
  } catch (error) {
    console.error('Error deleting file:', error)
  }
}

export function getPublicUrl(filePath: string): string {
  return `/uploads/${filePath}`
}
```

### 5.0.2 - Servir les fichiers statiques

Dans `next.config.ts`, les fichiers dans `/public/uploads` sont automatiquement servis.

Ou créer une API route `src/app/api/uploads/[...path]/route.ts` pour servir les fichiers depuis un dossier externe.

### 5.0.3 - Migrer les composants d'upload

**Avant (Supabase Storage) :**
```typescript
const { data, error } = await supabase.storage
  .from('photos')
  .upload(`eleves/${eleveId}/${filename}`, file)

const { data: { publicUrl } } = supabase.storage
  .from('photos')
  .getPublicUrl(data.path)
```

**Après (Local) :**
```typescript
import { uploadFile, getPublicUrl } from '@/lib/storage/local'

const { path } = await uploadFile(file, `eleves/${eleveId}`)
const publicUrl = getPublicUrl(path)
```

---

## 6. Exemples de migration détaillés (Base de données)

### 6.1 - SELECT simple

**Avant :**
```typescript
const { data, error } = await supabase
  .from('eleves')
  .select('*')
  .eq('actif', true)
```

**Après :**
```typescript
const data = await query<Eleve>(
  'SELECT * FROM eleves WHERE actif = $1',
  [true]
)
```

### 6.2 - SELECT avec jointures

**Avant :**
```typescript
const { data } = await supabase
  .from('eleves')
  .select(`
    id, nom, prenom,
    classe:classes(id, nom)
  `)
  .eq('actif', true)
```

**Après :**
```typescript
const data = await query<EleveWithClasse>(
  `SELECT e.id, e.nom, e.prenom,
          json_build_object('id', c.id, 'nom', c.nom) as classe
   FROM eleves e
   LEFT JOIN classes c ON c.id = e.classe_id
   WHERE e.actif = $1`,
  [true]
)
```

### 6.3 - INSERT

**Avant :**
```typescript
const { data, error } = await supabase
  .from('eleves')
  .insert({ nom, prenom, classe_id })
  .select()
  .single()
```

**Après :**
```typescript
const data = await queryOne<Eleve>(
  `INSERT INTO eleves (nom, prenom, classe_id)
   VALUES ($1, $2, $3)
   RETURNING *`,
  [nom, prenom, classe_id]
)
```

### 6.4 - UPDATE

**Avant :**
```typescript
const { error } = await supabase
  .from('eleves')
  .update({ nom, prenom })
  .eq('id', id)
```

**Après :**
```typescript
await execute(
  'UPDATE eleves SET nom = $1, prenom = $2 WHERE id = $3',
  [nom, prenom, id]
)
```

### 6.5 - DELETE

**Avant :**
```typescript
const { error } = await supabase
  .from('eleves')
  .delete()
  .eq('id', id)
```

**Après :**
```typescript
await execute('DELETE FROM eleves WHERE id = $1', [id])
```

### 6.6 - Filtres multiples

**Avant :**
```typescript
const { data } = await supabase
  .from('presences')
  .select('*')
  .eq('classe_id', classeId)
  .gte('date', startDate)
  .lte('date', endDate)
  .order('date', { ascending: false })
```

**Après :**
```typescript
const data = await query<Presence>(
  `SELECT * FROM presences
   WHERE classe_id = $1 AND date >= $2 AND date <= $3
   ORDER BY date DESC`,
  [classeId, startDate, endDate]
)
```

### 6.7 - Count

**Avant :**
```typescript
const { count } = await supabase
  .from('eleves')
  .select('*', { count: 'exact', head: true })
  .eq('actif', true)
```

**Après :**
```typescript
const result = await queryOne<{ count: number }>(
  'SELECT COUNT(*) as count FROM eleves WHERE actif = $1',
  [true]
)
const count = result?.count || 0
```

### 6.8 - Upsert

**Avant :**
```typescript
const { error } = await supabase
  .from('presences')
  .upsert({ eleve_id, date, statut }, { onConflict: 'eleve_id,date' })
```

**Après :**
```typescript
await execute(
  `INSERT INTO presences (eleve_id, date, statut)
   VALUES ($1, $2, $3)
   ON CONFLICT (eleve_id, date) DO UPDATE SET statut = $3`,
  [eleve_id, date, statut]
)
```

---

## 7. Ordre de migration recommandé

### Phase 1 : Infrastructure ✅ TERMINÉE
1. ✅ Créer `src/lib/db/index.ts`
2. ✅ Tester la connexion

### Phase 2 : Actions critiques ✅ TERMINÉE
1. ✅ `src/lib/actions/eleves.ts`
2. ✅ `src/lib/actions/groupes.ts`
3. ✅ `src/lib/actions/presences.ts`
4. ✅ `src/lib/actions/dashboard.ts`
5. ✅ `src/lib/helpers/organisation.ts`

### Phase 3 : Actions secondaires ✅ TERMINÉE
1. ✅ `src/lib/actions/professeurs.ts`
2. ✅ `src/lib/actions/professeurs-admin.ts`
3. ✅ `src/lib/actions/parent.ts`
4. ✅ `src/lib/actions/justifications.ts`
5. ✅ `src/lib/actions/recitations.ts`
6. ✅ `src/lib/actions/comportement.ts`
7. ✅ `src/lib/actions/inscriptions.ts`
8. ✅ `src/lib/actions/professeur.ts`
9. ✅ `src/lib/actions/auth-password.ts`
10. ✅ `src/lib/actions/devoirs.ts`

### Phase 4 : Actions tertiaires ✅ TERMINÉE (2026-01-24)
1. ✅ `src/lib/actions/parametres-systeme.ts`
2. ✅ `src/lib/actions/profile.ts`
3. ✅ `src/lib/actions/create-account.ts`
4. ✅ `src/lib/actions/cycle-scolaire.ts`
5. ✅ `src/lib/actions/sessions-cours.ts`
6. ✅ `src/lib/actions/eleves-archives.ts`
7. ✅ `src/lib/actions/professeur-classes.ts`
8. ✅ `src/lib/actions/archive.ts`
9. ✅ `src/lib/actions/archives.ts`
10. ✅ `src/lib/actions/multi-roles.ts`
11. ✅ `src/lib/actions/fix-orphan-profs.ts`
12. ✅ `src/lib/notifications/getSubscriptions.ts`
13. ✅ Helpers (organisation, parent-linking, auth-professeur)

### Phase 5 : Actions restantes ✅ TERMINÉE (2026-01-26)
1. ✅ `src/lib/actions/notes-admin.ts` (~216 lignes)
2. ✅ `src/lib/actions/evaluations-arabe.ts` (~247 lignes)
3. ✅ `src/lib/actions/parents-admin.ts` (~422 lignes)
4. ✅ `src/lib/actions/admin-system.ts` (~680 lignes)
5. ✅ `src/lib/actions/prises-en-charge.ts` (~738 lignes)

### Phase 6 : Routes API ✅ TERMINÉE (2026-01-26)
1. ✅ `src/app/api/admin/eleves/search/route.ts`

### Phase 7 : Composants TSX ✅ TERMINÉE (2026-01-26)
1. ✅ `src/app/admin/eleves/[id]/page.tsx`
2. ✅ `src/app/admin/eleves/[id]/export-pdf-button.tsx`
3. ✅ `src/app/admin/eleves/[id]/eleve-autorisation-sortie-toggle.tsx`
4. ✅ `src/app/admin/devoirs/page.tsx`
5. ✅ `src/app/prof/eleves/[id]/page.tsx`
6. ✅ `src/app/prof/devoirs/page.tsx`
7. ✅ `src/app/prof/recitations/recitations-stats.tsx`
8. ✅ `src/app/prof/comportement/comportement-stats.tsx`
9. ✅ `src/app/parent/devoirs/page.tsx`
10. ✅ `src/app/reset-password/reset-password-form.tsx`

### Phase 8 : Notifications ✅ TERMINÉE (2026-01-26)
1. ✅ `src/lib/notifications/sendWebPush.ts`

### Phase 9 : Storage ✅ DÉJÀ MIGRÉ
- Le storage local est déjà en place (`src/lib/storage/local.ts`)
- Les composants d'upload utilisent l'API `/api/uploads/`
- Les anciennes photos Supabase Storage restent accessibles via proxy `/api/image/`

### Phase 10 : Nettoyage ✅ TERMINÉE (2026-01-26)
1. ✅ Supprimé `src/lib/supabase/` (dossier complet)
2. ✅ Supprimé `src/app/debug-role/page.tsx`
3. ✅ Supprimé `src/hooks/EXAMPLE.tsx`
4. ✅ Supprimé `src/hooks/README.md`
5. ✅ Supprimé `src/lib/actions/dashboard.ts.bak`
6. ✅ Supprimé fichiers temporaires (.mcp, .tmp)

---

## 8. Tests après migration

### 8.1 - Fonctionnalités à tester

- [ ] Login/Logout
- [ ] Dashboard admin (stats)
- [ ] Liste élèves
- [ ] Création élève
- [ ] Modification élève
- [ ] Suppression élève
- [ ] Liste groupes/classes
- [ ] Gestion présences
- [ ] Dashboard prof
- [ ] Dashboard parent
- [ ] Justifications
- [ ] Récitations
- [ ] Comportement/Points
- [ ] Inscriptions
- [ ] Notifications push

### 8.2 - Commande de test

```bash
npm run dev
# Tester manuellement chaque fonctionnalité
```

---

## 9. Variables d'environnement finales

Après migration complète, le `.env` minimal :

```env
# Base de données PostgreSQL
DATABASE_URL=postgresql://ecole_user:PASSWORD@postgres:5432/ecole_management

# NextAuth
NEXTAUTH_SECRET=xxx
NEXTAUTH_URL=http://IP:3004
AUTH_TRUST_HOST=true

# Push notifications
NEXT_PUBLIC_VAPID_PUBLIC_KEY=xxx
VAPID_PRIVATE_KEY=xxx
VAPID_SUBJECT=mailto:xxx

# Email Brevo
BREVO_API_KEY=xxx
BREVO_FROM_EMAIL=xxx
BREVO_FROM_NAME=xxx

# App
NEXT_PUBLIC_APP_URL=http://IP:3004
```

Les variables Supabase peuvent être supprimées :
- ~~NEXT_PUBLIC_SUPABASE_URL~~
- ~~NEXT_PUBLIC_SUPABASE_ANON_KEY~~
- ~~SUPABASE_SERVICE_ROLE_KEY~~

---

## 10. Résumé

| Élément | Avant | Après |
|---------|-------|-------|
| Auth | Supabase Auth | NextAuth + PostgreSQL |
| Données | Supabase Client | PostgreSQL via `pg` |
| Base de données | Supabase Cloud | PostgreSQL local (VPS) |
| RLS | Activé | Désactivé (géré par code) |

**Avantages de la migration :**
- Indépendance totale de Supabase
- Contrôle complet de la base de données
- Pas de limites Supabase (requêtes, stockage)
- Coûts réduits (pas d'abonnement Supabase)

**Inconvénients :**
- Plus de code à maintenir
- Pas d'interface Supabase Dashboard
- Backups à gérer soi-même

---

**Document créé le 2026-01-23**
**Mis à jour le 2026-01-24** - Phase 4 complète : +11 fichiers migrés (parametres-systeme, profile, create-account, cycle-scolaire, devoirs, sessions-cours, eleves-archives, professeur-classes, archive, archives, multi-roles, fix-orphan-profs)
**Mis à jour le 2026-01-26** - MIGRATION COMPLÈTE :
- +10 composants TSX migrés
- +1 route API migrée
- +1 fichier notifications migré
- Dossier `src/lib/supabase/` supprimé
- Fichiers obsolètes supprimés (debug-role, EXAMPLE, README)
- Nouvelles actions créées : getElevesForDevoirs, getDataForPdfExport, updateAutorisationSortie, getClassesActives, verifyResetToken, resetPasswordWithToken
