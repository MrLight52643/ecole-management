# Guide Complet : RLS et Mise en Production

**Date dernière mise à jour :** 2025-12-18
**Projet :** ecole-management
**Supabase Project ID :** mxhvcgxzjrophndsklmb

---

## 🎯 ÉTAT ACTUEL - SESSION EN COURS (2025-12-18)

### ✅ Progrès RLS : 10/20 tables sécurisées

**Tables AVEC RLS activé (10) :**
1. ✅ `organisations` - 2 policies (authenticated + public)
2. ✅ `classes` - 2 policies (admin + professeur)
3. ✅ `affectations_profs_classes` - 2 policies (admin + professeur)
4. ✅ `eleves` - 3 policies (admin + professeur + parent)
5. ✅ `parent_eleves` - 3 policies (admin + professeur + parent)
6. ✅ `presences` - 3 policies (admin + professeur READ/WRITE + parent READ)
7. ✅ `justifications` - 3 policies (admin CRUD + professeur INSERT/READ + parent INSERT/READ)
8. ✅ `professeurs` - 4 policies (admin CRUD + professeur READ/UPDATE own + parent READ)
9. ✅ `sessions_cours` - 3 policies (admin CRUD + professeur CRUD own + parent READ)
10. ✅ `recitations_coran` - 3 policies (admin CRUD + professeur CRUD own + parent READ) ✨ NOUVEAU

**Tables SANS RLS (10 restantes) :**
- `inscriptions` ⬅️ **PRIORITÉ #1 PROCHAINE**
- `prises_en_charge`
- `bareme_comportement`
- `deductions_points`
- `solde_points_eleves`
- `punitions`
- `historique_actions_admin`
- `parametres_systeme`
- `points_comportement`
- `professeur_accounts` (reste SANS RLS - table système)

---

## 🆕 NOUVELLES FONCTIONNALITÉS AJOUTÉES

### Page Justifications Professeur
**Route :** `/prof/justifications`

**Fonctionnalités :**
- ✅ **Onglet "Absences à justifier"** : Liste des absences non justifiées avec possibilité de soumettre une justification
- ✅ **Onglet "Justifications soumises"** : Suivi des justifications soumises (en attente/validée/refusée)
- ✅ **Workflow complet** : Prof soumet → Admin valide/refuse
- ✅ **Actions serveur créées** :
  - `getAbsencesNonJustifiees()` : Récupère les absences sans justification
  - `soumettreJustification()` : Permet au prof/parent de justifier une absence

**Note importante :** Seul l'admin peut valider/refuser les justifications. Le prof peut uniquement soumettre.

---

## ⚠️ MODIFICATIONS TEMPORAIRES EN COURS

### 🚨 Rate Limiting DÉSACTIVÉ

**Fichier :** `/mnt/c/Users/oka26/ecole-management/src/lib/security/rate-limit.ts`

**Fonction `isRateLimited()` modifiée :**
```typescript
export async function isRateLimited(...): Promise<boolean> {
  // 🚨 RATE LIMITING TEMPORAIREMENT DÉSACTIVÉ POUR TESTS RLS 🚨
  return false;

  /* CODE ORIGINAL EN COMMENTAIRE - À RÉACTIVER APRÈS TESTS */
}
```

**⚠️ IMPORTANT :** Réactiver le rate limiting AVANT mise en production !

**Commande pour réactiver :**
1. Ouvrir `/mnt/c/Users/oka26/ecole-management/src/lib/security/rate-limit.ts`
2. Supprimer `return false;`
3. Décommenter le code original (lignes 74-93)
4. Redémarrer le serveur

---

## 📋 STRATÉGIE RLS ADOPTÉE : Approche Simple

### Principes de base

1. **`professeur_accounts`** reste **SANS RLS** (table système)
2. **Toutes les autres tables** utilisent `professeur_accounts` dans leurs policies
3. **Pas de dépendance circulaire**

### Règles par rôle

**Admin :**
- Accès complet dans leur `organisation_id`
- CRUD sur toutes les tables de leur organisation

**Professeur :**
- Lecture dans leur `organisation_id`
- Modification limitée (selon la table)

**Parent :**
- **APPROCHE SIMPLE :** Pas de policy sur certaines tables (filtrage via code)
- Accès uniquement à leurs enfants (via `parent_eleves`)

---

## 🔄 PROCÉDURE TABLE PAR TABLE (À SUIVRE)

### Template de Workflow

Pour **CHAQUE** table restante, suivre ces étapes :

#### Étape 1 : Analyse Structure
```sql
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'NOM_TABLE'
ORDER BY ordinal_position
LIMIT 15;
```

#### Étape 2 : Définir Policies

**Policy Admin (standard) :**
```sql
CREATE POLICY "Admins: Full access to NOM_TABLE"
ON NOM_TABLE FOR ALL TO authenticated
USING (
  organisation_id IN (
    SELECT organisation_id
    FROM professeur_accounts
    WHERE user_id = auth.uid()
    AND (active_role = 'admin' OR role = 'admin')
  )
);
```

**Policy Professeur (adapter selon besoin) :**
```sql
CREATE POLICY "Profs: Read NOM_TABLE"
ON NOM_TABLE FOR SELECT TO authenticated
USING (
  organisation_id IN (
    SELECT organisation_id
    FROM professeur_accounts
    WHERE user_id = auth.uid()
    AND (active_role = 'professeur' OR role = 'professeur')
  )
);
```

**Policy Parent (selon table) :**
- Si accès direct nécessaire → créer policy
- Sinon → laisser filtrage code

#### Étape 3 : Appliquer Migration
```sql
-- Migration RLS pour NOM_TABLE
ALTER TABLE NOM_TABLE ENABLE ROW LEVEL SECURITY;

-- Ajouter policies ci-dessus
```

#### Étape 4 : Tests Obligatoires

**Test 1 : Admin**
1. Se connecter en admin
2. Vérifier accès lecture/écriture
3. Créer/modifier/supprimer un élément test

**Test 2 : Professeur**
1. Se connecter en professeur
2. Vérifier accès lecture
3. Tenter modification (doit échouer si READ ONLY)

**Test 3 : Parent**
1. Se connecter en parent
2. Vérifier accès approprié
3. Tester filtrage (ne voit QUE ses enfants)

**Si TOUS les tests passent** → Marquer table validée ✅
**Si échec** → Désactiver RLS, ajuster policies, re-tester

---

## 📊 TABLES PRIORITAIRES (Ordre Recommandé)

### Priorité HAUTE (Données sensibles)

1. ✅ **`eleves`** - Données personnelles élèves **[COMPLÉTÉ]**
   - Policy Admin : CRUD organisation ✅
   - Policy Prof : READ organisation ✅
   - Policy Parent : READ leurs enfants uniquement ✅

2. ✅ **`parent_eleves`** - Liens parent-enfant **[COMPLÉTÉ]**
   - Policy Admin : CRUD organisation ✅
   - Policy Parent : READ leurs liens ✅

3. ✅ **`presences`** - Présences/absences **[COMPLÉTÉ]**
   - Policy Admin : CRUD organisation ✅
   - Policy Prof : CRUD dans leur organisation (ils font l'appel) ✅
   - Policy Parent : READ leurs enfants uniquement ✅

4. ✅ **`justifications`** - Justificatifs absences **[COMPLÉTÉ]**
   - Policy Admin : CRUD + validation/refus ✅
   - Policy Prof : INSERT (soumettre justification) + READ ✅
   - Policy Parent : INSERT (soumettre justification) + READ ✅
   - **Note :** Seul l'admin peut valider/refuser les justifications

### Priorité MOYENNE (Gestion pédagogique)

5. ✅ **`professeurs`** - Professeurs **[COMPLÉTÉ]**
   - Policy Admin : CRUD organisation ✅
   - Policy Prof : READ organisation + UPDATE propre profil ✅
   - Policy Parent : READ organisation ✅
6. ✅ **`sessions_cours`** - Sessions cours **[COMPLÉTÉ]**
   - Policy Admin : CRUD organisation ✅
   - Policy Prof : CRUD leurs propres sessions ✅
   - Policy Parent : READ sessions des classes de leurs enfants ✅
7. **`recitations_coran`** - Suivi récitations
8. **`deductions_points`** - Points comportement
9. **`punitions`** - Punitions

### Priorité BASSE (Configuration)

10. **`inscriptions`** - Demandes inscription
11. **`prises_en_charge`** - Aides financières
12. **`bareme_comportement`** - Barème points
13. **`solde_points_eleves`** - Soldes points
14. **`historique_actions_admin`** - Logs admin
15. **`parametres_systeme`** - Config système
16. **`points_comportement`** - Points attribués

---

## 🧪 CHECKLIST TESTS PAR TABLE

### Avant chaque table

- [ ] Lire structure table (colonnes, types)
- [ ] Identifier colonne `organisation_id`
- [ ] Définir policies appropriées
- [ ] Demander validation utilisateur

### Après migration

- [ ] Rafraîchir navigateur (`Ctrl + Shift + R`)
- [ ] Tester connexion admin
- [ ] Tester connexion professeur
- [ ] Tester connexion parent
- [ ] Vérifier filtrage données
- [ ] Vérifier CRUD selon rôle

### Si échec

- [ ] Désactiver RLS sur table
- [ ] Analyser logs Supabase
- [ ] Ajuster policies
- [ ] Re-activer RLS
- [ ] Re-tester

---

## 🚨 PROBLÈMES CONNUS & SOLUTIONS

### Problème 1 : Rate Limiting Bloque Tests

**Symptôme :** `429 Too Many Requests` au login

**Solution temporaire :** Rate limiting désactivé (voir section ci-dessus)

**Solution permanente :** Redémarrer serveur vide cache
```bash
Ctrl + C
npm run dev
```

### Problème 2 : Erreur AdminLayout au Changement Rôle

**Symptôme :** `Failed to execute 'measure' on 'Performance'`

**Cause :** Cache React lors changement admin → parent → admin

**Solution :** Rafraîchir avec `Ctrl + Shift + R`

### Problème 3 : Policies Trop Strictes

**Symptôme :** Admin/Prof ne voient aucune donnée après RLS

**Cause :** Policy bloque même utilisateurs légitimes

**Solution :**
1. Vérifier que `active_role` OU `role` est bien rempli
2. Tester policy en SQL d'abord
3. Utiliser `organisation_id` direct (pas de sous-requête complexe)

---

## 📝 COMMANDES SQL UTILES

### Vérifier État RLS

```sql
-- Voir toutes tables avec statut RLS
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;
```

### Compter Policies

```sql
-- Policies par table
SELECT tablename, COUNT(*) as nb_policies
FROM pg_policies
WHERE schemaname = 'public'
GROUP BY tablename
ORDER BY tablename;
```

### Lister Policies Table

```sql
-- Voir policies d'une table
SELECT policyname, cmd, qual, with_check
FROM pg_policies
WHERE tablename = 'NOM_TABLE';
```

### Désactiver RLS Table

```sql
ALTER TABLE NOM_TABLE DISABLE ROW LEVEL SECURITY;
```

### Supprimer Policy

```sql
DROP POLICY IF EXISTS "Policy Name" ON NOM_TABLE;
```

---

## 🎯 PROCHAINES ÉTAPES IMMÉDIATES

### 1. Tester Tables Actuelles (classes + affectations)

**Actions :**
1. Se connecter en **admin** → Vérifier `/admin/classes`
2. Se connecter en **professeur** → Vérifier classes visibles
3. Se connecter en **parent** → Vérifier pas d'erreur

**Si OK** → Passer à table suivante
**Si KO** → Analyser logs, ajuster policies

### 2. Table Suivante : `eleves`

**Structure attendue :**
- `id`, `nom`, `prenom`, `classe_id`, `organisation_id`, `actif`

**Policies à créer :**
1. Admin : CRUD complet organisation
2. Prof : READ organisation
3. Parent : READ leurs enfants (via `parent_eleves`)

**Migration :**
```sql
ALTER TABLE eleves ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins: Full access to eleves"...
CREATE POLICY "Profs: Read eleves"...
CREATE POLICY "Parents: Read their children"...
```

### 3. Continuer Table par Table

**Workflow :**
1. Analyser structure
2. Proposer policies
3. Demander validation utilisateur
4. Appliquer migration
5. Tester 3 rôles
6. Valider ✅ ou corriger ❌
7. Table suivante

---

## ⚠️ RAPPELS CRITIQUES AVANT REPRISE

### Fichier Modifié (À Restaurer Après Tests)

**`/mnt/c/Users/oka26/ecole-management/src/lib/security/rate-limit.ts`**
- Rate limiting désactivé temporairement
- ⚠️ **NE PAS OUBLIER DE RÉACTIVER AVANT PRODUCTION !**

### État Supabase

**Tables RLS ON (9) :**
- `organisations`
- `classes`
- `affectations_profs_classes`
- `eleves`
- `parent_eleves`
- `presences`
- `justifications`
- `professeurs`
- `sessions_cours` ✨

**Tables RLS OFF (11) :** Toutes les autres

### Comptes Test

**Admin :** `76731a3b-d6d5-41e1-ba05-502b0f03bb18` (mehedhbiali78@gmail.com)
**Prof :** `5cb5a19b-cda7-49ca-a957-0cbd4320cf70` (ujok1662@gmail.com)
**Parent :** `ac4a8c66-fa95-4e7f-b649-e92633176823` (oka26990@gmail.com)

---

## 📚 RÉFÉRENCES RAPIDES

**Guide Original :** Voir sections ci-dessous pour contexte historique

**Supabase Dashboard :** https://supabase.com/dashboard/project/mxhvcgxzjrophndsklmb

**Commande Test SQL :**
```sql
-- Tester policy pour utilisateur spécifique
SET LOCAL role authenticated;
SET LOCAL request.jwt.claims TO '{"sub": "USER_ID_ICI"}';
SELECT * FROM NOM_TABLE;
```

---

---

# SECTIONS HISTORIQUES (CONTEXTE)

Les sections ci-dessous contiennent l'historique complet du diagnostic et travail initial.
Elles sont conservées pour référence mais l'état actuel est décrit ci-dessus.

---

## 🎯 Contexte Initial

### Objectif
Préparer l'application pour la mise en production avec :
- ✅ Sécurité renforcée (RLS Supabase)
- ✅ Build de production fonctionnel
- ✅ Configuration des variables d'environnement
- ⏳ Déploiement sur Vercel

### Demande Utilisateur
> "J'aimerais mettre en production cette application. Je veux d'abord que tu notes tous les points de sécurité."

---

## 🔍 Problème Identifié (Session Précédente)

### Symptôme
**Impossible de se connecter** après activation RLS :
```
Runtime Error: An unexpected response was received from the server.
```

### Diagnostic Complet

#### 1. Logs Serveur
- ✅ Login backend **réussit** (200 OK)
- ✅ User authentifié : `76731a3b-d6d5-41e1-ba05-502b0f03bb18`
- ❌ `getCurrentUserRole()` échoue après login

#### 2. Logs Détaillés `getCurrentUserRole()`
```
🔍 Step 1: Creating normal client... ✅
🔍 Step 2: Getting authenticated user... ✅
🔍 Step 3: Creating SERVICE client... ✅
🔍 Step 4: Querying professeur_accounts... ❌
   - Query WITHOUT single() returned 0 rows
   - All accounts: []
```

#### 3. Cause Racine
**RLS activé SANS policies = Accès bloqué par défaut**

Même avec `service_role_key`, la query retournait 0 lignes car :
- ✅ RLS activé sur `professeur_accounts`
- ❌ Toutes les policies supprimées (test diagnostic)
- ❌ Aucune policy permettant l'accès → **DENY BY DEFAULT**

### Solution Appliquée
```sql
ALTER TABLE professeur_accounts DISABLE ROW LEVEL SECURITY;
```

**Résultat :** Connexion fonctionne maintenant ✅

---

## 🛠️ Travail Effectué (Session Précédente)

### 1. Activation RLS Initiale (Annulée)

**20 tables testées :**
- Toutes activées puis désactivées suite aux problèmes

### 2. Modifications du Code

#### Fichier : `src/lib/supabase/server.ts`

**Ajout de `createServiceClient()` :**
```typescript
export async function createServiceClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // No-op for service role client
          }
        },
      },
    }
  );
}
```

**Pourquoi ?** Pour bypass RLS lors des vérifications d'authentification système.

---

## 🏗️ Architecture de Sécurité Finale

### Tables Système (SANS RLS)
```
professeur_accounts  ❌ RLS (géré par service_role_key)
```

### Tables Données (AVEC RLS)
```
organisations        ✅ RLS
classes              ✅ RLS
affectations_...     ✅ RLS
eleves               ⏳ À faire
[...15 autres...]    ⏳ À faire
```

---

## 🚀 Procédure de Déploiement (Après RLS Complet)

### Étape 1 : Finaliser RLS
```bash
# 1. Terminer les 17 tables restantes
# 2. Tester chaque table (admin/prof/parent)
# 3. Vérifier advisors Supabase
```

### Étape 2 : Réactiver Rate Limiting
```typescript
// Dans src/lib/security/rate-limit.ts
// Supprimer return false;
// Décommenter code original
```

### Étape 3 : Build de Production
```bash
npm run build
# ✅ 0 erreurs
# ✅ 0 warnings
```

### Étape 4 : Configurer Vercel
```bash
# Variables d'environnement à ajouter :
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
SUPABASE_JWT_SECRET
ADMIN_SYSTEM_SECRET
NEXT_PUBLIC_APP_URL (URL production)
```

### Étape 5 : Déployer
```bash
vercel --prod
```

### Étape 6 : Configurer Supabase
```bash
# Dashboard Supabase → Authentication → URL Configuration
Site URL: https://ton-domaine.vercel.app
Redirect URLs:
  - https://ton-domaine.vercel.app/auth/callback
  - https://ton-domaine.vercel.app/login
```

---

## ✅ Checklist de Production

### Sécurité
- [x] Tables système identifiées (professeur_accounts)
- [x] RLS activé sur 9/20 tables (organisations, classes, affectations_profs_classes, eleves, parent_eleves, presences, justifications, professeurs, sessions_cours)
- [ ] RLS activé sur 11/20 tables restantes
- [x] Policies testées (admin/prof/parent) pour les 9 tables complétées
- [x] Service role key configuré
- [x] Middleware role-based access control
- [ ] Rate limiting réactivé ⚠️
- [ ] Backups Supabase activés

### Performance
- [x] Build de production réussi (0 warnings)
- [x] Pages en mode `force-dynamic`
- [ ] Tests de performance (Lighthouse)

### Déploiement
- [ ] Variables d'environnement Vercel configurées
- [ ] Supabase Site URL configuré
- [ ] Supabase Redirect URLs configurés
- [ ] Premier déploiement réussi
- [ ] Tests post-déploiement (login admin/prof/parent)

### Documentation
- [x] Guide RLS complet mis à jour
- [x] Architecture de sécurité documentée
- [x] Procédure table par table définie

---

**Document créé le :** 2025-12-16
**Dernière mise à jour :** 2025-12-17
**Version :** 2.0 (Session en cours)
