# 📚 README PROJET - École Management

**Document Master de Référence**
**Date:** 2025-12-02
**Projet:** Application de Gestion École Coranique
**Version:** 1.9.0 - Phase 13 COMPLÉTÉE ✨

> ⚠️ **IMPORTANT:** Ce document contient TOUT ce qu'un développeur doit savoir pour travailler sur ce projet. Pour les détails d'implémentation des phases, consulter `docs/phases-historique-complet.md`.

---

## 🎯 VUE D'ENSEMBLE RAPIDE

### Qu'est-ce que c'est ?
Application web complète pour gérer une école coranique (400-500 élèves) :
- **Admin** : Gestion élèves, professeurs, classes, inscriptions, présences, statistiques, suivi heures professeurs
- **Professeur** : Appel présences ultra-rapide, enregistrement heures arrivée/départ, suivi élèves, notation récitations/comportement
- **Parent** : Consultation présences enfants, justifications absences, historique récitations/comportement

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
✅ Phase 13:  Récitations Coran + Comportement   [████████████████████] 100% ✨ COMPLÉTÉE
   └─ Isolation données par professeur          [████████████████████] 100% 🔒 SÉCURISÉ

📋 Phase 14:  Automatisation notifications       [░░░░░░░░░░░░░░░░░░░░]   0% - À FAIRE
📋 Phase 15:  Tests & Production                 [░░░░░░░░░░░░░░░░░░░░]   0% - À FAIRE
```

### Fonctionnalités clés disponibles
- ✅ **3 rôles complets** : Admin, Professeur, Parent
- ✅ **CRUD complet** : Élèves, Professeurs, Groupes (classes)
- ✅ **Récitations Coran** : Notation avec mémoire automatique progression ✨
- ✅ **Points Comportement** : Système automatisé déductions/punitions (16 motifs) ✨
- ✅ **Présences** : Appel ultra-rapide (< 30 sec), historique, stats
- ✅ **Suivi heures professeurs** : Pop-up 15min avant + saisie manuelle heure arrivée ✨
- ✅ **Justifications** : Création parent, validation admin, pièces jointes
- ✅ **Export Excel** : 4 types (présences, stats, justifications, rapport)
- ✅ **Contact WhatsApp** : Boutons contextuels, 6 types messages pré-remplis
- ✅ **Inscriptions** : Formulaire public + création directe admin

---

## 📁 STRUCTURE DU PROJET

```
ecole-management/
├── src/app/                    # Pages Next.js (App Router)
│   ├── (auth)/login/           # Connexion (admin/prof/parent)
│   ├── admin/                  # Interface Admin (protected)
│   │   ├── dashboard/          # Stats temps réel
│   │   ├── eleves/             # CRUD élèves
│   │   ├── professeurs/        # CRUD professeurs
│   │   ├── groupes/            # CRUD groupes (classes)
│   │   ├── presences/          # Gestion présences
│   │   ├── inscriptions/       # Workflow inscriptions
│   │   └── justifications/     # Validation justifications
│   ├── prof/                   # Interface Professeur (protected)
│   │   ├── dashboard/          # Widget cours + stats
│   │   ├── appel/[classeId]/   # Appel ultra-rapide
│   │   ├── recitations/        # ✨ Notation récitations Coran
│   │   ├── comportement/       # ✨ Déductions points comportement
│   │   └── eleves/             # Consultation élèves
│   └── parent/                 # Interface Parent (protected)
│       ├── dashboard/          # Liste enfants + stats
│       ├── enfants/[id]/       # Détail enfant
│       └── justifications/     # Gestion justifications
├── src/components/ui/          # ShadCN UI (20+ composants)
├── src/lib/
│   ├── actions/                # Server Actions (13 fichiers)
│   │   ├── recitations.ts      # ✨ Récitations Coran
│   │   ├── comportement.ts     # ✨ Points comportement
│   │   └── professeur-classes.ts # 🔒 Isolation données professeur
│   ├── supabase/               # Clients Supabase
│   ├── utils/                  # Utilitaires (whatsapp, etc.)
│   └── validations/            # Schémas Zod
├── scripts/                    # Scripts utilitaires
│   ├── create-admin.ts
│   ├── create-professeur.ts
│   └── create-parent.ts
├── supabase/migrations/        # 18 migrations SQL
│   ├── 20251202_create_recitations_coran.sql           # ✨ Phase 13
│   ├── 20251202_create_bareme_comportement.sql         # ✨ Phase 13
│   ├── 20251202_create_system_comportement_v2.sql      # ✨ Phase 13
│   └── 20251202_fix_recitations_rls.sql                # 🔒 Sécurité
└── docs/                       # Documentation complète
    ├── README-Projet.md        # ⭐ CE FICHIER
    └── phases-historique-complet.md  # Historique phases 2-13
```

---

## 🗄️ ARCHITECTURE BASE DE DONNÉES

### Tables Principales

**Comptes & Utilisateurs**
- `professeur_accounts` : Comptes utilisateurs (admin/professeur/parent)
- `professeurs` : Données professeurs
- `parent_eleves` : Liaison parents → enfants (M2M)

**Élèves & Classes**
- `eleves` : Élèves avec infos complètes (santé, tuteur, etc.)
- `classes` : Groupes/classes avec horaires, capacité
- `affectations_profs_classes` : Professeurs → Classes

**Présences & Justifications**
- `presences` : Présences quotidiennes (present/absent/retard)
- `justifications` : Demandes justification absences (workflow 3 statuts)
- `sessions_cours` : Suivi heures arrivée/départ professeurs

**Inscriptions**
- `inscriptions` : Workflow inscriptions (5 statuts)

**Récitations & Comportement** ✨ NOUVEAU (Phase 13)
- `recitations_coran` : Récitations avec mémoire automatique progression
- `bareme_comportement` : 16 motifs de déductions points
- `deductions_points` : Historique déductions comportement
- `solde_points_eleves` : Solde actuel (cache calculé, départ 100 pts)
- `punitions` : Punitions auto-générées selon seuils (90/80/60/40 pts)

> **Détails techniques complets** : Voir fichiers individuels dans `supabase/migrations/`

---

## 🔐 AUTHENTIFICATION & AUTORISATION

### Rôles & Redirections
```typescript
// Login redirection
if (role === 'admin')       → /admin/dashboard
if (role === 'professeur')  → /prof/dashboard
if (role === 'parent')      → /parent/dashboard
```

### Protection des Routes
- `/admin/*` → requireRole(['admin'])
- `/prof/*` → requireRole(['professeur'])
- `/parent/*` → requireRole(['parent'])

### Fonction Critique
```typescript
// lib/auth/actions.ts - Utilise .rpc() PostgreSQL
export async function getCurrentUserRole() {
  const { data } = await supabase.rpc('get_user_role');
  return data as 'admin' | 'professeur' | 'parent' | null;
}
```

---

## 🚀 DÉMARRAGE RAPIDE

### Installation
```bash
cd /mnt/c/Users/oka26/ecole-management
npm install
```

### Configuration `.env.local`
```bash
NEXT_PUBLIC_SUPABASE_URL=https://mxhvcgxzjrophndsklmb.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon_key>
SUPABASE_SERVICE_ROLE_KEY=<service_role_key>
```

### Lancer l'app
```bash
npm run dev  # → http://localhost:3000
```

### Créer des comptes
```bash
# Admin
npx tsx scripts/create-admin.ts

# Professeur
npx tsx scripts/create-professeur.ts

# Parent
npx tsx scripts/create-parent.ts
```

---

## 📝 FONCTIONNALITÉS PAR RÔLE

### 👨‍💼 ADMIN
- **Dashboard** : Stats globales + graphiques 7 derniers jours
- **CRUD** : Élèves, Professeurs, Groupes (classes)
- **Gestion** : Présences, Inscriptions (workflow 5 statuts)
- **Validation** : Justifications absences (voir/valider/refuser)
- **Export** : Excel (4 types), WhatsApp (6 messages contextuels)

### 👨‍🏫 PROFESSEUR
- **Dashboard** : Pop-up notification 15min avant le cours
- **Appel** : Ultra-rapide < 30 sec (P/A/R + clavier + auto-save 3s) + saisie heure arrivée
- **Suivi** : Élèves de ses classes uniquement (stats + historique) 🔒
- **Récitations** : Notation Coran avec mémoire automatique progression (élèves de ses classes) ✨
- **Comportement** : Déductions points selon barème (16 motifs), punitions auto-générées ✨
- **Isolation** : Accès uniquement aux élèves de ses classes affectées 🔒

### 👨‍👩‍👧‍👦 PARENT
- **Dashboard** : Liste enfants + accès rapide justifications
- **Consultation** : Présences (taux, historique), Récitations ✨, Comportement ✨
- **Justifications** : Créer/Modifier/Supprimer (si statut='en_attente')
- **Alertes** : Absences non justifiées, Points comportement bas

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

---

## ⚠️ PIÈGES COURANTS & SOLUTIONS

### 1. Next.js 15+ : `params` est une Promise
```typescript
// ❌ FAUX
export default async function Page({ params }: { params: { id: string } }) {
  const id = params.id;
}

// ✅ BON
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
}
```

### 2. RLS Policies : Ordre Critique
- Les policies sont évaluées dans l'ordre
- Supprimer les policies redondantes
- Garder UNE policy complète par action (SELECT/INSERT/UPDATE/DELETE)

### 3. Supabase Foreign Keys Multiples
```typescript
// ❌ ERREUR (justifications a 2 FK vers professeur_accounts)
.select('valideur:valideur_id (nom, prenom)')

// ✅ SOLUTION : Hint explicite
.select('valideur:professeur_accounts!justifications_valideur_id_fkey (nom, prenom)')
```

### 4. Scripts TypeScript : Variables d'environnement
```typescript
// ✅ Ajouter en haut du script
import { config } from 'dotenv';
import { resolve } from 'path';
config({ path: resolve(__dirname, '../.env.local') });
```

---

## 📊 STATISTIQUES PROJET

**Code :**
- Lignes totales : ~22,000+
- Fichiers TypeScript : 110+
- Composants UI : 22 (ShadCN) - Progress, Separator ajoutés
- Server Actions : 13 fichiers
- Migrations SQL : 18

**Fonctionnalités :**
- Pages : 26+
- Routes protégées : 21+
- Composants réutilisables : 45+
- Types messages WhatsApp : 6
- Motifs comportement : 16
- Notes récitation : 5 (a_refaire → excellent)
- Fonctions PostgreSQL : 6

**Performance :**
- Appel présences : < 30 sec pour 25 élèves
- Dashboard load : < 1 sec
- Build time : ~15 sec
- Build production : ✅ Sans erreurs TypeScript

---

## 🐛 BUGS CONNUS & LIMITATIONS

### ✅ Bugs Résolus Récemment
- ✅ Chargement infini admin/prof (28-nov: Fix cookies + RLS)
- ✅ Erreur 404 pages dynamiques (28-nov: Fix `params` Promise)
- ✅ Parents ne voient pas présences (29-nov: Fix RLS policy)
- ✅ Justifications multiples pour même absence (30-nov: Contrainte UNIQUE)
- ✅ **Isolation données professeurs** (02-déc: Classes/élèves hardcodés → Server Actions sécurisées) 🔒 ✨
- ✅ Composants UI manquants (02-déc: Progress + Separator ajoutés)
- ✅ Types TypeScript incomplets (02-déc: database.types.ts régénéré)

### Limitations Connues (Améliorations futures)
- ⚠️ Upload pièces jointes : Pas de preview images avant upload, pas de compression auto
- ⚠️ WhatsApp : Boutons manuels uniquement (pas d'envoi automatique via API Business)
- ⚠️ Export Excel : Pas de filtres date dans l'UI, pas de graphiques automatiques
- ⚠️ Notifications : Un seul canal (WhatsApp manuel), pas d'email/SMS automatiques
- ⚠️ Tests : Pas de tests automatisés (unitaires/E2E)

Urgent à corriger :

Quand un élève est mis en retard, il est également compté comme une présence.

L'actuellement, quand j'ai mis un retard, c'est compté comme un retard, et il n'y a pas de présence qui sont comptés.

Quand je mets un retard à un élève, la présence est également comptée. Également, quand je clique sur "Voir tout" en tant que parent, quand je clique sur "Éléves" sur mes enfants, j'ai la fiche élève.

Quand j'y vais dans "Absence et présence", je clique sur "Voir tout" pour les absences. J'ai une erreur 404. On avait déjà eu une erreur similaire. Également rajouté prise en charge des élèves.

Qu'est-ce que c'est? C'est quand un parent prend en charge un élève, un autre élève. Cet autre élève, il est déjà rattaché à ses parents.

Il y a pareil sur la fiche élève. Prend en charge un autre élève par l'inscription. C'est une option qu'on peut choisir, et c'est l'admin qui choisit quels élèves va être rattagé à ce parent. Lui, il va recevoir un message sur son dashboard et il y'aura une section ou il pourra les attribué. Lors de la création d'une inscription par l'admin, c'est-à-dire dans son dashboard admin, il peut rajouter l'option "élèves à être pris en charge", qui sont les élèves qu'on doit prendre en charge.

Quand cette option est activée dans une autre page, il y aura une liste des élèves qui doivent être pris en charge, et il pourra l'affecter à une des personnes lors de l'inscription, qui a cliqué sur le bouton "prendre en charge un élève". Il va pouvoir voir que tel parent a choisi de prendre en charge un élève, et lui, il va pouvoir affecter un élève aux parents. Egalement rajouter que dans le dashboard admin, quand l'admin va sur professeur et qu'il modifie les informations du professeur, il peut également modifier le groupe à cet endroit. Également, rajouter la possibilité de filtrer pour l'admin pour les différents endroits où on peut filtrer, par exemple, professeur, élève, etc. dans cet endroit. Rajouter un petit filtre et un petit icône de recherche. Si il n'y en a pas, et pour ce qui est du filtre, on peut filtrer partout et les items pas par groupe, parce qu'ils filtraient par tuteur, etc. Par exemple, dans l'onglet "présence/absence", on peut filtrer par les absences du jour, les présences et les retards. 
Également sur le dashboard parents, quand il y a les élèves en dessous qui s'affiche, il y a écrit "classe non affectée", sauf que les classes sont affectées. Également, j'ai deux logos.

Il y en a un qui devrait être mis à la place où il est écrit "École coranique". À la place de ça, il doit remettre ce logo là.

L'autre, il devrait tout en haut dans l'onglet, quand l'onglet s'affiche, il s'affiche ici le logo. Les 2 images sont dans C:\Users\oka26\ecole-management\src\img. Remplacez tous les endroits où il y a écrit "école coranique" par "Mosquée Oumar". Également "accélérer" plutôt le fait de naviguer quand on saisit une date, par exemple, dans l'inscription. Également, quand on a fini entièrement l'inscription, il y a le bouton en-dessous "Nouvelle inscription".

Je veux que tu rajoutes un bouton à côté pour pouvoir revenir à la page initiale où il y a écrit "Connexion" et "Nouvelle inscription". 

---

## 📚 RESSOURCES UTILES

### Documentation Externe
- [Next.js 15 Docs](https://nextjs.org/docs)
- [Supabase Docs](https://supabase.com/docs)
- [ShadCN UI](https://ui.shadcn.com/)
- [TailwindCSS v4](https://tailwindcss.com/docs)

### Documentation Interne
- **Historique complet** : `docs/phases-historique-complet.md` ⭐ (Phases 2-13 consolidées)
- **Fix 28-nov** : `docs/fix-chargement-infini-28-nov-2025.md`

---

## 🎯 PROCHAINES ÉTAPES (Phase 14+)

### 🔴 BUGS CONNUS

**Modification inline justifications** ⚠️ EN ATTENTE
- Problème : La modification inline des justifications n'est pas encore prise en compte
- Impact : Mineur - les parents doivent utiliser le formulaire modal complet
- Priorité : Basse 


### ✅ Documentation consolidée (02-déc-2025)

**Phase 13 - Récitations Coran + Comportement - COMPLÉTÉE**
- ✅ Backend Supabase : 5 tables + 6 fonctions PostgreSQL
- ✅ Frontend Professeur : 2 pages complètes (récitations + comportement)
- ✅ Frontend Parent : 2 composants affichage (historique récitations + solde points)
- ✅ Statistiques temps réel : Pages professeur avec données live
- ✅ **Isolation données** : Server Actions sécurisées pour classes/élèves par professeur
- ✅ Composants UI : Progress + Separator ajoutés
- ✅ Build production : 0 erreur TypeScript

### Phase 14 - Améliorations UX (Priorité HAUTE)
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

### Phase 15 - Interface Professeur étendue (Priorité MOYENNE)
1. **Page validation justifications professeur**
   - Route `/prof/justifications` (classes affectées uniquement)
   - Permissions configurables par Admin
   - Même interface que Admin mais scope limité

2. **Gestion notes comportement**
   - Notes comportement élèves (optionnel)
   - Commentaires pour parents
   - Historique notes

### Phase 16 - Automatisation & Notifications (Priorité MOYENNE)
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

### Phase 17 - Tests & Production (Priorité BASSE mais CRITIQUE avant mise en prod)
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
2. Consulter `docs/phases-historique-complet.md` pour détails phases
3. Vérifier logs console (F12)
4. Vérifier logs Supabase Dashboard

---

**Dernière mise à jour:** 2 décembre 2025
**Version:** 1.9.0 (Phase 13 COMPLÉTÉE : Récitations Coran + Comportement + Isolation données)
