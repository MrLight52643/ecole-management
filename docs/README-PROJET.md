# 📚 README PROJET - École Management

**Document Master de Référence**
**Date:** 2025-11-28
**Projet:** Application de Gestion École Coranique
**Version:** 1.0.0

> ⚠️ **IMPORTANT:** Ce document contient TOUT ce qu'un développeur doit savoir pour travailler sur ce projet. Lisez-le EN ENTIER avant de commencer.

---

## 🎯 VUE D'ENSEMBLE RAPIDE

### Qu'est-ce que c'est ?
Application web complète pour gérer une école coranique (400-500 élèves) :
- **Admin** : Gestion élèves, classes, inscriptions, présences, statistiques
- **Professeur** : Appel présences ultra-rapide, suivi élèves
- **Parent** : Consultation présences enfant, justifications (futur)

### Stack Technique
```
Frontend:  Next.js 16 + React 19 + TypeScript 5.9 + TailwindCSS v4
Backend:   Supabase (PostgreSQL + Auth + RLS + Storage)
UI:        ShadCN UI + Lucide Icons + Recharts
Validation: Zod + React Hook Form
Dates:     date-fns
```

### État Actuel
```
✅ Phase 0-5: MVP Admin 100% COMPLET
✅ Phase 6:   Interface Professeur 100% COMPLET
🔴 Phase 7:   Interface Parent NON DÉMARRÉE
🔴 Phase 8:   API WhatsApp Business NON DÉMARRÉE
```

---

## 📁 STRUCTURE DU PROJET

```
ecole-management/
├── src/
│   ├── app/                          # Pages Next.js (App Router)
│   │   ├── (auth)/
│   │   │   └── login/                # Page connexion
│   │   ├── admin/                    # Interface Admin
│   │   │   ├── layout.tsx            # ⚠️ Protected: requireRole(['admin'])
│   │   │   ├── dashboard/            # Dashboard statistiques
│   │   │   ├── eleves/               # CRUD élèves
│   │   │   ├── presences/            # Gestion présences
│   │   │   └── inscriptions/         # Workflow inscriptions
│   │   ├── prof/                     # Interface Professeur
│   │   │   ├── layout.tsx            # ⚠️ Protected: requireRole(['professeur'])
│   │   │   ├── dashboard/            # Dashboard prof
│   │   │   ├── appel/                # Interface appel présences
│   │   │   │   └── [classeId]/       # ⚠️ params: Promise<{classeId}>
│   │   │   └── eleves/               # Liste élèves (vue limitée)
│   │   │       └── [id]/             # ⚠️ params: Promise<{id}>
│   │   ├── inscription/              # Formulaire public inscription
│   │   └── layout.tsx                # Root layout
│   │
│   ├── components/
│   │   └── ui/                       # ShadCN UI components (15+)
│   │
│   ├── lib/
│   │   ├── actions/                  # Server Actions
│   │   │   ├── dashboard.ts          # Actions dashboard admin
│   │   │   ├── eleves.ts             # CRUD élèves
│   │   │   ├── presences.ts          # Gestion présences
│   │   │   ├── inscriptions.ts       # Workflow inscriptions
│   │   │   └── professeur.ts         # Actions interface prof
│   │   ├── auth/
│   │   │   └── actions.ts            # ⚠️ CRITIQUE: getCurrentUserRole() utilise .rpc()
│   │   ├── supabase/
│   │   │   ├── client.ts             # Client browser
│   │   │   ├── server.ts             # Client server
│   │   │   └── middleware.ts         # Session refresh
│   │   ├── utils/
│   │   │   └── whatsapp.ts           # Génération liens wa.me
│   │   └── validations/              # Schémas Zod
│   │
│   ├── types/
│   │   └── database.types.ts         # ⚠️ Auto-généré par Supabase
│   │
│   └── proxy.ts                      # Middleware protection routes
│
├── scripts/
│   ├── create-admin.ts               # Créer compte admin
│   └── create-professeur.ts          # ⚠️ BON script (pas le -simple)
│
├── supabase/
│   └── migrations/                   # Migrations SQL
│
├── docs/                             # Documentation complète
│   ├── README-PROJET.md              # ⭐ CE FICHIER
│   ├── phase-6-TERMINE.md            # Détails Phase 6
│   ├── fix-chargement-infini-28-nov-2025.md  # Fix RLS + cookies
│   └── ETAT-COMPLET-PROJET.md        # État détaillé (peut être obsolète)
│
├── .env.local                        # ⚠️ Credentials Supabase (gitignored)
├── package.json
├── tsconfig.json
├── tailwind.config.ts
└── next.config.ts
```

---

## 🗄️ BASE DE DONNÉES

### Tables Principales (8)

#### 1. `professeurs` (3 lignes)
```sql
- id (UUID, PK)
- nom, prenom, email (UNIQUE), telephone
- actif (BOOLEAN)
- created_at, updated_at
```

#### 2. `classes` (9 lignes - les 9 groupes)
```sql
- id (UUID, PK)
- nom, description, niveau
- capacite_max (default 30)
- jours_semaine (TEXT[])
- horaire_debut, horaire_fin (TIME)
- actif (BOOLEAN)
```

#### 3. `affectations_profs_classes` (9 lignes)
```sql
- id (UUID, PK)
- professeur_id (FK professeurs)
- classe_id (FK classes)
- date_debut, date_fin
- actif (BOOLEAN)
- UNIQUE(professeur_id, classe_id, date_debut)
```

#### 4. `eleves` (19 lignes)
```sql
- id (UUID, PK)
- nom, prenom, date_naissance, lieu_naissance, sexe
- nom_tuteur, prenom_tuteur, telephone_tuteur, telephone_tuteur_2, email_tuteur
- adresse, code_postal, ville
- situation_parents, nombre_freres_soeurs
- handicap, allergies
- autorisation_sortie, autorisation_photo (BOOLEAN)
- formule_inscription (CHECK: 'Coran Homme'|'Coran Femme'|'Coran Enfant'|'Arabe')
- classe_id (FK classes, NULLABLE)
- actif (BOOLEAN)
- date_inscription
```

#### 5. `presences` (15 lignes)
```sql
- id (UUID, PK)
- eleve_id (FK eleves)
- classe_id (FK classes)
- professeur_id (FK professeurs, NULLABLE)
- date (DATE, default CURRENT_DATE)
- statut (CHECK: 'present'|'absent'|'retard')
- justifie (BOOLEAN, default false)
- motif_justification, date_justification
- notes
- UNIQUE(eleve_id, date, classe_id)
```

#### 6. `inscriptions` (3 lignes)
```sql
- Mêmes colonnes que eleves
- statut (CHECK: 'en_attente'|'contacte'|'rdv_fixe'|'valide'|'refuse')
- date_rdv, notes_admin, raison_refus
- eleve_id (FK eleves, NULLABLE - set après validation)
```

#### 7. `points_comportement` (0 lignes - futur)
```sql
- id (UUID, PK)
- eleve_id (FK eleves)
- professeur_id (FK professeurs)
- points (INTEGER)
- motif (TEXT)
- type (CHECK: 'positif'|'negatif')
- date (DATE)
```

#### 8. `professeur_accounts` (2 lignes) ⭐ CRITIQUE
```sql
- id (UUID, PK)
- user_id (FK auth.users, UNIQUE)
- professeur_id (FK professeurs, UNIQUE, ⚠️ NULLABLE pour admins)
- role (CHECK: 'admin'|'professeur'|'parent', default 'professeur')
- actif (BOOLEAN)
- created_at, updated_at
```

**Comptes existants:**
- Admin: `oka26989@gmail.com` → `role='admin'`, `professeur_id=NULL`
- Prof: `oka26990@gmail.com` → `role='professeur'`, `professeur_id='de993a1b...' (Ahmed Benali)`

---

## 🔒 SÉCURITÉ RLS (Row Level Security)

### ⚠️ RÈGLES CRITIQUES

#### Fonction SQL `get_user_role()`
```sql
CREATE FUNCTION get_user_role() RETURNS TEXT
LANGUAGE plpgsql
STABLE SECURITY DEFINER  -- ⚠️ BYPASS RLS!
SET search_path TO 'public'
AS $$
BEGIN
  SELECT role INTO user_role
  FROM professeur_accounts
  WHERE user_id = auth.uid() AND actif = true
  LIMIT 1;

  RETURN user_role;
END;
$$;
```

**⚠️ IMPORTANT:** Cette fonction utilise `SECURITY DEFINER` pour éviter une boucle infinie RLS.

#### Appel Côté Application
```typescript
// ❌ MAUVAIS - Déclenche RLS → boucle infinie
const { data } = await supabase
  .from('professeur_accounts')
  .select('role')
  .eq('user_id', user.id)
  .single();

// ✅ BON - Appelle directement la fonction SQL
const { data: role } = await supabase.rpc('get_user_role');
```

**Fichier:** `/src/lib/auth/actions.ts` ligne 184-221

---

### Policies RLS Principales

#### `professeur_accounts`
```sql
-- SELECT: Voir son propre compte OU être admin
CREATE POLICY "Voir son propre compte"
ON professeur_accounts FOR SELECT
USING (user_id = auth.uid() OR get_user_role() = 'admin');

-- ALL: Admin uniquement
CREATE POLICY "Admin gère les comptes"
ON professeur_accounts FOR ALL
USING (get_user_role() = 'admin')
WITH CHECK (get_user_role() = 'admin');
```

#### `classes`, `eleves`, `presences`
```sql
-- Admins voient tout (pas de vérification)
-- Professeurs voient uniquement leurs classes
CREATE POLICY "Lecture classes"
ON classes FOR SELECT
USING (
  get_user_role() = 'admin'
  OR EXISTS (
    SELECT 1 FROM affectations_profs_classes apc
    WHERE apc.classe_id = classes.id
      AND apc.professeur_id = (
        SELECT professeur_id FROM professeur_accounts
        WHERE user_id = auth.uid() AND actif = true
      )
      AND apc.actif = true AND apc.date_fin IS NULL
  )
);
```

#### `inscriptions`
```sql
-- Public peut INSERT (formulaire inscription)
-- Authenticated peut SELECT
-- Admin peut UPDATE/DELETE
```

---

## 🔐 AUTHENTIFICATION & RÔLES

### Workflow Connexion

1. User saisit email/password → `/login`
2. Appel `login(email, password)` → Server Action
3. `supabase.auth.signInWithPassword()`
4. Récupération rôle : `getCurrentUserRole()` → `.rpc('get_user_role')`
5. Redirection selon rôle :
   - `admin` → `/admin/dashboard`
   - `professeur` → `/prof/dashboard`
   - `parent` → `/parent/dashboard` (futur)

**⚠️ ATTENTION:** Utiliser `window.location.href` pour redirection (pas `router.push()`) pour garantir synchronisation cookies.

**Fichier:** `/src/app/login/login-form.tsx` ligne 38-58

---

### Protection des Routes

#### Admin Layout
```typescript
// /src/app/admin/layout.tsx
export default async function AdminLayout({ children }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  await requireRole(['admin']);  // ⚠️ Bloque non-admins

  return <div>...</div>;
}
```

#### Professeur Layout
```typescript
// /src/app/prof/layout.tsx
export default async function ProfLayout({ children }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  await requireRole(['professeur']);  // ⚠️ Bloque non-profs

  return <div>...</div>;
}
```

---

## 🐛 PROBLÈMES RÉSOLUS RÉCEMMENT

### 1. Chargement Infini Dashboard (28 Nov 2025)

**Symptôme:** Page charge 10-15 minutes indéfiniment après login.

**Causes:**
1. **Boucle RLS** : `getCurrentUserRole()` queryait `professeur_accounts` → déclenchait RLS → appelait `get_user_role()` → boucle infinie
2. **Désynchronisation cookies** : `router.push()` redirige avant sync cookies Supabase

**Solutions:**
1. Utiliser `.rpc('get_user_role')` au lieu de `.from('professeur_accounts')`
2. Utiliser `window.location.href` au lieu de `router.push()`

**Détails:** Lire `/docs/fix-chargement-infini-28-nov-2025.md`

---

### 2. Erreur 404 Routes Dynamiques (28 Nov 2025)

**Symptôme:** Clic "Faire l'appel" → 404

**Cause:** Next.js 15+ : `params` sont maintenant des **Promises**

**Solution:**
```typescript
// ❌ AVANT
export default async function Page({
  params,
}: {
  params: { classeId: string };
}) {
  const { classeId } = params;  // ❌ Erreur 404
}

// ✅ APRÈS
export default async function Page({
  params,
}: {
  params: Promise<{ classeId: string }>;  // ⚠️ Promise!
}) {
  const { classeId } = await params;  // ✅ Fonctionne
}
```

**Fichiers corrigés:**
- `/src/app/prof/appel/[classeId]/page.tsx`
- `/src/app/prof/eleves/[id]/page.tsx`

---

## 🚀 COMMANDES UTILES

### Développement
```bash
# Démarrer serveur dev
npm run dev                    # http://localhost:3000

# Compiler production
npm run build

# Lancer serveur production
npm start

# Linter
npm run lint
```

### Base de Données
```bash
# Créer compte admin
npx tsx scripts/create-admin.ts

# Créer compte professeur (⚠️ Utiliser celui-ci, pas -simple)
npx tsx scripts/create-professeur.ts

# Régénérer types TypeScript depuis Supabase
npx supabase gen types typescript \
  --project-id mxhvcgxzjrophndsklmb \
  > src/types/database.types.ts
```

### Supabase
```bash
# Se connecter
npx supabase login

# Pull schema local
npx supabase db pull

# Reset base locale (DANGER)
npx supabase db reset
```

---

## 📝 CONVENTIONS DE CODE

### Server Actions
```typescript
// Format standard des actions
export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

export async function maAction(): Promise<ActionResult<MonType>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('ma_table')
      .select()
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue'
    };
  }
}
```

### Composants Client
```typescript
'use client';  // ⚠️ Toujours en haut

import { useState, useTransition } from 'react';
import { monAction } from '@/lib/actions/mon-action';

export function MonComposant() {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);

    startTransition(async () => {
      const result = await monAction();

      if (!result.success) {
        setError(result.error || 'Erreur');
        return;
      }

      // Succès
    });
  };

  return <div>...</div>;
}
```

### Routes Dynamiques (Next.js 15+)
```typescript
// ⚠️ params est une Promise!
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;  // ⚠️ await obligatoire

  // ...
}
```

---

## 🎨 COMPOSANTS UI (ShadCN)

### Installés
- Button, Input, Label, Textarea
- Card, CardHeader, CardTitle, CardContent, CardDescription
- Badge
- Table, TableHeader, TableBody, TableRow, TableCell
- Select, SelectTrigger, SelectContent, SelectItem
- Checkbox
- DropdownMenu
- Dialog (pour modales)

### Ajouter un nouveau composant
```bash
npx shadcn@latest add [composant]
# Exemple: npx shadcn@latest add toast
```

---

## 📊 WORKFLOWS MÉTIER

### Workflow Inscription

```
1. Parent remplit formulaire /inscription (4 étapes)
   ↓
2. Inscription créée avec statut='en_attente'
   ↓
3. Admin voit dans /admin/inscriptions
   ↓
4. Admin clique WhatsApp → contacte parent
   ↓
5. Admin marque "Contactée" (statut='contacte')
   ↓
6. Admin fixe RDV (statut='rdv_fixe', date_rdv=...)
   ↓
7. RDV physique → Admin valide inscription
   ↓
8. Validation:
   - Crée élève dans table eleves (actif=true)
   - Statut inscription → 'valide'
   - Enregistre eleve_id dans inscription
   - Redirige vers /admin/eleves
   ↓
9. Admin affecte élève à une classe (classe_id)
```

### Workflow Appel Professeur

```
1. Prof se connecte → /prof/dashboard
   ↓
2. Clique "Faire l'appel" → /prof/appel
   ↓
3. Sélectionne une classe → /prof/appel/[classeId]
   ↓
4. Interface appel charge:
   - Liste élèves de la classe
   - Présences existantes du jour (si déjà fait)
   ↓
5. Prof marque chaque élève: Présent / Absent / Retard
   ↓
6. Validation → Action marquerPresences()
   ↓
7. Enregistrement dans table presences:
   - Si présence existe déjà → UPDATE
   - Sinon → INSERT
   ↓
8. Retour dashboard avec message succès
```

---

## 🔧 DÉBOGAGE

### Logs Serveur
Tous les logs sont préfixés avec emoji :
- 🔍 `[AUTH]` : Authentification
- 📊 `[DASHBOARD]` : Dashboard
- 🏗️ `[ADMIN LAYOUT]` : Layout admin
- 👨‍🏫 `[PROF]` : Interface professeur
- ⏱️ Performance timing

### Erreurs Courantes

#### 1. "Cannot read property 'rpc' of undefined"
**Cause:** Client Supabase non initialisé
**Solution:** Vérifier `.env.local` avec credentials

#### 2. "User not found" en boucle
**Cause:** Cookies Supabase pas synchronisés
**Solution:** Utiliser `window.location.href` pour redirections après login

#### 3. 404 sur routes dynamiques
**Cause:** `params` non awaité (Next.js 15+)
**Solution:** `const { id } = await params;`

#### 4. RLS bloque les requêtes
**Cause:** User n'a pas le bon rôle ou policy incorrecte
**Solution:**
1. Vérifier `get_user_role()` retourne bon rôle
2. Vérifier policies RLS avec `SELECT * FROM pg_policies WHERE tablename='ma_table'`

#### 5. "function get_user_role() does not exist"
**Cause:** Migration non appliquée
**Solution:** Vérifier migrations Supabase appliquées

---

## 📚 DOCUMENTS DE RÉFÉRENCE PAR SUJET

### Pour Comprendre la Phase 6 (Interface Professeur)
📄 **Lire:** `/docs/phase-6-TERMINE.md`
- Architecture système rôles
- Actions serveur professeur
- Interface appel
- Permissions RLS

### Pour Déboguer Problèmes de Chargement
📄 **Lire:** `/docs/fix-chargement-infini-28-nov-2025.md`
- Explication boucle RLS
- Fix `getCurrentUserRole()`
- Fix redirection cookies

### Pour Voir l'État Complet (peut être obsolète)
📄 **Lire:** `/docs/ETAT-COMPLET-PROJET.md`
- Vue d'ensemble toutes phases
- Ce qui reste à faire
- Planning détaillé

### Pour Setup Initial Projet
📄 **Lire:** `/docs/setup-projet-ecole-management.md`
- Installation dépendances
- Configuration environnement
- Premier démarrage

---

## ✅ CE QUI EST FAIT (Résumé)

### Phase 0 - Setup Infrastructure ✅
- Next.js 16 + React 19 + TypeScript 5.9
- TailwindCSS v4 + ShadCN UI
- Supabase configuré
- Structure dossiers

### Phase 1 - Base de Données ✅
- 8 tables créées
- RLS activé
- Données test (3 profs, 9 classes, 19 élèves, 15 présences)
- Types TypeScript auto-générés

### Phase 2 - Authentification ✅
- Login/Logout Supabase
- Middleware protection routes
- getCurrentUser(), requireRole()

### Phase 3 - CRUD Élèves ✅
- Liste élèves (table + filtres + recherche)
- Création élève (formulaire complet Zod)
- Édition élève
- Détail élève
- Suppression élève

### Phase 4 - Dashboard Admin ✅
- Statistiques temps réel
- Graphiques Recharts (évolution, absences, répartition)
- Alertes urgentes
- Actions dashboard

### Phase 5 - Inscription Publique ✅
- Formulaire wizard 4 étapes
- Page confirmation
- Gestion admin inscriptions
- Workflow validation (5 statuts)
- Intégration WhatsApp (liens wa.me)

### Phase 6 - Interface Professeur ✅
- Système rôles complet (admin/professeur/parent)
- Table `professeur_accounts`
- Dashboard professeur
- Interface appel présences (mobile-first)
- Liste élèves (vue limitée)
- Détail élève (infos restreintes)
- Protection routes par rôle
- Actions serveur professeur

---

## 🔴 CE QUI RESTE À FAIRE (Résumé)

### Priorité 1 - Avant Production
1. **Tests complets** (1 semaine)
   - Manuel + automatisés
   - Navigateurs + responsive

2. **Sécurité production** (1 semaine)
   - Audit RLS
   - Email confirmations
   - Rate limiting
   - MFA admins
   - Backups auto

3. **Déploiement** (2-3 jours)
   - Vercel
   - Environnement production Supabase
   - Domaine + SSL
   - CI/CD
   - Monitoring

### Priorité 2 - Features Critiques
4. **API WhatsApp Business** (1 semaine)
   - Messages automatiques absences/retards
   - Templates approuvés Meta
   - Queue messages

5. **Interface Parent** (2 semaines)
   - Connexion parent
   - Fiche enfant
   - Justifications en ligne
   - Notifications

### Priorité 3 - Améliorations
6. **UX Polish** (1 semaine)
   - Toast notifications
   - Skeleton loaders
   - Mode sombre
   - PWA

### Priorité 4 - Nice to Have
7. **Features Avancées**
   - Système points complet
   - Photos élèves
   - Documents attachés
   - Statistiques ML

---

## 🚨 RÈGLES CRITIQUES À RESPECTER

### ⚠️ 1. TOUJOURS utiliser .rpc() pour get_user_role()
```typescript
// ❌ JAMAIS comme ça
const { data } = await supabase.from('professeur_accounts').select('role')...

// ✅ TOUJOURS comme ça
const { data: role } = await supabase.rpc('get_user_role');
```

### ⚠️ 2. TOUJOURS await params dans routes dynamiques
```typescript
// ❌ JAMAIS
params: { id: string }

// ✅ TOUJOURS
params: Promise<{ id: string }>
const { id } = await params;
```

### ⚠️ 3. TOUJOURS utiliser window.location.href après login
```typescript
// ❌ JAMAIS
router.push('/admin/dashboard');
router.refresh();

// ✅ TOUJOURS
window.location.href = '/admin/dashboard';
```

### ⚠️ 4. TOUJOURS vérifier rôle dans layouts protégés
```typescript
// Layout admin
await requireRole(['admin']);

// Layout prof
await requireRole(['professeur']);
```

### ⚠️ 5. TOUJOURS créer professeurs avec create-professeur.ts
```bash
# ✅ BON
npx tsx scripts/create-professeur.ts

# ❌ JAMAIS utiliser
npx tsx scripts/create-professeur-simple.ts  # Déprécié!
```

### ⚠️ 6. TOUJOURS typer Server Actions avec ActionResult
```typescript
export async function monAction(): Promise<ActionResult<MonType>> {
  try {
    // ...
    return { success: true, data };
  } catch (error) {
    return { success: false, error: '...' };
  }
}
```

---

## 🎓 GUIDE POUR NOUVEAU DÉVELOPPEUR

### Jour 1 - Setup & Compréhension
1. ✅ Lire CE document (README-PROJET.md) EN ENTIER
2. ✅ Cloner le projet
3. ✅ `npm install`
4. ✅ Copier `.env.local.example` → `.env.local`
5. ✅ Remplir credentials Supabase
6. ✅ `npm run dev`
7. ✅ Tester connexion admin: `oka26989@gmail.com`
8. ✅ Tester connexion prof: `oka26990@gmail.com`

### Jour 2 - Explorer le Code
1. ✅ Parcourir structure `/src/app`
2. ✅ Lire actions serveur `/src/lib/actions`
3. ✅ Comprendre protection routes (layouts)
4. ✅ Tester toutes les pages admin
5. ✅ Tester interface professeur

### Jour 3 - Comprendre la BDD
1. ✅ Se connecter à Supabase Dashboard
2. ✅ Explorer les 8 tables
3. ✅ Lire les RLS policies
4. ✅ Tester fonction `get_user_role()` en SQL
5. ✅ Comprendre la fonction `SECURITY DEFINER`

### Jour 4 - Première Contribution
1. ✅ Choisir une tâche simple du backlog
2. ✅ Créer une branche Git
3. ✅ Développer en suivant conventions
4. ✅ Tester manuellement
5. ✅ Commit + Push
6. ✅ Créer Pull Request

---

## 📞 SUPPORT & QUESTIONS

### Problème Technique
1. Lire ce document (README-PROJET.md)
2. Lire document spécifique au problème (voir section "Documents de Référence")
3. Vérifier logs serveur (terminal) et navigateur (F12 Console)
4. Chercher dans docs/ si problème similaire résolu

### Nouvelle Feature
1. Lire Phase correspondante dans docs/
2. Suivre conventions de code
3. Respecter règles critiques
4. Tester manuellement avant commit

### Question sur Architecture
1. Lire `/docs/ETAT-COMPLET-PROJET.md`
2. Lire phase spécifique (phase-X-*.md)

---

## 🔗 LIENS UTILES

### Documentation Officielle
- **Next.js 15:** https://nextjs.org/docs
- **Supabase:** https://supabase.com/docs
- **TailwindCSS v4:** https://tailwindcss.com/docs
- **ShadCN UI:** https://ui.shadcn.com
- **Zod:** https://zod.dev
- **Recharts:** https://recharts.org

### Ressources Projet
- **Supabase Dashboard:** https://supabase.com/dashboard/project/mxhvcgxzjrophndsklmb
- **Vercel (futur):** TBD
- **GitHub Repo:** TBD

---

## 📊 MÉTRIQUES PROJET (28 Nov 2025)

```
Fichiers TypeScript/TSX:  60+
Lignes de code:           ~6,000+
Composants UI:            15+
Server Actions:           35+ fonctions
Pages/Routes:             12+
Tables BDD:               8
Migrations:               9
Tests:                    0 (à faire!)
Déploiement:             En local uniquement
```

---

## ✅ CHECKLIST AVANT DE COMMENCER

Avant de développer une nouvelle feature, vérifier :

- [ ] J'ai lu README-PROJET.md (ce document) EN ENTIER
- [ ] J'ai lu le document de phase correspondant si applicable
- [ ] Je comprends la structure du projet
- [ ] Je comprends les règles RLS et get_user_role()
- [ ] Je connais les conventions de code
- [ ] Je connais les 6 règles critiques
- [ ] J'ai testé l'app en local
- [ ] Je sais utiliser les Server Actions
- [ ] Je sais comment protéger les routes
- [ ] Je sais comment gérer params async (Next.js 15)

---

**🎉 Vous êtes prêt à développer !**

*Document créé le 2025-11-28 par James (Dev Agent)*
*Version 1.0.0*
