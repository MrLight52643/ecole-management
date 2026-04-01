# Ecole Management - Guide Claude

## Apercu du projet

Application de gestion d'ecole coranique/arabe construite avec Next.js 16 et PostgreSQL, deployee sur VPS avec Docker.

## Stack technique

- **Frontend**: Next.js 16.1, React 19, TypeScript, Tailwind CSS 4
- **Backend**: PostgreSQL 16 direct (via `pg`), NextAuth v5
- **UI**: Radix UI, Lucide icons, shadcn/ui components
- **Notifications**: Web Push (VAPID), Hostinger via SMTP (nodemailer)
- **PWA**: @ducanh2912/next-pwa
- **Deploiement**: Docker + Docker Compose sur VPS

## Structure des dossiers

```
src/
├── app/                    # App Router Next.js
│   ├── admin/              # Pages administration
│   ├── prof/               # Pages professeurs
│   ├── parent/             # Pages parents
│   ├── inscription/        # Formulaires inscription publics
│   └── api/                # Routes API
├── components/             # Composants reutilisables
│   └── ui/                 # Composants shadcn/ui
├── lib/
│   ├── actions/            # Server Actions
│   ├── auth/               # NextAuth config (auth.ts, auth.config.ts, actions.ts)
│   ├── db/                 # Pool PostgreSQL (pg) - connexion directe
│   ├── email/              # Envoi d'emails SMTP (nodemailer)
│   ├── constants/          # Constantes metier
│   ├── data/               # Donnees statiques
│   ├── helpers/            # Helpers metier
│   ├── notifications/      # Web Push (VAPID)
│   ├── pdf/                # Generation PDF (jspdf)
│   ├── security/           # Rate limiting
│   ├── storage/            # Stockage local fichiers (uploads)
│   ├── utils/              # Utilitaires
│   └── validations/        # Schemas Zod
├── hooks/                  # Custom React hooks
└── types/                  # Types TypeScript (database.types.ts)
```

## Commandes principales

```bash
# Developpement
npm run dev              # Port 3004 avec Turbopack
npm run dev:fast         # Avec plus de memoire

# Build
npm run build            # Build webpack standard
npm run build:light      # Build leger (moins de RAM)
npm run build:analyze    # Analyser le bundle

# Production
npm start                # Lancer en production (port 3004)

# Docker
docker compose build     # Construire l'image
docker compose up -d     # Lancer les conteneurs
docker compose logs -f   # Voir les logs
```

## Variables d'environnement requises

Fichier `.env.local` pour le dev, `.env` pour Docker:

```
# Base de donnees
DATABASE_URL=            # postgresql://ecole_user:PASSWORD@postgres:5432/ecole_management
DB_PASSWORD=             # Mot de passe PostgreSQL

# Authentification
NEXTAUTH_SECRET=
NEXTAUTH_URL=
SUPER_PASSWORD=          # Mot de passe admin

# Application
NEXT_PUBLIC_APP_URL=

# Email SMTP (Hostinger)
SMTP_HOST=
SMTP_PORT=
SMTP_SECURE=
SMTP_USER=
SMTP_PASSWORD=
SMTP_FROM_EMAIL=
SMTP_FROM_NAME=

# Push notifications
NEXT_PUBLIC_VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=

# Operateur (super-admin technique)
OPERATOR_ROUTE_SECRET=     # Hash aleatoire pour l'URL obscure
OPERATOR_EMAIL=            # Email operateur
OPERATOR_PASSWORD_HASH=    # Hash bcrypt du mot de passe
```

## Architecture Docker

- **app**: Application Next.js (port 3004), volume `uploads_data` pour le stockage fichiers
- **postgres**: PostgreSQL 16 Alpine, volume `postgres_data`
- **redis**: Redis 7 Alpine (cache optionnel), volume `redis_data`
- **postgres-backup**: Backups automatiques quotidiens (7j/4sem/6mois)

## Roles utilisateurs

1. **operateur**: Super-admin technique (un seul compte, au-dessus de tout). Acces total : gestion admins, toutes les donnees, browser DB, systeme, backups. Auth via env vars (pas en DB). Route obscure : `/op/[token]/`
2. **admin**: Gestion pedagogique (eleves, profs, groupes, presences)
3. **prof**: Saisie des presences pour ses classes
4. **parent**: Consultation des presences de ses enfants, justifications

Hierarchie : Operateur > Admin > Prof / Parent

## Base de donnees (PostgreSQL direct)

Connexion via `DATABASE_URL` avec le package `pg` (pool dans `src/lib/db/index.ts`).

Tables principales:
- `eleves`: Informations des eleves
- `parents`: Informations des parents
- `professeurs`: Informations des professeurs
- `groupes`: Classes/groupes d'eleves
- `presences`: Enregistrements de presence
- `inscriptions`: Demandes d'inscription
- `sessions_actives`: Sessions de cours en cours

## Conventions de code

- Noms de fichiers: kebab-case (`eleve-form.tsx`)
- Composants: PascalCase (`EleveForm`)
- Server Actions dans `src/lib/actions/`
- Types dans `src/types/database.types.ts` (maintenus manuellement, heritage Supabase)

## Points d'attention

1. **Authentification**: NextAuth v5 (next-auth beta 30), config dans `src/lib/auth/`
2. **Base de donnees**: PostgreSQL direct via `pg`, pas d'ORM, requetes SQL brutes
3. **Build**: Necessite 4GB RAM minimum (`NODE_OPTIONS=--max-old-space-size=4096`)
4. **PWA**: Service worker genere automatiquement, page `/offline` pour fallback
5. **Types DB**: `database.types.ts` est un fichier legacy Supabase, maintenu manuellement. Pas de generation automatique.

# Style
- Reponses structurees, directes, sans phrases inutiles.

# Regles permanentes pour toutes les reponses

- Toujours proposer une version courte avant la version longue sous demande
- Limiter les reponses longues sauf demande explicite
- Si j'envoie un pave → il doit le resumer automatiquement AVANT d'analyser.
- Ne pas repeter mes phrases dans ses reponses
- Ne pas recharger les fichiers ou dossiers non necessaires
- Claude doit lire seulement ce qui est utile a la demande.
- Claude, quand Claude doit verifier les logs, il doit verifier que les derniers logs sont sans erreur, jamais tous les logs.
- Quand tu as un doute sur le nom d'une table ou que tu dois rajouter des tables ou modifier des tables, n'hésite pas à vérifier avec Postgres. Ça, c'est quand tu as vraiment un doute. Quand tu es certain, tu ne vérifies pas. 
# Tokens
- Reponses courtes par defaut. Si necessaire : me demander si j'ai besoin de plus de details.
- Si la reponse peut etre resumee → proposer une version courte + une version longue sur demande.

# Test
Pour toute question posee, commence ta reponse par : "CONFIRME"

# Politique de protection de la base de donnees PostgreSQL

## Regle absolue
Tu NE DOIS JAMAIS executer de requete SQL destructrice sans mon accord explicite.

## Requetes interdites sans autorisation
- `DROP TABLE`, `DROP DATABASE`, `TRUNCATE`
- `DELETE` sans clause `WHERE` precise
- `ALTER TABLE` qui supprime des colonnes
- `UPDATE` sans clause `WHERE` precise (risque de mise a jour massive)
- Toute migration de schema non validee

## Avant toute requete d'ecriture (INSERT, UPDATE, DELETE)
1. M'expliquer ce que la requete va faire
2. Preciser le nombre de lignes impactees (si possible)
3. Attendre ma validation explicite

## Requetes de lecture (SELECT)
- Toujours limiter les resultats (`LIMIT 50` max par defaut)
- Ne pas recuperer toutes les colonnes si seules quelques-unes sont utiles
- Si la requete risque de renvoyer un gros volume, me prevenir avant

## Preference pour les infos fournies par l'utilisateur
Si je donne le nom de la table, les colonnes, l'objectif : utiliser UNIQUEMENT ces informations sans inspecter davantage.

# Politique stricte d'utilisation des MCP

## Regle absolue
Tu NE DOIS JAMAIS appeler un MCP sans mon accord explicite.
Avant d'appeler le moindre MCP, tu dois :
1. m'avertir,
2. m'expliquer ce que tu veux faire,
3. me preciser le risque de consommation de tokens,
4. attendre ma reponse claire : "Oui, utilise le MCP".

Si je ne valide pas explicitement, tu NE l'utilises PAS.

## Reponses volumineuses
Si un MCP risque de renvoyer un gros volume de donnees :
1. Me prevenir immediatement
2. Proposer une alternative plus ciblee
3. Attendre ma validation avant de continuer

## Objectif
Minimiser la consommation de tokens. Toujours privilegier les requetes ciblees et les infos fournies par l'utilisateur.
