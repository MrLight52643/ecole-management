# Guide d'Application du Système Multi-Organisation

## ✅ Travaux Complétés

### 1. Migrations SQL Créées

Trois fichiers de migration ont été créés dans `/supabase/migrations/` :

#### a) `20251205000000_add_multi_organisation.sql` (DÉJÀ EXISTANTE)
- ✅ Crée la table `organisations`
- ✅ Insère les 2 organisations (Filière Arabe, Filière Qoran)
- ✅ Ajoute `organisation_id` aux tables : `professeur_accounts`, `professeurs`, `eleves`, `classes`, `inscriptions`
- ✅ Crée les triggers d'auto-assignation basés sur `formule_inscription`
- ✅ Crée les politiques RLS pour `professeur_accounts`
- ✅ Crée les fonctions helper SQL

#### b) `20251205010000_add_organisation_to_remaining_tables.sql` (NOUVELLE)
- ✅ Ajoute `organisation_id` à 11 tables supplémentaires :
  - `presences`
  - `recitations_coran`
  - `deductions_points`
  - `solde_points_eleves`
  - `punitions`
  - `justifications`
  - `prises_en_charge`
  - `affectations_profs_classes`
  - `sessions_cours`
  - `parent_eleves`
  - `bareme_comportement`
- ✅ Crée les triggers d'auto-assignation depuis `eleve_id` ou `classe_id`
- ✅ Propage les `organisation_id` aux données existantes
- ✅ Ajoute les index de performance

#### c) `20251205020000_add_rls_policies_multi_organisation.sql` (NOUVELLE)
- ✅ Crée les fonctions helper `is_admin_system()` et `is_admin_or_admin_system()`
- ✅ Crée les politiques RLS pour **TOUTES** les tables :
  - Admins : voient leur organisation
  - Professeurs : voient leurs classes/élèves
  - Parents : voient leurs enfants uniquement

### 2. Code Backend Modifié

#### API Routes
- ✅ `/api/admin-system/create-user/route.ts` - Assigne `organisation_id` lors de la création

#### Server Actions
- ✅ `/lib/actions/admin-system.ts` - Toutes les fonctions filtrées :
  - `getAllAccounts()` - Filtre par organisation
  - `getAccountById()` - Filtre par organisation
  - `changeUserRole()` - Vérifie l'organisation
  - `toggleAccountStatus()` - Vérifie l'organisation
  - `deleteAccount()` - Vérifie l'organisation

#### Helpers
- ✅ `/lib/helpers/organisation.ts` - Fonctions utilitaires créées :
  - `getCurrentUserOrganisationId()` - Récupère l'org de l'utilisateur
  - `isAdminOrAdminSystem()` - Vérifie le rôle admin
  - `isAdminSystem()` - Vérifie le rôle admin_system

## 📋 Étapes d'Application

### Étape 1 : Appliquer les Migrations SQL

**Option A : Via Supabase Dashboard (Recommandé)**

1. Ouvrir [Supabase Dashboard](https://supabase.com/dashboard)
2. Sélectionner votre projet
3. Aller dans **SQL Editor**
4. Créer une nouvelle requête
5. Copier-coller le contenu de chaque migration dans l'ordre :
   - ✅ `20251205000000_add_multi_organisation.sql` (si pas déjà appliquée)
   - `20251205010000_add_organisation_to_remaining_tables.sql`
   - `20251205020000_add_rls_policies_multi_organisation.sql`
6. Exécuter chaque migration **UNE SEULE FOIS**

**Option B : Via CLI Supabase**

```bash
# Si vous avez supabase CLI et que le projet est lié
cd /mnt/c/Users/oka26/ecole-management
npx supabase db push
```

### Étape 2 : Vérifier les Migrations

Exécuter ces requêtes SQL pour vérifier :

```sql
-- 1. Vérifier que les organisations existent
SELECT * FROM organisations;
-- Devrait retourner 2 lignes : Filière Arabe et Filière Qoran

-- 2. Vérifier que organisation_id existe sur toutes les tables
SELECT
  table_name,
  column_name
FROM information_schema.columns
WHERE column_name = 'organisation_id'
  AND table_schema = 'public'
ORDER BY table_name;
-- Devrait retourner ~16 lignes

-- 3. Vérifier que les triggers existent
SELECT
  trigger_name,
  event_object_table
FROM information_schema.triggers
WHERE trigger_name LIKE '%auto_org%'
ORDER BY event_object_table;
-- Devrait retourner ~11 triggers

-- 4. Vérifier que les politiques RLS existent
SELECT
  tablename,
  policyname
FROM pg_policies
WHERE policyname LIKE '%org%'
ORDER BY tablename, policyname;
-- Devrait retourner beaucoup de politiques

-- 5. Vérifier que les données ont été propagées
SELECT
  (SELECT COUNT(*) FROM eleves WHERE organisation_id IS NOT NULL) as eleves,
  (SELECT COUNT(*) FROM presences WHERE organisation_id IS NOT NULL) as presences,
  (SELECT COUNT(*) FROM classes WHERE organisation_id IS NOT NULL) as classes,
  (SELECT COUNT(*) FROM inscriptions WHERE organisation_id IS NOT NULL) as inscriptions;
```

### Étape 3 : Assigner les SuperAdmins à leurs Organisations

**CRITIQUE** : Vous devez assigner manuellement les SuperAdmins :

```sql
-- SuperAdmin Qoran (Oumar Ka)
UPDATE professeur_accounts
SET organisation_id = (SELECT id FROM organisations WHERE nom = 'Filière Qoran')
WHERE user_id = '76731a3b-d6d5-41e1-ba05-502b0f03bb18';

-- SuperAdmin Arabe
UPDATE professeur_accounts
SET organisation_id = (SELECT id FROM organisations WHERE nom = 'Filière Arabe')
WHERE user_id = '21080faa-35c2-40f2-a09d-46944e2880dc';

-- Vérifier
SELECT
  pa.user_id,
  pa.role,
  o.nom as organisation
FROM professeur_accounts pa
LEFT JOIN organisations o ON o.id = pa.organisation_id
WHERE pa.role = 'admin_system';
```

### Étape 4 : Tester la Séparation

#### Test 1 : Connexion SuperAdmin Qoran
1. Se connecter avec Oumar Ka (oka26989@gmail.com)
2. Aller sur `/admin-system/comptes`
3. **Vérifier** : Ne doit voir QUE les comptes Filière Qoran
4. Créer un nouveau compte → doit être auto-assigné à Filière Qoran

#### Test 2 : Connexion SuperAdmin Arabe
1. Se connecter avec le SuperAdmin Arabe
2. Aller sur `/admin-system/comptes`
3. **Vérifier** : Ne doit voir QUE les comptes Filière Arabe
4. **Vérifier** : Ne voit AUCUN compte Qoran

#### Test 3 : Inscriptions Publiques
1. Aller sur le formulaire d'inscription public
2. Remplir avec `formule_inscription = "Arabe"`
3. **Vérifier** : L'inscription apparaît uniquement pour SuperAdmin Arabe
4. Remplir avec `formule_inscription = "Coran Enfant"`
5. **Vérifier** : L'inscription apparaît uniquement pour SuperAdmin Qoran

### Étape 5 : Propagation aux Données Existantes

Si vous avez des données existantes sans `organisation_id`, exécuter :

```sql
-- Assigner tous les élèves orphelins à Qoran (par défaut)
UPDATE eleves
SET organisation_id = (SELECT id FROM organisations WHERE nom = 'Filière Qoran')
WHERE organisation_id IS NULL;

-- Assigner toutes les classes orphelines
UPDATE classes
SET organisation_id = (SELECT id FROM organisations WHERE nom = 'Filière Qoran')
WHERE organisation_id IS NULL;

-- Assigner tous les comptes orphelins (hors admin_system)
UPDATE professeur_accounts
SET organisation_id = (SELECT id FROM organisations WHERE nom = 'Filière Qoran')
WHERE organisation_id IS NULL AND role != 'admin_system';

-- Propager aux tables dépendantes (déjà fait par les triggers normalement)
-- Mais au cas où, forcer :
UPDATE presences p
SET organisation_id = e.organisation_id
FROM eleves e
WHERE p.eleve_id = e.id AND p.organisation_id IS NULL;

UPDATE parent_eleves pe
SET organisation_id = e.organisation_id
FROM eleves e
WHERE pe.eleve_id = e.id AND pe.organisation_id IS NULL;
```

## 🔧 Modifications Restantes (Optionnelles)

### Server Actions à Modifier (Les RLS policies gèrent déjà le filtrage)

Les politiques RLS gèrent automatiquement le filtrage, mais pour plus de sécurité côté code :

#### Pattern Général à Appliquer

Importer le helper :
```typescript
import { getCurrentUserOrganisationId, isAdminOrAdminSystem } from '@/lib/helpers/organisation'
```

Dans chaque fonction de lecture (GET) :
```typescript
export async function getFonctionName() {
  const supabase = await createClient()

  // Récupérer l'organisation de l'utilisateur
  const orgId = await getCurrentUserOrganisationId()

  // Construire la requête
  let query = supabase.from('table_name').select('...')

  // Si l'utilisateur a une organisation, filtrer
  if (orgId !== undefined && orgId !== null) {
    query = query.eq('organisation_id', orgId)
  }

  const { data, error } = await query
  // ... reste du code
}
```

#### Liste Complète des Fichiers à Modifier

| Fichier | Fonctions Principales | Priorité |
|---------|----------------------|----------|
| `eleves.ts` | `getEleves()`, `getEleveById()`, `updateEleve()` | 🟡 Moyenne |
| `inscriptions.ts` | `getInscriptions()`, `getInscriptionById()`, `approveInscription()` | 🟢 Haute |
| `presences.ts` | `getPresences()`, `getPresencesByEleve()`, `createPresence()` | 🟡 Moyenne |
| `comportement.ts` | `getDeductions()`, `getSoldePoints()`, `createDeduction()` | 🟡 Moyenne |
| `recitations.ts` | `getRecitations()`, `createRecitation()` | 🟡 Moyenne |
| `justifications.ts` | `getJustifications()`, `createJustification()` | 🟡 Moyenne |
| `prises-en-charge.ts` | `getPrisesEnCharge()`, `createPriseEnCharge()` | 🟡 Moyenne |
| `sessions-cours.ts` | `getSessions()`, `createSession()` | 🟡 Moyenne |
| `professeurs-admin.ts` | `getProfesseurs()`, `updateProfesseur()` | 🟡 Moyenne |
| `parents-admin.ts` | `getParents()`, `updateParent()` | 🟡 Moyenne |
| `groupes.ts` (classes) | `getClasses()`, `getClasseById()`, `updateClasse()` | 🟢 Haute |
| `dashboard.ts` | `getStats()`, `getDashboardData()` | 🟡 Moyenne |
| `professeur-classes.ts` | `getClassesProfesseur()` | 🟡 Moyenne |
| `parent.ts` | `getEnfants()`, `getEnfantDetails()` | 🟡 Moyenne |
| `professeur.ts` | `getMesClasses()`, `getMesEleves()` | 🟡 Moyenne |
| `archives.ts` | `getArchives()` | 🔵 Basse |
| `cycle-scolaire.ts` | `getCycles()` | 🔵 Basse |
| `parametres-systeme.ts` | `getParametres()` | 🔵 Basse |

#### Exemple Détaillé : `src/lib/actions/eleves.ts`

**AVANT (actuel)** :
```typescript
export async function getEleves(): Promise<ActionResult<Eleve[]>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('eleves')
      .select(`
        *,
        classe:classes(id, nom, niveau)
      `)
      .eq('actif', true)
      .order('nom', { ascending: true })
      .order('prenom', { ascending: true });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, data: data as Eleve[] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des élèves',
    };
  }
}
```

**APRÈS (recommandé)** :
```typescript
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation'

export async function getEleves(): Promise<ActionResult<Eleve[]>> {
  try {
    const supabase = await createClient();

    // Récupérer l'organisation de l'utilisateur connecté
    const orgId = await getCurrentUserOrganisationId();

    // Construire la requête avec filtre organisation si nécessaire
    let query = supabase
      .from('eleves')
      .select(`
        *,
        classe:classes(id, nom, niveau)
      `)
      .eq('actif', true)
      .order('nom', { ascending: true })
      .order('prenom', { ascending: true });

    // Si l'utilisateur a une organisation, filtrer par celle-ci
    if (orgId !== undefined && orgId !== null) {
      query = query.eq('organisation_id', orgId);
    }

    const { data, error } = await query;

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, data: data as Eleve[] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des élèves',
    };
  }
}
```

#### Exemple Détaillé : `src/lib/actions/inscriptions.ts`

```typescript
import { getCurrentUserOrganisationId, isAdminOrAdminSystem } from '@/lib/helpers/organisation'

export async function getInscriptions(): Promise<ActionResult<Inscription[]>> {
  try {
    const supabase = await createClient();

    // Récupérer l'organisation
    const orgId = await getCurrentUserOrganisationId();

    let query = supabase
      .from('inscriptions')
      .select('*')
      .order('created_at', { ascending: false });

    // Filtrer par organisation
    if (orgId !== undefined && orgId !== null) {
      query = query.eq('organisation_id', orgId);
    }

    const { data, error } = await query;

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, data: data as Inscription[] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur',
    };
  }
}

export async function approveInscription(inscriptionId: string): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    // Vérifier que c'est un admin
    const isAdmin = await isAdminOrAdminSystem();
    if (!isAdmin) {
      return { success: false, error: 'Accès refusé' };
    }

    // Récupérer l'organisation
    const orgId = await getCurrentUserOrganisationId();

    // Vérifier que l'inscription appartient à la même organisation
    const { data: inscription } = await supabase
      .from('inscriptions')
      .select('organisation_id')
      .eq('id', inscriptionId)
      .single();

    if (orgId && inscription?.organisation_id !== orgId) {
      return { success: false, error: 'Inscription d\'une autre organisation' };
    }

    // Approuver l'inscription
    // ... reste du code

    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}
```

#### Cas Particuliers

**1. Fonctions pour Professeurs** (filtrent déjà par affectation) :
```typescript
// Ces fonctions utilisent les affectations_profs_classes
// Le filtre organisation n'est pas nécessaire car les RLS gèrent
// Exemple : professeur.ts, professeur-classes.ts
```

**2. Fonctions pour Parents** (filtrent déjà par parent_eleves) :
```typescript
// Ces fonctions utilisent parent_eleves pour filtrer
// Le filtre organisation n'est pas nécessaire
// Exemple : parent.ts
```

**3. Fonctions de Mutation (CREATE, UPDATE, DELETE)** :
```typescript
export async function createEleve(data: EleveFormData): Promise<ActionResult> {
  const supabase = await createClient();
  const orgId = await getCurrentUserOrganisationId();

  // Assigner l'organisation lors de la création
  const insertData = {
    ...data,
    organisation_id: orgId // Auto-assigner l'organisation
  };

  const { error } = await supabase.from('eleves').insert(insertData);
  // ... reste du code
}

export async function updateEleve(id: string, data: EleveFormData): Promise<ActionResult> {
  const supabase = await createClient();
  const orgId = await getCurrentUserOrganisationId();

  // Vérifier que l'élève appartient à la même organisation
  const { data: eleve } = await supabase
    .from('eleves')
    .select('organisation_id')
    .eq('id', id)
    .single();

  if (orgId && eleve?.organisation_id !== orgId) {
    return { success: false, error: 'Élève d\'une autre organisation' };
  }

  const { error } = await supabase
    .from('eleves')
    .update(data)
    .eq('id', id);
  // ... reste du code
}
```

**Note** : Ces modifications sont **OPTIONNELLES** car les RLS policies bloquent déjà l'accès au niveau DB. Elles ajoutent une couche de sécurité "defense in depth" et peuvent améliorer les performances en évitant des requêtes inutiles.

### API Routes à Vérifier

Les routes suivantes devraient déjà fonctionner grâce aux RLS, mais vérifier :

- `/api/admin-system/update-roles/route.ts` - ✅ OK (utilise les comptes déjà filtrés)
- `/api/admin-system/update-professeur/route.ts` - ✅ OK
- `/api/admin-system/update-email/route.ts` - Vérifier filtre organisation
- `/api/admin-system/toggle-status/route.ts` - Vérifier filtre organisation
- `/api/attendance/*` - ✅ RLS gère
- `/api/justification/*` - ✅ RLS gère
- `/api/admin/*` - Vérifier au cas par cas

## 🚨 Points Critiques

### 1. SuperAdmins avec organisation_id = NULL
Un SuperAdmin avec `organisation_id IS NULL` voit **TOUTES** les organisations.
C'est utile pour un compte master, mais dangereux.

**Recommandation** : Tous les SuperAdmins doivent avoir une organisation assignée.

### 2. Création de Nouveaux Comptes
L'API `/api/admin-system/create-user` assigne automatiquement l'organisation du créateur.
**Tester** : Un SuperAdmin Arabe ne peut créer que des comptes Arabe.

### 3. Inscriptions Publiques
Les triggers auto-assignent l'organisation selon `formule_inscription`.
**Vérifier** : Les 4 formules sont correctement mappées :
- "Arabe" → Filière Arabe
- "Coran Homme" → Filière Qoran
- "Coran Femme" → Filière Qoran
- "Coran Enfant" → Filière Qoran

### 4. RLS Policies
Les politiques RLS sont la **première ligne de défense**.
Si les RLS sont désactivées ou mal configurées, la séparation échoue.

**Vérifier** : RLS est activé sur toutes les tables :
```sql
SELECT
  tablename,
  rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN (
    'eleves', 'classes', 'presences', 'professeur_accounts',
    'inscriptions', 'recitations_coran', 'deductions_points',
    'solde_points_eleves', 'justifications', 'prises_en_charge',
    'affectations_profs_classes', 'sessions_cours', 'parent_eleves',
    'bareme_comportement', 'punitions', 'professeurs'
  );
-- rowsecurity doit être TRUE pour toutes
```

## 📊 Checklist de Validation Finale

- [ ] Migrations SQL appliquées sans erreur
- [ ] Les 2 organisations existent dans la table `organisations`
- [ ] Colonne `organisation_id` présente sur les 16 tables
- [ ] Les triggers auto-assignation fonctionnent
- [ ] Les 2 SuperAdmins ont leur organisation assignée
- [ ] SuperAdmin Qoran ne voit QUE les données Qoran
- [ ] SuperAdmin Arabe ne voit QUE les données Arabe
- [ ] Création de compte assigne la bonne organisation
- [ ] Inscription publique "Arabe" va à Filière Arabe
- [ ] Inscription publique "Coran X" va à Filière Qoran
- [ ] Les RLS policies sont activées sur toutes les tables
- [ ] Les professeurs voient uniquement leurs classes
- [ ] Les parents voient uniquement leurs enfants
- [ ] Aucune fuite de données entre organisations

## 🎯 Résultat Attendu

Après application complète :

1. **Séparation totale** : Un utilisateur d'une organisation ne peut JAMAIS voir les données d'une autre
2. **Auto-assignation** : Les nouvelles données sont automatiquement assignées à la bonne organisation
3. **Sécurité** : Les RLS policies empêchent l'accès cross-organisation au niveau DB
4. **Scalabilité** : Facile d'ajouter une 3ème organisation si besoin

## ⚠️ Rollback (en cas de problème)

Si les migrations causent des problèmes :

```sql
-- Supprimer les politiques RLS créées
DROP POLICY IF EXISTS "Admins can view students in their org" ON eleves;
-- ... (toutes les autres politiques)

-- Supprimer les triggers
DROP TRIGGER IF EXISTS trigger_auto_org_presences ON presences;
-- ... (tous les autres triggers)

-- Supprimer les colonnes organisation_id (ATTENTION : perte de données)
ALTER TABLE presences DROP COLUMN IF EXISTS organisation_id;
-- ... (toutes les autres tables)

-- Supprimer les fonctions
DROP FUNCTION IF EXISTS auto_assign_org_from_eleve();
DROP FUNCTION IF EXISTS auto_assign_org_from_classe();
DROP FUNCTION IF EXISTS auto_assign_org_from_creator();
DROP FUNCTION IF EXISTS is_admin_system();
DROP FUNCTION IF EXISTS is_admin_or_admin_system();

-- Supprimer la table organisations
DROP TABLE IF EXISTS organisations CASCADE;
```

## 📞 Support

En cas de problème :
1. Vérifier les logs Supabase
2. Vérifier les politiques RLS
3. Tester avec SQL directement avant de tester via l'app
4. Consulter `/docs/MULTI_ORGANISATION_SYSTEME.md` pour la doc complète
