# 🔧 Fix: Problème Comptes Professeurs

**Date:** 2025-11-27
**Développeur:** James (Dev Agent) 💻

---

## 🔴 Problème Identifié

Les comptes professeurs créés avec `create-professeur-simple.ts` ne fonctionnent PAS car :

1. ❌ Le script crée uniquement le compte dans `auth.users`
2. ❌ Il ne crée PAS l'entrée dans la table `professeur_accounts`
3. ❌ La fonction `getCurrentUserRole()` retourne `null` → bloque l'accès `/prof/*`

---

## 🔍 Diagnostic Technique

### Script Défectueux: `create-professeur-simple.ts`

```typescript
// Lignes 50-59
const { data, error } = await supabase.auth.signUp({
  email,
  password,
  options: {
    data: {
      role: 'professeur',  // ❌ Stocké dans auth.users.raw_user_meta_data SEULEMENT
    },
  },
});

// ❌ PAS de création dans professeur_accounts
```

### Fonction Auth: `getCurrentUserRole()`

```typescript
// /src/lib/auth/actions.ts ligne 173-198
export async function getCurrentUserRole() {
  const { data: account } = await supabase
    .from('professeur_accounts')  // ❌ Table VIDE
    .select('role')
    .eq('user_id', user.id)
    .single();

  return account?.role ?? null;  // Retourne NULL car aucune entrée
}
```

### Résultat

```typescript
// Protection routes /prof/*
await requireRole(['professeur']); // Échoue car role = null
redirect('/login'); // ❌ Bloqué
```

---

## ✅ Solution 1 - Utiliser le Bon Script

### Script Correct: `create-professeur.ts`

```bash
cd /mnt/c/Users/oka26/ecole-management
npx tsx scripts/create-professeur.ts
```

**Ce script fait :**
1. ✅ Liste les professeurs de la BDD
2. ✅ Crée le compte auth
3. ✅ **Crée l'entrée `professeur_accounts` avec role='professeur'**

**Workflow complet :**
```typescript
// 1. Créer compte auth (lignes 97-106)
const { data: authData } = await supabase.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
});

// 2. Créer lien professeur_accounts (lignes 121-128)
await supabase.from('professeur_accounts').insert({
  user_id: authData.user.id,
  professeur_id: selectedProf.id,
  role: 'professeur',  // ✅ Role stocké dans la bonne table
  actif: true,
});
```

---

## 🔧 Solution 2 - Réparer Comptes Existants

Si vous avez déjà créé des comptes avec `create-professeur-simple.ts`, voici comment les réparer :

### Étape 1: Identifier les Comptes Auth

```sql
-- Lister tous les users auth
SELECT
  id as user_id,
  email,
  raw_user_meta_data->>'role' as role_metadata,
  created_at
FROM auth.users
ORDER BY created_at DESC;
```

### Étape 2: Choisir un Professeur

```sql
-- Lister les professeurs disponibles
SELECT
  id as professeur_id,
  nom,
  prenom,
  email
FROM professeurs
WHERE actif = true
ORDER BY nom;
```

### Étape 3: Créer l'Entrée Manuellement

```sql
-- Remplacer les UUID par les valeurs réelles
INSERT INTO professeur_accounts (user_id, professeur_id, role, actif)
VALUES (
  'user-id-from-step-1',      -- UUID du compte auth
  'professeur-id-from-step-2', -- UUID du professeur
  'professeur',                -- Role
  true                         -- Actif
);
```

### Exemple Concret

```sql
-- Exemple avec valeurs fictives
INSERT INTO professeur_accounts (user_id, professeur_id, role, actif)
VALUES (
  'a1b2c3d4-e5f6-7890-abcd-ef1234567890',  -- User auth créé
  'prof123-4567-89ab-cdef-0123456789ab',   -- Ahmed Benali
  'professeur',
  true
);
```

### Vérification

```sql
-- Vérifier que l'entrée est créée
SELECT
  pa.id,
  pa.user_id,
  pa.role,
  p.nom,
  p.prenom
FROM professeur_accounts pa
JOIN professeurs p ON p.id = pa.professeur_id
WHERE pa.actif = true;
```

---

## 📊 État Actuel de la BDD

### Table `professeurs` (3 entrées)

```
id                                   | nom         | prenom  | email
-------------------------------------|-------------|---------|------------------------
prof-1-uuid                          | Benali      | Ahmed   | ahmed.benali@ecole.com
prof-2-uuid                          | Moussaoui   | Fatima  | fatima.moussaoui@ecole.com
prof-3-uuid                          | El Amrani   | Youssef | youssef.elamrani@ecole.com
```

### Table `professeur_accounts` (0 entrées)

```sql
SELECT * FROM professeur_accounts;
-- []
```

**Résultat :** Aucun compte professeur fonctionnel actuellement.

---

## 🎯 Recommandations

### Priorité 1 - Créer un Compte Test

```bash
# Utiliser le BON script
npx tsx scripts/create-professeur.ts

# Exemple de saisie:
# Choisir professeur: 1 (Ahmed Benali)
# Email: ahmed@test.com
# Password: Test123!
```

### Priorité 2 - Supprimer le Mauvais Script

```bash
# Renommer pour éviter confusions futures
mv scripts/create-professeur-simple.ts scripts/create-professeur-simple.ts.DEPRECATED
```

### Priorité 3 - Documenter pour les Autres Admins

**Ajouter dans README.md :**

```markdown
## Création Comptes Professeurs

⚠️ **IMPORTANT:** Utiliser UNIQUEMENT le script `create-professeur.ts`

\`\`\`bash
npx tsx scripts/create-professeur.ts
\`\`\`

❌ **NE PAS utiliser** `create-professeur-simple.ts` (déprécié)
```

---

## 🧪 Tests de Validation

### Test 1: Vérifier le Rôle

```typescript
// Se connecter avec le compte créé
// Puis vérifier le rôle

const role = await getCurrentUserRole();
console.log(role); // Doit afficher "professeur"
```

### Test 2: Accès Dashboard

```
URL: http://localhost:3000/login
→ Connexion avec email/password
→ Doit rediriger vers /prof/dashboard
→ ❌ Si redirect /login = problème persiste
```

### Test 3: Requête BDD

```sql
-- Vérifier que l'entrée existe
SELECT
  pa.role,
  u.email,
  p.nom,
  p.prenom
FROM professeur_accounts pa
JOIN auth.users u ON u.id = pa.user_id
JOIN professeurs p ON p.id = pa.professeur_id
WHERE pa.actif = true;

-- Doit retourner AU MOINS 1 ligne
```

---

## 📝 Checklist Dépannage

Si un professeur ne peut pas se connecter:

- [ ] Vérifier que le compte auth existe (`SELECT * FROM auth.users WHERE email = '...'`)
- [ ] Vérifier que l'entrée `professeur_accounts` existe
- [ ] Vérifier que `user_id` correspond bien
- [ ] Vérifier que `role = 'professeur'` (pas 'admin')
- [ ] Vérifier que `actif = true`
- [ ] Tester `getCurrentUserRole()` pour ce user
- [ ] Vérifier les RLS policies sur `professeur_accounts`

---

## 🔗 Références

- **Script correct:** `/scripts/create-professeur.ts`
- **Fonction auth:** `/src/lib/auth/actions.ts` ligne 173
- **Protection routes:** `/src/app/prof/layout.tsx` ligne 7
- **Table BDD:** `professeur_accounts` (schema public)

---

**Document généré le 2025-11-27 par James (Dev Agent)**
