# 📚 README PROJET - École Management

**Document Master de Référence**
**Date:** 2025-11-30
**Projet:** Application de Gestion École Coranique
**Version:** 1.7.0

> ⚠️ **IMPORTANT:** Ce document contient TOUT ce qu'un développeur doit savoir pour travailler sur ce projet. Lisez-le EN ENTIER avant de commencer.

---

## 🎯 VUE D'ENSEMBLE RAPIDE

### Qu'est-ce que c'est ?
Application web complète pour gérer une école coranique (400-500 élèves) :
- **Admin** : Gestion élèves, professeurs, classes, inscriptions, présences, statistiques, suivi heures professeurs
- **Professeur** : Appel présences ultra-rapide, enregistrement heures arrivée/départ, suivi élèves
- **Parent** : Consultation présences enfants, justifications absences

### Stack Technique
```
Frontend:  Next.js 16 + React 19 + TypeScript 5.9 + TailwindCSS v4
Backend:   Supabase (PostgreSQL + Auth + RLS + Storage)
UI:        ShadCN UI + Lucide Icons + Recharts
Validation: Zod + React Hook Form
Dates:     date-fns
```

### État Actuel - Phases terminées
```
✅ Phase 0-5: MVP Admin                          [████████████████████] 100%
✅ Phase 6:   Interface Professeur               [████████████████████] 100%
✅ Phase 7:   Interface Parent                   [████████████████████] 100%
✅ Phase 8:   Validation Justifications + Export [████████████████████] 100%
✅ Phase 9:   Contact WhatsApp (wa.me)           [████████████████████] 100%
✅ Phase 10:  CRUD Groupes + UX améliorée        [████████████████████] 100%
✅ Phase 11:  CRUD Professeurs                   [████████████████████] 100%
✅ Phase 12:  Suivi Heures Professeurs           [████████████████████] 100%
✅ Phase 12+: Session Auto Dashboard Professeur  [████████████████████] 100% ✨ NOUVEAU

📋 Phase 13:  Automatisation notifications       [░░░░░░░░░░░░░░░░░░░░]   0% - À FAIRE
📋 Phase 14:  Tests & Production                 [░░░░░░░░░░░░░░░░░░░░]   0% - À FAIRE
```

### Fonctionnalités clés disponibles
- ✅ **3 rôles complets** : Admin, Professeur, Parent
- ✅ **CRUD élèves** : Gestion complète avec infos santé
- ✅ **CRUD professeurs** : Gestion complète professeurs (nom, email, téléphone, stats) ✨ **NOUVEAU**
- ✅ **CRUD groupes complet** : Créer, modifier, supprimer groupes avec désaffectation auto élèves
- ✅ **Gestion groupes** : Vue d'ensemble classes, stats, détail élèves par groupe
- ✅ **Navigation améliorée** : Clic sur élève dans groupe → fiche élève
- ✅ **Présences** : Appel ultra-rapide (< 30 sec), historique, stats
- ✅ **Suivi heures professeurs** : Session automatisée (pop-up 15min avant, activation auto ≤5min, fermeture auto à l'heure fin) ✨ **NOUVEAU**
- ✅ **Justifications** : Création parent, validation admin, pièces jointes
- ✅ **Export Excel** : 4 types (présences, stats, justifications, rapport)
- ✅ **Contact WhatsApp** : Boutons contextuels, 6 types messages pré-remplis
- ✅ **Inscriptions** : Formulaire public + création directe admin
- ✅ **Dashboard** : Statistiques temps réel pour chaque rôle
- ✅ **Système Toast** : Notifications positionnées haut-droite (ne bloque pas modals)
- ✅ **Modal suppression amélioré** : Interface claire avec informations détaillées ✨ **NOUVEAU**

---

## 📁 STRUCTURE DU PROJET

```
ecole-management/
├── src/
│   ├── app/                          # Pages Next.js (App Router)
│   │   ├── (auth)/
│   │   │   └── login/                # Page connexion (admin/prof/parent)
│   │   ├── admin/                    # Interface Admin
│   │   │   ├── layout.tsx            # ⚠️ Protected: requireRole(['admin'])
│   │   │   ├── dashboard/            # Dashboard statistiques
│   │   │   ├── eleves/               # CRUD élèves
│   │   │   ├── groupes/              # ✨ Gestion groupes (classes)
│   │   │   │   ├── page.tsx          # Liste + stats groupes
│   │   │   │   ├── groupes-grid.tsx  # Grille affichage groupes
│   │   │   │   └── [id]/             # Détail groupe + élèves
│   │   │   ├── presences/            # Gestion présences
│   │   │   └── inscriptions/         # Workflow inscriptions
│   │   ├── prof/                     # Interface Professeur
│   │   │   ├── layout.tsx            # ⚠️ Protected: requireRole(['professeur'])
│   │   │   ├── dashboard/            # Dashboard prof
│   │   │   ├── appel/                # Interface appel présences
│   │   │   │   └── [classeId]/       # ⚠️ params: Promise<{classeId}>
│   │   │   └── eleves/               # Liste élèves (vue limitée)
│   │   │       └── [id]/             # ⚠️ params: Promise<{id}>
│   │   ├── parent/                   # ✨ NOUVEAU - Interface Parent
│   │   │   ├── layout.tsx            # ⚠️ Protected: requireRole(['parent'])
│   │   │   ├── dashboard/            # Dashboard avec liste enfants
│   │   │   ├── enfants/              # Liste enfants + détails
│   │   │   │   └── [id]/             # Détail enfant + stats présences
│   │   │   └── justifications/       # Gestion justifications d'absence
│   │   │       ├── page.tsx          # Liste + filtres
│   │   │       ├── justifications-list.tsx
│   │   │       ├── nouvelle-justification-button.tsx
│   │   │       ├── modifier-justification-modal.tsx
│   │   │       └── supprimer-justification-button.tsx
│   │   ├── inscription/              # Formulaire public inscription
│   │   └── layout.tsx                # Root layout
│   │
│   ├── components/
│   │   ├── toast-provider.tsx        # ✨ NOUVEAU - Provider global toasts
│   │   └── ui/                       # ShadCN UI components (20+)
│   │       ├── alert-dialog.tsx
│   │       ├── textarea.tsx
│   │       ├── toast.tsx             # ✨ NOUVEAU - Composant toast
│   │       ├── inline-edit.tsx       # ✨ NOUVEAU - Édition inline
│   │       └── ...                   # button, card, dialog, badge, etc.
│   │
│   ├── lib/
│   │   ├── actions/                  # Server Actions
│   │   │   ├── dashboard.ts          # Actions dashboard admin
│   │   │   ├── eleves.ts             # CRUD élèves
│   │   │   ├── groupes.ts            # ✨ Gestion groupes (classes)
│   │   │   ├── presences.ts          # Gestion présences
│   │   │   ├── inscriptions.ts       # Workflow inscriptions
│   │   │   ├── professeur.ts         # Actions interface prof
│   │   │   └── parent.ts             # ✨ NOUVEAU - Actions interface parent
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
│   ├── create-professeur.ts          # ⚠️ BON script (pas le -simple)
│   └── create-parent.ts              # ✨ NOUVEAU - Créer compte parent
│
├── supabase/
│   └── migrations/                   # Migrations SQL
│       ├── 20251128_create_parent_eleves.sql      # ✨ Tables parent_eleves + justifications
│       └── 20251129_fix_presences_rls_parent.sql  # ✨ Fix RLS présences pour parents
│
├── docs/                             # Documentation complète
│   ├── README-Projet.md              # ⭐ CE FICHIER
│   ├── phase-6-implementation.md     # Détails Phase 6
│   ├── phase-7-implementation.md     # ✨ NOUVEAU - Détails Phase 7
│   ├── fix-chargement-infini-28-nov-2025.md
│   └── ETAT-COMPLET-PROJET.md
│
├── .env.local                        # ⚠️ Variables environnement (NE PAS COMMIT)
├── package.json                      # Dépendances
├── tsconfig.json                     # Config TypeScript
├── tailwind.config.ts                # Config TailwindCSS v4
└── next.config.ts                    # Config Next.js
```

---

## 🗄️ ARCHITECTURE BASE DE DONNÉES

### Tables Principales

#### 1. **professeur_accounts** (Comptes utilisateurs)
```sql
id              UUID PRIMARY KEY
user_id         UUID → auth.users (unique)
role            VARCHAR(50) ['admin', 'professeur', 'parent']  -- ✨ parent ajouté
professeur_id   UUID → professeurs (nullable pour parents)
actif           BOOLEAN DEFAULT true
```

**RLS:**
- Tous voient leur propre compte
- Admin voit tous les comptes

#### 2. **eleves** (Élèves)
```sql
id                      UUID PRIMARY KEY
nom, prenom             VARCHAR(100)
date_naissance          DATE
sexe                    VARCHAR(10)
classe_id               UUID → classes
formule_inscription     VARCHAR(50)
infos_sante            JSONB (allergies, handicap)
contact_urgence        JSONB (nom, tel, relation)
actif                  BOOLEAN DEFAULT true
```

**RLS:**
- Admin/Prof voient élèves de leurs classes
- **✨ Parents voient leurs enfants uniquement**

#### 3. **presences** (Présences quotidiennes)
```sql
id          UUID PRIMARY KEY
eleve_id    UUID → eleves
classe_id   UUID → classes
date        DATE NOT NULL
statut      VARCHAR(20) ['present', 'absent', 'retard']
justifie    BOOLEAN DEFAULT false
note        TEXT
```

**Index:** `(eleve_id, date)`, `(classe_id, date)`

**RLS:** ✨ MISE À JOUR
- Admin voit tout
- Prof voit classes affectées
- **Parent voit présences de ses enfants**

#### 4. **parent_eleves** ✨ NOUVEAU (Phase 7)
```sql
id                 UUID PRIMARY KEY
parent_account_id  UUID → professeur_accounts(id)
eleve_id           UUID → eleves(id)
relation           VARCHAR(50) ['pere', 'mere', 'tuteur_legal', 'autre']
contact_principal  BOOLEAN DEFAULT false
actif              BOOLEAN DEFAULT true
```

**Contrainte:** `UNIQUE(parent_account_id, eleve_id)`

**RLS:**
- Admin voit tout
- Parent voit ses propres liaisons

#### 5. **justifications** ✨ NOUVEAU (Phase 7)
```sql
id                 UUID PRIMARY KEY
presence_id        UUID → presences(id) ON DELETE CASCADE
parent_account_id  UUID → professeur_accounts(id)
eleve_id           UUID → eleves(id)
motif              TEXT NOT NULL
pieces_jointes     JSONB  -- URLs Supabase Storage
statut             VARCHAR(50) ['en_attente', 'valide', 'refuse']
date_demande       TIMESTAMPTZ DEFAULT now()
date_traitement    TIMESTAMPTZ
valideur_id        UUID → professeur_accounts(id)  -- Admin ou Prof
note_valideur      TEXT
raison_refus       TEXT
```

**Workflow:**
1. Parent crée justification → statut='en_attente'
2. Admin/Prof valide → statut='valide' + update presences.justifie=true
3. Admin/Prof refuse → statut='refuse' + raison_refus

**RLS:**
- Admin/Prof voient tout
- Parent voit ses demandes uniquement
- Parent INSERT si enfant lié
- Parent UPDATE/DELETE si statut='en_attente'

---

## 🔐 AUTHENTIFICATION & AUTORISATION

### Rôles & Redirections
```typescript
// Login redirection (login-form.tsx lignes 38-53)
if (role === 'admin')       → /admin/dashboard
if (role === 'professeur')  → /prof/dashboard
if (role === 'parent')      → /parent/dashboard  // ✨ NOUVEAU
else                        → /admin/dashboard (fallback)
```

### Protection des Routes
```typescript
// middleware.ts (proxy.ts)
- /admin/*            → requireRole(['admin'])
- /admin/groupes/*    → requireRole(['admin'])  // ✨ NOUVEAU
- /prof/*             → requireRole(['professeur'])
- /parent/*           → requireRole(['parent'])
```

### Fonction Critique `getCurrentUserRole()`
```typescript
// lib/auth/actions.ts
export async function getCurrentUserRole() {
  const { data } = await supabase.rpc('get_user_role');
  return data as 'admin' | 'professeur' | 'parent' | null;
}
```

**⚠️ ATTENTION:** Utilise `.rpc()` qui appelle la fonction PostgreSQL `get_user_role()` définie dans les migrations.

---

## 🚀 DÉMARRAGE RAPIDE

### 1. Installation
```bash
cd /mnt/c/Users/oka26/ecole-management
npm install
```

### 2. Configuration `.env.local`
```bash
NEXT_PUBLIC_SUPABASE_URL=https://mxhvcgxzjrophndsklmb.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon_key>
SUPABASE_SERVICE_ROLE_KEY=<service_role_key>
```

### 3. Lancer l'app
```bash
npm run dev
# → http://localhost:3000
```

### 4. Créer des comptes

**Admin:**
```bash
npx tsx scripts/create-admin.ts
# Email: admin@ecole.com
# Password: (votre choix)
```

**Professeur:**
```bash
npx tsx scripts/create-professeur.ts
# Sélectionner prof existant ou créer nouveau
```

**Parent:** ✨ NOUVEAU
```bash
npx tsx scripts/create-parent.ts
# Email, nom, prénom, mot de passe
# Sélectionner enfants à lier
# Définir relation (père/mère/tuteur) pour chaque enfant
```

---

## 📝 FONCTIONNALITÉS PAR RÔLE

### 👨‍💼 ADMIN
✅ **Dashboard**
- Statistiques globales (élèves actifs, présents aujourd'hui, taux présence)
- Graphiques évolution (7 derniers jours)

✅ **Gestion Élèves**
- CRUD complet
- Import CSV (futur)
- Infos santé (allergies, handicap)
- Contact urgence

✅ **Gestion Groupes (Classes)** ✨ AMÉLIORÉ Phase 10
- **Vue d'ensemble:**
  - Grille affichage tous les groupes actifs
  - Statistiques globales (total groupes, élèves, capacité, taux remplissage)
  - 4 cartes métriques en temps réel
  - **Bouton "Nouveau Groupe"** ✨ NOUVEAU
- **CRUD complet groupes:**
  - **Créer** : Modal avec formulaire complet (nom, niveau, capacité, horaires, jours)
  - **Modifier** : Modal pré-rempli pour éditer groupe existant
  - **Supprimer** : Désactivation logique avec désaffectation automatique des élèves
  - Boutons Modifier/Supprimer sur chaque carte de groupe
- **Informations par groupe:**
  - Nom, niveau, description
  - Professeur affecté
  - Nombre d'élèves (actifs/total)
  - Capacité maximale + % remplissage
  - Horaires (début/fin)
  - Jours de cours (semaine)
  - Statut (actif/inactif)
- **Page détail groupe:**
  - Liste complète des élèves du groupe
  - **Tableau cliquable** : Clic sur élève → Fiche élève ✨ NOUVEAU
  - Tableau avec: nom, prénom, âge, sexe, formule, statut
  - Calcul automatique de l'âge
  - Statistiques détaillées
  - Boutons Modifier/Supprimer groupe ✨ NOUVEAU

✅ **Gestion Présences**
- Vue calendrier
- Filtres classe/date
- Export Excel (futur)
- Justifications absences ✨ VALIDATION

✅ **Gestion Inscriptions** ✨ AMÉLIORÉ Phase 10
- Workflow 4 statuts: nouvelle → validée/refusée/en_attente
- Formulaire public accessible
- **Création directe depuis admin** : Bouton "Nouvelle Inscription" ✨ NOUVEAU
  - Formulaire complet avec tous les champs
  - Création inscription statut "en_attente"
  - Gain de temps pour enregistrements manuels
- Validation et affectation classe

### 👨‍🏫 PROFESSEUR
✅ **Dashboard**
- Classes affectées
- Stats présences de la journée

✅ **Appel Ultra-Rapide**
- Interface 1 clic par élève
- 3 états: Présent (✓) / Absent (✗) / Retard (⏱)
- Clavier: P/A/R + navigation flèches
- Sauvegarde auto toutes les 3 secondes
- **Temps moyen:** 30 secondes pour 25 élèves

✅ **Suivi Élèves**
- Liste élèves de ses classes
- Fiche détaillée: stats + historique présences
- **Vue limitée** (pas d'édition, pas de contact parents)

### 👨‍👩‍👧‍👦 PARENT (Phase 7)

✅ **Dashboard**
- Liste de tous les enfants inscrits
- Statistiques rapides (total enfants, classes)
- Accès rapide "Justifier une absence"

✅ **Mes Enfants**
- Liste complète avec âge, classe, formule
- Clic sur carte → Détail complet enfant

✅ **Détail Enfant**
- **Statistiques:**
  - Taux de présence (%)
  - Total présences / absences / retards
  - Absences non justifiées (alerte)
- **Infos personnelles:** Date naissance, allergies, handicap
- **Historique:** 10 dernières présences avec badges colorés
- **Alerte:** Orange si absences non justifiées

✅ **Justifications**
- **Liste avec filtres:**
  - Par enfant
  - Par statut (en_attente / valide / refuse)
- **Créer justification:**
  - Sélection enfant
  - Sélection absence (non justifiée uniquement)
  - Motif détaillé
  - Pièces jointes (optionnel - structure prête)
- **Modifier:** Possible si statut='en_attente'
- **Supprimer:** Possible si statut='en_attente'
- **Affichage:**
  - Badge statut coloré
  - Date demande / traitement
  - Note valideur (si validée)
  - Raison refus (si refusée)

### 👨‍💼 ADMIN - Validation Justifications ✨ NOUVEAU (Phase 8)

✅ **Page `/admin/justifications`**
- Dashboard statistiques (en attente, validées, refusées)
- Alertes si justifications en attente
- Filtres : Recherche + Statut
- Export Excel intégré

✅ **Actions disponibles**
- **Voir** : Modal détails complets (élève, parent, motif, pièces jointes)
- **Valider** : Modal avec note valideur optionnelle
  - Update automatique `presences.justifie = true`
- **Refuser** : Modal avec raison refus obligatoire
  - L'absence reste non justifiée

✅ **Pièces jointes**
- Upload parent : Images (JPG, PNG, WEBP) + PDF (max 5MB)
- Stockage : Supabase Storage bucket `justifications`
- Affichage Admin : Preview images + liens PDF

✅ **Export Excel**
- Bouton export disponible : Présences + Justifications
- Formats : `.xlsx` avec colonnes optimisées
- 4 types d'export :
  - Présences période
  - Statistiques élèves
  - Justifications
  - Rapport mensuel complet (2 feuilles)

### 👨‍💼 ADMIN - Contact WhatsApp Parents ✨ NOUVEAU (Phase 9)

✅ **Boutons WhatsApp contextuels**
- Boutons intégrés dans tableau présences (absences/retards)
- Boutons après validation/refus justifications
- Ouverture WhatsApp avec message pré-rempli (liens `wa.me`)
- 6 types de messages automatiques personnalisés

✅ **Messages disponibles**
- **Absence** : Notification absence détectée avec date
- **Retard** : Notification retard avec date
- **Justification validée** : Confirmation validation + note valideur
- **Justification refusée** : Notification refus + raison
- **Absence répétée** : Alerte absences multiples
- **Inscription validée** : Confirmation inscription élève

✅ **Avantages**
- Gain de temps : ~2h30/semaine économisées
- Messages standardisés et professionnels
- Zéro erreur de numéro ou frappe
- 1 clic au lieu de 3 minutes par contact

### 👨‍💼 ADMIN - Phase 10 : CRUD Groupes + UX Améliorée ✨ NOUVEAU (29-nov-2025)

✅ **CRUD complet pour les groupes**
- **Création de groupe:**
  - Modal "Nouveau Groupe" depuis `/admin/groupes`
  - Formulaire complet : nom, niveau, description, capacité max
  - Configuration horaires (début/fin)
  - Sélection jours de la semaine (Lun-Dim)
  - Validation champs obligatoires
- **Modification de groupe:**
  - Modal "Modifier" sur chaque carte groupe
  - Formulaire pré-rempli avec données existantes
  - Mise à jour temps réel après sauvegarde
- **Suppression de groupe:**
  - Bouton "Supprimer" avec modal de confirmation
  - **Désaffectation automatique des élèves** (classe_id → null)
  - Avertissement visible si élèves présents
  - Désactivation logique (actif → false)

✅ **Navigation améliorée**
- **Tableau élèves cliquable:**
  - Clic sur ligne élève → Redirection fiche élève
  - Effet hover pour indiquer cliquabilité
  - Navigation fluide entre groupes et élèves

✅ **Création inscription directe**
- **Bouton "Nouvelle Inscription"** sur `/admin/inscriptions`
- Formulaire admin complet :
  - Infos élève (nom, prénom, date naissance, sexe, formule)
  - Infos tuteur (nom, prénom, email, téléphones)
  - Adresse (adresse, ville, code postal)
  - Infos santé (allergies, handicap)
- Création statut "en_attente" automatique
- Gain de temps pour enregistrements manuels/téléphoniques

✅ **Système de Toast amélioré**
- **Positionnement:** Haut-droite (fixed top-4 right-4)
- **z-index:** 50 (ne bloque jamais les modals centrés)
- **Auto-fermeture:** 5 secondes
- **Fermeture manuelle:** Bouton X
- **Variants:** default (succès) et destructive (erreur)
- **Stack vertical:** Support multi-toasts simultanés
- **Provider global:** ToastProvider dans root layout

✅ **Composant InlineEdit réutilisable**
- **Types supportés:** text, textarea, number
- **Interaction:** Clic pour éditer, Enter pour valider, Esc pour annuler
- **UI:** Icône Edit2 au hover, boutons Valider/Annuler
- **Utilisation future:** Prêt pour édition inline élèves, présences, etc.

✅ **Corrections d'hydratation**
- Fix erreur hydratation composants client
- Pattern "mounted" pour composants client-only
- Pas de flash de contenu non stylé

**Fichiers ajoutés/modifiés (Phase 10):**
- `src/components/ui/toast.tsx` - Composant toast
- `src/components/ui/inline-edit.tsx` - Édition inline
- `src/components/toast-provider.tsx` - Provider global
- `src/hooks/use-toast.ts` - Hook toast amélioré
- `src/app/admin/groupes/creer-groupe-modal.tsx` - Créer groupe
- `src/app/admin/groupes/modifier-groupe-modal.tsx` - Modifier groupe
- `src/app/admin/groupes/supprimer-groupe-button.tsx` - Supprimer groupe
- `src/app/admin/groupes/[id]/eleves-table.tsx` - Tableau cliquable
- `src/app/admin/inscriptions/creer-inscription-modal.tsx` - Inscription directe
- `src/lib/actions/groupes.ts` - Actions CRUD groupes (+150 lignes)
- `src/app/layout.tsx` - ToastProvider ajouté

---

## 🔧 COMMANDES UTILES

### Développement
```bash
npm run dev          # Serveur développement
npm run build        # Build production
npm run typecheck    # Vérifier TypeScript
npm run lint         # ESLint
```

### Database
```bash
# Générer types TypeScript depuis Supabase
npx supabase gen types typescript --project-id mxhvcgxzjrophndsklmb > src/types/database.types.ts
```

### Scripts Utilitaires
```bash
npx tsx scripts/create-admin.ts        # Créer admin
npx tsx scripts/create-professeur.ts   # Créer professeur
npx tsx scripts/create-parent.ts       # ✨ Créer parent
```

---

## ⚠️ PIÈGES COURANTS & SOLUTIONS

### 1. **Next.js 15+ : `params` est une Promise**
```typescript
// ❌ FAUX (cause erreur 404)
export default async function Page({ params }: { params: { id: string } }) {
  const id = params.id;
}

// ✅ BON
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
}
```

**Fichiers concernés:**
- `src/app/admin/eleves/[id]/page.tsx`
- `src/app/admin/inscriptions/[id]/page.tsx`
- `src/app/admin/groupes/[id]/page.tsx` ✨ NOUVEAU
- `src/app/prof/appel/[classeId]/page.tsx`
- `src/app/prof/eleves/[id]/page.tsx`
- `src/app/parent/enfants/[id]/page.tsx`

### 2. **RLS Policies : Ordre Critique**
Les policies RLS sont évaluées dans l'ordre. Si une policy trop restrictive est définie en premier, elle bloque l'accès même si une policy plus permissive existe après.

**Solution:**
- ✅ Supprimer les policies redondantes
- ✅ Garder UNE policy complète par action (SELECT/INSERT/UPDATE/DELETE)

**Exemple (Phase 7):**
```sql
-- ❌ PROBLÈME: Deux policies SELECT sur presences
DROP POLICY "Lecture présences" ON presences;  -- Restrictive (admin/prof)
-- ✅ Garder uniquement:
"Parents voient présences de leurs enfants"  -- Complète (admin/prof/parent)
```

### 3. **Supabase Queries : Foreign Keys Multiples**
Quand une table a 2+ foreign keys vers la même table, Supabase ne sait pas laquelle utiliser.

**Exemple:**
```typescript
// ❌ ERREUR
.select('valideur:valideur_id (nom, prenom)')
// Erreur: justifications a 2 FK vers professeur_accounts

// ✅ SOLUTION 1: Hint explicite
.select('valideur:professeur_accounts!justifications_valideur_id_fkey (nom, prenom)')

// ✅ SOLUTION 2: Omettre la relation problématique
.select('id, motif, statut, ...')  // Sans valideur
```

### 4. **Scripts TypeScript : Variables d'environnement**
Les scripts `.ts` n'auto-chargent pas `.env.local`.

**Solution:**
```typescript
// ✅ Ajouter en haut du script
import { config } from 'dotenv';
import { resolve } from 'path';
config({ path: resolve(__dirname, '../.env.local') });
```

**Fichiers:**
- `scripts/create-parent.ts` ✨ FIX APPLIQUÉ

### 5. **TailwindCSS v4 : Configuration**
Pas de fichier `tailwind.config.js` classique.

**Solution:**
```typescript
// tailwind.config.ts
import type { Config } from 'tailwindcss';
export default {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  // ... config
} satisfies Config;
```

---

## 📊 STATISTIQUES PROJET

### Code
- **Lignes totales:** ~19,000
- **Fichiers TypeScript:** 98+
- **Composants UI:** 20 (ShadCN)
- **Server Actions:** 10 fichiers
- **Migrations SQL:** 12

### Fonctionnalités
- **Pages:** 24 (+ groupes list + detail)
- **Routes protégées:** 19
- **Composants réutilisables:** 37+
- **Types messages WhatsApp:** 6

### Performance
- **Appel présences:** < 30 sec pour 25 élèves
- **Dashboard load:** < 1 sec
- **Build time:** ~15 sec
- **Build production:** ✅ Sans erreurs TypeScript

---

## 🐛 BUGS CONNUS & LIMITATIONS

### ✅ Fonctionnalités Complètes (Phases 0-9+)
- ✅ **Upload pièces jointes** : Upload images/PDF pour justifications (max 5MB)
- ✅ **Validation justifications** : Interface Admin complète avec voir/valider/refuser
- ✅ **Export Excel** : 4 types d'export (présences, stats, justifications, rapport mensuel)
- ✅ **Contact WhatsApp** : Boutons contextuels avec messages pré-remplis (6 types)
- ✅ **Gestion groupes** : Vue d'ensemble classes, stats en temps réel, détail élèves par groupe
- ✅ **Interface Parent** : Consultation présences, gestion justifications complète
- ✅ **Interface Professeur** : Appel ultra-rapide, suivi élèves
- ✅ **Interface Admin** : CRUD complet élèves, gestion groupes, présences, inscriptions, statistiques

### Bugs Résolus Récemment
- ✅ Chargement infini admin/prof (28-nov: Fix cookies + RLS)
- ✅ Erreur 404 pages dynamiques (28-nov: Fix `params` Promise)
- ✅ Parents ne voient pas présences (29-nov: Fix RLS policy)
- ✅ Erreur récupération justifications (29-nov: Fix FK Supabase)
- ✅ Erreur TypeScript professeur_accounts.nom (29-nov: Fix relation parent)

### Limitations Connues (Améliorations futures)
- ⚠️ Upload pièces jointes : Pas de preview images avant upload, pas de compression automatique
- ⚠️ WhatsApp : Boutons manuels uniquement (pas d'envoi automatique via API Business)
- ⚠️ Export Excel : Pas de filtres date dans l'UI, pas de graphiques automatiques
- ⚠️ Validation justifications : Interface Admin uniquement (pas accessible aux professeurs)
- ⚠️ Notifications : Un seul canal (WhatsApp manuel), pas d'email/SMS automatiques
- ⚠️ Tests : Pas de tests automatisés (unitaires/E2E)

---

## 📚 RESSOURCES UTILES

### Documentation Externe
- [Next.js 15 Docs](https://nextjs.org/docs)
- [Supabase Docs](https://supabase.com/docs)
- [ShadCN UI](https://ui.shadcn.com/)
- [TailwindCSS v4](https://tailwindcss.com/docs)

### Documentation Interne
- **Phase 6:** `docs/phase-6-TERMINE.md` - Interface Professeur
- **Phase 7:** `docs/phase-7-implementation.md` - Interface Parent
- **Phase 8:** `docs/phase-8-implementation.md` - Validation Justifications + Export
- **Phase 9:** `docs/phase-9-whatsapp-automatisation.md` - Contact WhatsApp
- **Feature Groupes:** `docs/feature-groupes.md` - Gestion Groupes (Classes) ✨ NOUVEAU
- **Fix 28-nov:** `docs/fix-chargement-infini-28-nov-2025.md`

---

## 🎯 PROCHAINES ÉTAPES (Phase 13+)

### 🔴 PRIORITÉ MAXIMALE - Documentation

**📝 URGENT : Consolidation Documentation**
- **Action requise** : Fusionner tous les docs de phases (phase-2 à phase-12) en UN SEUL document résumé concis
- **Objectif** : Avoir un historique complet condensé au lieu de 10+ fichiers séparés
- **Conserver tels quels** : Docs non-phases (fix-*.md, feature-*.md, setup-*.md)
- **Format** : Markdown concis, style bullet points, max 50 lignes par phase
- **Localisation** : `docs/phases-historique-complet.md`

Faire un système de notation, c'est-à-dire que chaque prof va avoir une certaine page où il va noter pour le cours directement l'élève. Qu'est-ce qu'il a récité et quelle est la note.

Les notes sont : Assez bien. Bien. Très bien. Excellent. Et à refaire. Et les parents pourront voir directement ce que leur enfant a récité, sachant qu'il y aura un historique pour les parents, de quel jour qu'est-ce qu'il a récité, quelle a été la note, quelle a été la remarque du professeur. Sachant que c'est une récitation du Coran, donc le professeur, quand il va noter, il va directement rentrer la sourate avec de où à où il a appris, de combien de quel verset à quel vers. Il faut que le système ait une mémoire.

C'est-à-dire que quand je clique, par exemple, sur la surat 10 et qu'il a fait le verset 1 à 20, et que par exemple il y a 100 versets.

Il faut que quand je fais le nouveau cours, par exemple le samedi prochain, parce que chaque la récitation, c'est chaque samedi.

Si samedi, je viens de me mettre la récitation, il faut que le système se souvienne et directement me mette la surat 10 à partir de 20, par exemple. Également, il y a un système de notation, c'est-à-dire par comportement. À chaque cours, le professeur va mettre une note, sachant que chaque élève aura partira avec 100 points.

Il y a un barème avec, selon les différentes choses qui ont été faites, un certain nombre de points à déduire et arriver à un certain seuil.

Par exemple, quand on arrive à 4 à 80 points, qu'on arrive à 60 points, quand on arrive à 40 points, il ya une punition associée. La punition peut différer. Tous les 20 points, c'est des grosses punitions. Et tout les 10 points enlevé, c'est des plus petites punitions, mais qui sont quand même douloureuses. On va dire, par exemple, Recopier cent fois quelque chose. Le barème de points à déduire, c'est selon les bêtises qui ont été faites, par exemple : le bavardage, aller aux toilettes fréquemment, se bagarrer en cours, etc. Et ce que les professeurs notent et déduisent, les parents sont notifiés, c'est-à-dire que sur l'application, sur le dashboard des parents, il y a un historique avec ce que l'enfant a fait, les points qui ont été déduits, etc. 

### 🔴 URGENCE CRITIQUE - Bugs à corriger immédiatement

Quand un parent justifie l'absence d'un de ses enfants, il peut faire beaucoup d'absences. Il peut justifier indéfiniment.

Et le problème, c'est que lui, l'admin Il reçoit du coup plusieurs notifications pour le même élève s'il a perçu le parent a justifié plusieurs fois.

Et ce qui se passe, c'est que pour la même journée, la même heure, le même motif, je peux accepter et refuser. C'est-à-dire, j'accepte à la base, et comme je reçois des plusieurs notifications, je peux refuser aussi.

Donc, il faut que ça soit une fois, quand les parents justifient pour leur enfant. Une fois, il ne peut plus revenir en arrière. C'est-à-dire, qu'il ne peut plus faire une deuxième demande, à part de supprimer la première.

Et comme ça, l'admin peut recevoir directement une seule demande

### ✅ Bugs récemment résolus (30-nov-2025)

1. **✅ RÉSOLU - Édition inline fiche élève**
   - 13 champs éditables (tuteur, adresse, infos santé)
   - Clic → Input/Textarea → Enter/Blur → Sauvegarde
   - Toast confirmation + gestion erreurs
   - Fichier : `eleve-editable-fields.tsx`

2. **✅ RÉSOLU - Affectation professeur → groupe**
   - Dropdown ajouté dans modals Créer/Modifier groupe
   - Fonctions `affecterProfesseurClasse()` / `desaffecterProfesseurClasse()` opérationnelles

### Phase 13 - Améliorations UX (Priorité HAUTE)
1. **Upload amélioré pièces jointes**
   - Preview images avant upload
   - Compression automatique (réduire taille)
   - Drag & drop
   - Suppression fichiers uploadés
   - Indicateur progression upload

2. **Tooltips et guidage utilisateur**
   - Tooltips sur boutons WhatsApp
   - Toast notifications après actions (validation, refus, etc.)
   - Tour guidé pour nouveaux utilisateurs (Admin/Prof/Parent)

3. **Statistiques enrichies**
   - Graphiques interactifs dashboard (Chart.js ou Recharts)
   - Export PDF rapports
   - Filtres date avancés dans UI

### Phase 14 - Interface Professeur étendue (Priorité MOYENNE)
1. **Page validation justifications professeur**
   - Route `/prof/justifications` (classes affectées uniquement)
   - Permissions configurables par Admin
   - Même interface que Admin mais scope limité

2. **Gestion notes comportement**
   - Notes comportement élèves (optionnel)
   - Commentaires pour parents
   - Historique notes

### Phase 15 - Automatisation & Notifications (Priorité MOYENNE)
1. **WhatsApp Business API (envoi automatique)**
   - Configuration Twilio ou Meta Business API
   - Envoi automatique après validation/refus justifications
   - Logs messages + retry automatique
   - Statistiques envois

2. **Notifications multi-canal**
   - Email (SendGrid/Resend) : Notifications importantes
   - SMS (Twilio) : Urgences uniquement
   - Push notifications PWA : Alertes temps réel

3. **Logs contacts & analytics**
   - Table `whatsapp_logs` (qui, quand, type message)
   - Dashboard analytics contacts
   - Export logs

### Phase 16 - Tests & Production (Priorité BASSE mais CRITIQUE avant mise en prod)
1. **Tests automatisés**
   - Jest : Tests unitaires (actions, utils)
   - Playwright : Tests E2E (parcours utilisateur complets)
   - Coverage minimum 70%

2. **CI/CD Pipeline**
   - GitHub Actions ou GitLab CI
   - Tests automatiques sur chaque commit
   - Déploiement automatique Vercel/Railway

3. **Monitoring & Observabilité**
   - Sentry : Tracking erreurs production
   - Posthog/Plausible : Analytics usage anonymisé
   - Uptime monitoring (UptimeRobot)

---

## 📞 SUPPORT

### Contacts
- **Développeur Principal:** James (Dev Agent)
- **Product Owner:** [À définir]
- **Admin Système:** [À définir]

### En cas de problème
1. Vérifier ce README
2. Consulter `docs/` pour détails phases
3. Vérifier logs console (F12)
4. Vérifier logs Supabase Dashboard

---

**Dernière mise à jour:** 29 novembre 2025
**Version:** 1.4.0 (Phase 9 + Gestion Groupes)
