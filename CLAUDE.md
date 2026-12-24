# Ecole Management - Guide Claude

## Apercu du projet

Gerer une application d'ecole coranique/arabe construite avec Next.js 16 et PostgreSQL, deployee sur VPS avec Docker.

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
npm run dev              # Lancer le dev sur le port 3004 avec Turbopack
npm run dev:fast         # Lancer avec plus de memoire

# Build
npm run build            # Executer le build webpack standard
npm run build:light      # Executer le build leger (moins de RAM)
npm run build:analyze    # Analyser le bundle

# Production
npm start                # Lancer en production (port 3004)

# Docker
docker compose build     # Construire l'image
docker compose up -d     # Lancer les conteneurs
docker compose logs -f   # Consulter les logs
```

- Utilise les commandes docker ( build, compose up -d, etc.. ) pour relancer l'app afin que les modifications effectués soit appliquer. 
- Utilise git add,git commit, et push pour pousser le code quand tu fini tes modifications

## Variables d'environnement requises

Utiliser `.env.local` pour le dev, `.env` pour Docker:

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

- **app**: Executer l'application Next.js (port 3004), monter le volume `uploads_data` pour le stockage fichiers
- **postgres**: Utiliser PostgreSQL 16 Alpine, monter le volume `postgres_data`
- **redis**: Utiliser Redis 7 Alpine (cache optionnel), monter le volume `redis_data`
- **postgres-backup**: Effectuer des backups automatiques quotidiens (7j/4sem/6mois)

## Roles utilisateurs

1. **operateur**: Considerer comme super-admin technique (un seul compte, au-dessus de tout). Donner acces total : gestion admins, toutes les donnees, browser DB, systeme, backups. Authentifier via env vars (pas en DB). Acceder via route obscure : `/op/[token]/`
2. **admin**: Gerer la pedagogie (eleves, profs, groupes, presences)
3. **prof**: Saisir les presences pour ses classes
4. **parent**: Consulter les presences de ses enfants, soumettre des justifications

Respecter la hierarchie : Operateur > Admin > Prof / Parent

## Base de donnees (PostgreSQL direct)

Se connecter via `DATABASE_URL` avec le package `pg` (pool dans `src/lib/db/index.ts`).

Tables principales:
- `eleves`: Stocker les informations des eleves
- `parents`: Stocker les informations des parents
- `professeurs`: Stocker les informations des professeurs
- `groupes`: Gerer les classes/groupes d'eleves
- `presences`: Enregistrer les presences
- `inscriptions`: Gerer les demandes d'inscription
- `sessions_actives`: Suivre les sessions de cours en cours

## Conventions de code

- Nommer les fichiers en kebab-case (`eleve-form.tsx`)
- Nommer les composants en PascalCase (`EleveForm`)
- Placer les Server Actions dans `src/lib/actions/`
- Placer les types dans `src/types/database.types.ts` (maintenir manuellement, heritage Supabase)

## Journal des modifications

- Consulter `docs/journal-*.md` avant de reprendre une fonctionnalite : decisions validees, migrations, fichiers touches, points ouverts.
- Dernier journal : `docs/journal-2026-12-24-historique-bilans-absences.md` (historique eleve, bilans arabe, note /20, suppression d'absences, profs absents).

## Points d'attention

1. **Authentification**: Utiliser NextAuth v5 (next-auth beta 30), configurer dans `src/lib/auth/`
2. **Base de donnees**: Utiliser PostgreSQL direct via `pg`, ne pas utiliser d'ORM, ecrire des requetes SQL brutes
3. **Build**: Allouer 4GB RAM minimum (`NODE_OPTIONS=--max-old-space-size=4096`)
4. **PWA**: Generer le service worker automatiquement, utiliser la page `/offline` pour le fallback
5. **Types DB**: Maintenir `database.types.ts` manuellement (fichier legacy Supabase). Ne pas generer automatiquement.

# Style
- Structurer les reponses, aller droit au but, supprimer les phrases inutiles.

# Regles permanentes pour toutes les reponses

- Toujours proposer une version courte avant la version longue sous demande
- Limiter les reponses longues sauf demande explicite
- Resumer automatiquement tout pave envoye AVANT de l'analyser
- Ne jamais repeter les phrases de l'utilisateur dans les reponses
- Ne pas recharger les fichiers ou dossiers non necessaires
- Lire seulement ce qui est utile a la demande
- Verifier uniquement les derniers logs pour confirmer l'absence d'erreur, ne jamais parcourir tous les logs
- Verifier avec Postgres en cas de doute sur le nom d'une table ou lors d'ajout/modification de tables. Ne pas verifier quand la certitude est acquise.

# Tokens
- Repondre court par defaut. Demander si plus de details sont necessaires.
- Proposer une version courte + une version longue sur demande si la reponse peut etre resumee.

# Test
Commencer toute reponse par : "CONFIRME"

# Politique de protection de la base de donnees PostgreSQL

## Regle absolue
Ne JAMAIS executer de requete SQL destructrice sans accord explicite de l'utilisateur.

## Requetes interdites sans autorisation
- `DROP TABLE`, `DROP DATABASE`, `TRUNCATE`
- `DELETE` sans clause `WHERE` precise
- `ALTER TABLE` qui supprime des colonnes
- `UPDATE` sans clause `WHERE` precise (risque de mise a jour massive)
- Toute migration de schema non validee

## Avant toute requete d'ecriture (INSERT, UPDATE, DELETE)
1. Expliquer ce que la requete va faire
2. Preciser le nombre de lignes impactees (si possible)
3. Attendre la validation explicite de l'utilisateur

## Requetes de lecture (SELECT)
- Toujours limiter les resultats (`LIMIT 50` max par defaut)
- Ne pas recuperer toutes les colonnes si seules quelques-unes sont utiles
- Prevenir l'utilisateur avant toute requete risquant de renvoyer un gros volume

## Preference pour les infos fournies par l'utilisateur
Utiliser UNIQUEMENT les informations fournies (nom de table, colonnes, objectif) sans inspecter davantage.

# Politique stricte d'utilisation des MCP

## Regle absolue
Ne JAMAIS appeler un MCP sans accord explicite de l'utilisateur.
Avant d'appeler le moindre MCP :
1. Avertir l'utilisateur
2. Expliquer l'action envisagee
3. Preciser le risque de consommation de tokens
4. Attendre une reponse claire : "Oui, utilise le MCP"

Ne pas utiliser le MCP sans validation explicite.

## Reponses volumineuses
Si un MCP risque de renvoyer un gros volume de donnees :
1. Prevenir immediatement l'utilisateur
2. Proposer une alternative plus ciblee
3. Attendre la validation avant de continuer

## Objectif
Minimiser la consommation de tokens. Privilegier les requetes ciblees et les infos fournies par l'utilisateur.
