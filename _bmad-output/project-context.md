---
project_name: 'ecole-management'
user_name: 'Oka26'
date: '2026-04-27'
sections_completed: ['technology_stack', 'architecture', 'patterns', 'rules', 'pages', 'database']
existing_patterns_found: 12
---

# Project Context for AI Agents

_Règles critiques et patterns que les agents IA doivent suivre dans ce projet. Focus sur les détails non-évidents._

---

## Technology Stack & Versions

| Technologie | Version | Usage |
|---|---|---|
| Next.js | 16.0.4 | Framework principal (App Router) |
| React | 19.2.0 | UI |
| TypeScript | 5.9.3 | Typage strict (`strict: true`) |
| Tailwind CSS | 4.1.17 | Styling (via `@tailwindcss/postcss`) |
| PostgreSQL | 16 | Base de données (via `pg` 8.17.2, pas d'ORM) |
| NextAuth | 5.0.0-beta.30 | Authentification |
| Radix UI | multiples | Composants accessibles |
| shadcn/ui | - | Surcouche Radix (composants dans `src/components/ui/`) |
| Zod | 4.1.13 | Validation des schémas |
| React Hook Form | 7.68.0 | Gestion des formulaires |
| jsPDF | 4.0.0 | Génération PDF |
| web-push | 3.6.7 | Notifications push (VAPID) |
| nodemailer | 7.0.13 | Emails SMTP |
| next-pwa | 10.2.9 | PWA (service worker) |
| recharts | 3.5.0 | Graphiques |
| date-fns | 4.1.0 | Manipulation de dates |

---

## Architecture

### Déploiement
- **Docker + Docker Compose** sur VPS
- `output: 'standalone'` dans next.config.ts pour Docker
- Dev sur **port 3004**, build avec `--webpack` (Turbopack uniquement en dev via `--turbo`)
- WSL2 : polling activé (`WATCHPACK_POLLING=true`)
- Build nécessite `NODE_OPTIONS=--max-old-space-size=4096` (4 Go min)

### Structure des dossiers
```
src/
├── app/                    # App Router Next.js
│   ├── admin/              # Pages administration (dashboard, élèves, profs, groupes...)
│   ├── prof/               # Pages professeurs (appel, presences, devoirs...)
│   ├── parent/             # Pages parents (enfants, presences, justifications...)
│   ├── inscription/        # Formulaires inscription publics
│   ├── op/[token]/         # Opérateur (super-admin, route obscure)
│   └── api/                # Routes API
├── components/
│   └── ui/                 # Composants shadcn/ui (button, card, dialog, table...)
├── lib/
│   ├── actions/            # Server Actions (35+ fichiers, un par domaine métier)
│   ├── auth/               # NextAuth v5 (auth.ts, auth.config.ts, actions.ts)
│   ├── db/                 # Pool PostgreSQL singleton
│   ├── email/              # SMTP nodemailer
│   ├── notifications/      # Web Push VAPID
│   ├── pdf/                # jsPDF
│   ├── security/           # Rate limiting
│   ├── storage/            # Stockage fichiers uploads
│   ├── validations/        # Schémas Zod
│   └── utils/              # Utilitaires
├── hooks/                  # Custom React hooks
└── types/
    ├── database.types.ts   # Types DB maintenus manuellement (héritage Supabase)
    └── next-auth.d.ts      # Extension des types NextAuth
```

### Rôles utilisateurs (hiérarchie stricte)
1. **operateur** : super-admin technique. Authentifié via env vars (`OPERATOR_EMAIL`, `OPERATOR_PASSWORD_HASH`). Route obscure `/op/[token]/`. Au-dessus de tout.
2. **admin** : gestion pédagogique (élèves, profs, groupes, présences)
3. **prof** : saisie présences pour ses classes
4. **parent** : consultation présences, justifications

---

## Patterns de code critiques

### Base de données
- **Jamais d'ORM.** Toujours du SQL brut via `query()`, `queryOne()`, `execute()` de `src/lib/db/index.ts`
- Pool singleton : `import { query, queryOne, execute, transaction } from '@/lib/db'`
- `queryOne<T>()` retourne `T | null` (vérifier null avant usage)
- `query<T>()` retourne `T[]`
- Transactions : utiliser `transaction(async (client) => { ... })`
- Les types DB sont dans `src/types/database.types.ts` — maintenu **manuellement**, ne jamais générer automatiquement

### Server Actions
- Tous dans `src/lib/actions/` — un fichier par domaine métier
- Retournent `{ success: boolean, error?: string, data?: T }`
- Toujours `'use server'` en première ligne
- Validation Zod avant toute opération DB

### Authentification (NextAuth v5)
- Import : `import { auth } from '@/lib/auth'` ou `import { auth } from '@/lib/auth/auth'`
- Vérification session côté serveur dans les pages/actions
- L'opérateur est authentifié via env vars (pas en DB), retourne `role: 'operateur'`
- Support multi-rôles : `session.user.roles` est un tableau

### Composants UI
- shadcn/ui dans `src/components/ui/` — ne pas modifier les primitives directement
- Icons : `lucide-react` (principal) + `@phosphor-icons/react`
- Toasts : `sonner` via `src/components/toast-provider.tsx`
- Formulaires : toujours `react-hook-form` + `@hookform/resolvers/zod`

### Naming
- Fichiers : **kebab-case** (`eleve-form.tsx`)
- Composants : **PascalCase** (`EleveForm`)
- Server Actions : **camelCase** (`getEleveById`)
- Alias import : `@/*` → `./src/*`

---

## Pages de l'application

### Admin (35+ pages)
- `/admin/dashboard` — tableau de bord
- `/admin/eleves` + `/admin/eleves/[id]` — gestion élèves
- `/admin/parents` + `/admin/parents/[id]` — gestion parents
- `/admin/professeurs` + `/admin/professeurs/[id]` — gestion profs
- `/admin/groupes` + `/admin/groupes/[id]` — classes/groupes
- `/admin/presences` — présences globales
- `/admin/inscriptions` + `/admin/inscriptions/[id]` — dossiers inscription
- `/admin/justifications` — justifications d'absences
- `/admin/comportements` — comportements élèves
- `/admin/devoirs` — devoirs
- `/admin/recitations` — récitations
- `/admin/cycle-scolaire` — gestion cycle scolaire
- `/admin/heures-professeurs` — heures des profs
- `/admin/archives` — archives
- `/admin/parametres` — paramètres système, comptes, permissions
- `/admin/prises-en-charge` — prises en charge

### Prof
- `/prof/dashboard`, `/prof/appel/[classeId]`, `/prof/presences`, `/prof/eleves`, `/prof/devoirs`, `/prof/recitations`, `/prof/comportement`, `/prof/parametres`

### Parent
- `/parent/dashboard`, `/parent/enfants`, `/parent/enfants/[id]`, `/parent/enfants/[id]/presences`, `/parent/justifications`, `/parent/devoirs`, `/parent/recitations`, `/parent/prises-en-charge`, `/parent/parametres`

### Public
- `/inscription`, `/inscription/enfant`, `/inscription/adulte` — formulaires publics
- `/login`, `/reset-password`
- `/offline` — fallback PWA
- `/legal/*` — CGU, confidentialité, mentions légales

### Opérateur (route obscure)
- `/op/[token]/` — dashboard opérateur
- `/op/[token]/admins`, `/op/[token]/donnees`, `/op/[token]/base`, `/op/[token]/sauvegardes`, `/op/[token]/systeme`

---

## Règles critiques à ne pas rater

1. **Jamais `npm run build`** — c'est interdit, l'utilisateur le fait lui-même.
2. **PostgreSQL direct** — aucun ORM, aucun query builder. SQL brut uniquement.
3. **`database.types.ts` manuel** — ne jamais générer ni écraser ce fichier automatiquement.
4. **NextAuth v5 beta** — API différente de v4. `auth()` est le point d'entrée principal (pas `getServerSession`).
5. **PWA en production seulement** — le service worker n'est généré qu'en `NODE_ENV=production`.
6. **Tailwind CSS v4** — syntaxe `@tailwindcss/postcss`, pas l'ancienne config `tailwind.config.js`.
7. **TypeScript strict** — `strict: true`, pas de `any` implicite.
8. **Pas d'ORM** — ne jamais introduire Prisma, Drizzle, ou autre.
9. **Uploads** — stockage local via `src/lib/storage/`, volume Docker `uploads_data`.
10. **L'opérateur n'est pas en DB** — authentifié uniquement via variables d'environnement.
11. **Multi-rôles** — un utilisateur peut avoir plusieurs rôles simultanément (`session.user.roles[]`).
12. **Build mémoire** — toujours `NODE_OPTIONS=--max-old-space-size=4096` pour le build.
