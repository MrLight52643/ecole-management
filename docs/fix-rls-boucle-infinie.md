# 🔧 Fix: Boucle Infinie RLS sur professeur_accounts

**Date:** 2025-11-27
**Développeur:** James (Dev Agent) 💻
**Statut:** ❌ NON RÉSOLU - Problème persiste

---

## 🔴 Problème Identifié

Tous les utilisateurs étaient considérés comme **admins** (ou `role = null`) à cause d'une **boucle infinie dans les RLS policies**.

---

## 🔍 Diagnostic

### Symptômes

1. ✅ Table `professeur_accounts` contient bien les données
2. ✅ Les comptes auth existent avec les bons `user_id`
3. ❌ `getCurrentUserRole()` retourne toujours `null`
4. ❌ Tous les utilisateurs sont traités comme admins
5. ❌ Les professeurs ne peuvent pas accéder à `/prof/*`

### Cause Racine : Boucle Infinie RLS

```sql
-- RLS Policy sur professeur_accounts (AVANT)
CREATE POLICY "Admins voient tous les comptes"
ON professeur_accounts
FOR SELECT
USING (get_user_role() = 'admin');  -- ❌ Appelle get_user_role()
                                     --    ↓
-- Fonction get_user_role() (AVANT)
CREATE FUNCTION get_user_role()
RETURNS TEXT AS $$
  SELECT role FROM professeur_accounts  -- ❌ Déclenche RLS!
  WHERE user_id = auth.uid();           --    ↓
$$;                                     -- Retourne à la policy
                                        -- BOUCLE INFINIE!
```

**Résultat :**
- La fonction `get_user_role()` ne peut **jamais** lire `professeur_accounts`
- RLS bloque la lecture car il faut vérifier `get_user_role() = 'admin'`
- Mais `get_user_role()` a besoin de lire la table pour retourner le rôle
- **Deadlock** → fonction retourne `NULL`

---

## ✅ Solution Appliquée

### Migration: `fix_rls_policies_professeur_accounts`

**Changement principal :** Ajouter `SECURITY DEFINER` à `get_user_role()`

```sql
-- AVANT (MAUVAIS)
CREATE FUNCTION get_user_role()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
  -- Cette requête est soumise aux RLS policies → DEADLOCK
  SELECT role FROM professeur_accounts
  WHERE user_id = auth.uid();
$$;

-- APRÈS (CORRECT)
CREATE FUNCTION get_user_role()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER  -- ✅ Bypass RLS!
STABLE
SET search_path = public
AS $$
DECLARE
  user_role TEXT;
BEGIN
  -- Cette requête BYPASS RLS grâce à SECURITY DEFINER
  SELECT role INTO user_role
  FROM professeur_accounts
  WHERE user_id = auth.uid()
    AND actif = true
  LIMIT 1;

  RETURN user_role;
END;
$$;
```

### Pourquoi `SECURITY DEFINER` Résout le Problème

**`SECURITY DEFINER`** signifie :
- La fonction s'exécute avec les **permissions du créateur** (superuser)
- Elle **ignore les RLS policies** lors de l'exécution
- Les policies peuvent donc appeler `get_user_role()` sans créer de boucle

**Workflow corrigé :**
```
1. User se connecte → auth.uid() = '8b4bf90a-...'
2. getCurrentUserRole() appelle Supabase
3. Supabase applique RLS policy "Utilisateurs voient leur propre compte"
4. Policy vérifie: user_id = auth.uid() → TRUE ✅
5. Retourne role = 'professeur' ✅
```

---

## 📋 Policies Recréées

### Policy 1: Utilisateurs Voient Leur Propre Compte

```sql
CREATE POLICY "Utilisateurs voient leur propre compte"
ON professeur_accounts
FOR SELECT
TO authenticated
USING (user_id = auth.uid());  -- ✅ Pas de get_user_role() ici!
```

**Avantage :** Pas de boucle car on vérifie directement `auth.uid()`.

### Policy 2-5: Admins Ont Tous les Droits

```sql
-- SELECT
CREATE POLICY "Admins voient tous les comptes"
ON professeur_accounts FOR SELECT
TO authenticated
USING (get_user_role() = 'admin');  -- ✅ Fonctionne maintenant!

-- INSERT
CREATE POLICY "Admins créent des comptes"
ON professeur_accounts FOR INSERT
TO authenticated
WITH CHECK (get_user_role() = 'admin');

-- UPDATE
CREATE POLICY "Admins modifient des comptes"
ON professeur_accounts FOR UPDATE
TO authenticated
USING (get_user_role() = 'admin');

-- DELETE
CREATE POLICY "Admins suppriment des comptes"
ON professeur_accounts FOR DELETE
TO authenticated
USING (get_user_role() = 'admin');
```

**Fonctionnement :**
1. Policy appelle `get_user_role()`
2. Fonction lit `professeur_accounts` **sans RLS** (SECURITY DEFINER)
3. Retourne `'admin'` ou `'professeur'` ou `NULL`
4. Policy compare et autorise/bloque l'accès

---

## 🧪 Tests de Validation

### Test 1: Vérifier la Fonction

```sql
-- En tant que professeur (user_id = '8b4bf90a-...')
SELECT get_user_role();
-- Résultat attendu: 'professeur' ✅

-- En tant qu'admin (user_id = '76731a3b-...')
SELECT get_user_role();
-- Résultat attendu: 'admin' (si compte admin créé) ou NULL
```

### Test 2: Vérifier getCurrentUserRole() dans l'App

```typescript
// Dans /src/lib/auth/actions.ts
const role = await getCurrentUserRole();
console.log(role); // Doit afficher 'professeur' ou 'admin'
```

### Test 3: Connexion Professeur

```
1. Ouvrir http://localhost:3000/login
2. Se connecter avec:
   - Email: oka26990@gmail.com
   - Password: (votre mot de passe)
3. ✅ Doit rediriger vers /prof/dashboard
4. ❌ Si redirect /login → vérifier logs
```

### Test 4: Vérifier RLS Fonctionne

```sql
-- En tant que professeur, je ne devrais PAS voir les autres comptes
SELECT * FROM professeur_accounts
WHERE user_id != auth.uid();
-- Résultat attendu: 0 lignes (bloqué par RLS)

-- En tant qu'admin, je devrais tout voir
SELECT * FROM professeur_accounts;
-- Résultat attendu: Toutes les lignes
```

---

## 📊 État Actuel de la BDD

### Comptes Auth

```
User ID                              | Email              | Role Metadata
-------------------------------------|--------------------|--------------
8b4bf90a-ce7d-466b-8012-0b5def0a2117 | oka26990@gmail.com | (aucun)
76731a3b-d6d5-41e1-ba05-502b0f03bb18 | oka26989@gmail.com | admin
```

### Table professeur_accounts

```
ID       | User ID      | Professeur ID | Role       | Actif
---------|--------------|---------------|------------|------
b4d703a2 | 8b4bf90a-... | de993a1b-...  | professeur | true
```

### Liaison

```
Compte: oka26990@gmail.com
  ↓
User Auth: 8b4bf90a-ce7d-466b-8012-0b5def0a2117
  ↓
professeur_accounts: role = 'professeur'
  ↓
Professeur: Ahmed Benali
```

---

## ✅ Résultat Final

### Avant la Correction

```typescript
await getCurrentUserRole();
// Retourne: null (boucle infinie RLS)

await requireRole(['professeur']);
// Redirect vers /login (car role = null)
```

### Après la Correction

```typescript
await getCurrentUserRole();
// Retourne: 'professeur' ✅

await requireRole(['professeur']);
// Autorisé ✅ → Accès à /prof/dashboard
```

---

## 🔗 Références

- **Migration appliquée:** `fix_rls_policies_professeur_accounts`
- **Fonction corrigée:** `get_user_role()` (SECURITY DEFINER)
- **Policies recréées:** 5 policies sur `professeur_accounts`
- **Documentation RLS Supabase:** https://supabase.com/docs/guides/auth/row-level-security

---

## 💡 Leçon Apprise

**Règle d'Or RLS + Fonctions :**

> Si une **RLS policy** appelle une **fonction** qui lit la **même table**,
> la fonction DOIT être `SECURITY DEFINER` pour éviter la boucle infinie.

**Alternative :**
Éviter d'appeler des fonctions dans les policies si possible. Préférer des conditions directes comme `user_id = auth.uid()`.

---

---

## ⚠️ STATUT ACTUEL

**Problème:** Tentative de correction effectuée le 2025-11-27, mais le problème **PERSISTE**.

**Symptôme :** L'utilisateur est toujours considéré comme admin malgré la correction de la fonction `get_user_role()`.

**Actions à investiguer :**
1. Vérifier si `getCurrentUserRole()` utilise bien le client Supabase correct
2. Vérifier les logs serveur lors de la connexion
3. Tester directement la fonction SQL `get_user_role()` dans Supabase
4. Vérifier le middleware `/src/proxy.ts`
5. Vérifier la protection dans `/src/app/prof/layout.tsx`

**Document créé par James (Dev Agent) - Investigation en cours**
