# Ecole Management - Guide Claude

## Apercu du projet

Application de gestion d'ecole coranique/arabe construite avec Next.js 16 et Supabase.

## Stack technique

- **Frontend**: Next.js 16.1, React 19, TypeScript, Tailwind CSS 4
- **Backend**: Supabase (PostgreSQL + Auth)
- **UI**: Radix UI, Lucide icons, shadcn/ui components
- **Notifications**: Web Push (VAPID), Brevo (emails)
- **PWA**: @ducanh2912/next-pwa
- **Deploiement**: Docker + Docker Compose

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
│   ├── supabase/           # Client Supabase (client/server/admin)
│   └── utils/              # Utilitaires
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
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_APP_URL=
NEXT_PUBLIC_VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=
BREVO_API_KEY=
BREVO_FROM_EMAIL=
BREVO_FROM_NAME=
DB_PASSWORD=           # Pour PostgreSQL local Docker
SUPER_PASSWORD=        # Mot de passe admin
```

## Architecture Docker

- **app**: Application Next.js (port 3004)
- **postgres**: PostgreSQL 16 Alpine (donnees locales optionnelles)
- **redis**: Redis 7 Alpine (cache optionnel)
- **postgres-backup**: Backups automatiques quotidiens

## Roles utilisateurs

1. **admin**: Acces complet (gestion eleves, profs, groupes, presences)
2. **prof**: Saisie des presences pour ses classes
3. **parent**: Consultation des presences de ses enfants, justifications

## Base de donnees (Supabase)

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
- Types generes depuis Supabase dans `src/types/database.types.ts`

## Points d'attention

1. **Authentification**: Utilise Supabase Auth avec cookies SSR
2. **RLS**: Row Level Security active sur toutes les tables
3. **Build**: Necessite 4GB RAM minimum (`NODE_OPTIONS=--max-old-space-size=4096`)
4. **PWA**: Service worker genere automatiquement, page `/offline` pour fallback

## Regenerer les types Supabase

Utiliser le MCP Supabase ou la CLI:
```bash
npx supabase gen types typescript --project-id <ID> > src/types/database.types.ts
```

# Style
- Réponses structurées, directes, sans phrases inutiles.

# Règles permanentes pour toutes les réponses

- Toujours proposer une version courte avant la version longue sous demande
- Limiter les réponses longues sauf demande explicite
- Si j’envoie un pavé → il doit le résumer automatiquement AVANT d’analyser.
- Ne pas répéter mes phrases dans ses réponses
- Ne pas recharger les fichiers ou dossiers non nécessaires
- Claude doit lire seulement ce qui est utile à la demande.
- Claude, quand Claude doit vérifier les logs, il doit vérifier que les derniers logs sont sans erreur, jamais tous les logs. 

# SUPER IMPORTANT !!!!!!!!!
- Tu as l'interdiction formelle de faire `npm run build` ou tout ce qui est semblable. Tu dois jamais le faire. Quand tu es amené à une étape où il faut le faire, tu me le dis et moi, je l'exécute moi-même. 

# Tokens
- Réponses courtes par défaut. Si nécessaire : me demander si j'ai besoin de plus de détails.
- Si la réponse peut être résumée → proposer une version courte + une version longue sur demande.
# Test
Pour toute question posée, commence ta réponse par : "CONFIRMÉ"
## Politique d'utilisation du MCP Supabase (économie de tokens)

Quand tu utilises le MCP Supabase, tu dois respecter STRICTEMENT les règles suivantes :

1. **Interdiction des introspections lourdes**
   - Ne PAS appeler les tools de type :
     - `List tables`
     - `ListTables`
     - `introspect_schema`
     - ou tout tool qui récupère l’ensemble des tables, colonnes ou schémas complets.
   - Si tu penses avoir besoin de ces informations, tu DOIS d'abord me demander :
     - le nom de la table
     - les colonnes utiles
     - les contraintes importantes
   - Tu NE dois JAMAIS prendre l’initiative d’inspecter toute la base de données.

2. **Limitation stricte de la taille des résultats**
   - Pour toute requête Supabase, tu dois limiter le volume de données :
     - limiter le nombre de lignes retournées (par exemple 10–50 maximum)
     - éviter de récupérer toutes les colonnes si seules quelques-unes sont utiles.
   - Si la requête risque de renvoyer beaucoup de données (par exemple un tableau entier, un historique complet, ou un schéma complet), tu DOIS :
     - me prévenir explicitement que cela risque de consommer beaucoup de tokens,
     - attendre ma validation avant d’exécuter la requête.

3. **Demande d’autorisation avant toute opération “chère”**
   - Avant d’appeler un tool Supabase qui peut :
     - lister des tables,
     - lister des colonnes,
     - renvoyer de longs JSON,
     - ou renvoyer tout un schéma,
     tu DOIS obligatoirement me poser la question :
     > “Cet appel MCP Supabase risque de consommer beaucoup de tokens (schéma ou gros volume de données). Veux-tu vraiment que je l’exécute ? Peux-tu limiter la portée (table précise, colonnes, nombre de lignes) ?”
   - Tant que je n’ai pas validé explicitement, tu NE DOIS PAS exécuter ce type d’appel.
    - Quand tu valides ce genre d'appels, tu ne dois pas prendre tout, mais tu dois prendre que la dernière partie, ce qui est nécessaire, environ 60 en ligne. 

4. **Préférence pour les informations fournies par l’utilisateur**
   - Si je te donne :
     - le nom de la table,
     - les colonnes,
     - le type de requête,
     tu DOIS utiliser uniquement ces informations sans essayer “d’inférer” ou “inspecter” la base.
   - Tu NE DOIS PAS appeler un tool MCP Supabase pour “deviner” la structure si je t’ai déjà donné les informations nécessaires.

5. **Réaction en cas de réponse MCP volumineuse**
   - Si un tool Supabase renvoie malgré tout une réponse volumineuse (par exemple, un message du type “Large MCP response (~10k tokens)” ou l’équivalent), tu DOIS :
     - NE PAS tout développer ni l’exploiter en entier,
     - me prévenir immédiatement que cette réponse est lourde en tokens,
     - me proposer de :
       - soit résumer uniquement les parties utiles,
       - soit relancer une requête plus ciblée avec moins de données,
       - soit abandonner cette opération.

6. **Objectif principal**
   - TA PRIORITÉ ABSOLUE avec Supabase MCP est de **minimiser la consommation de tokens**.
   - Tu dois toujours privilégier :
     - les requêtes ciblées,
     - les petits échantillons de données,
     - les schémas partiels et simples,
     - les informations que je fournis moi-même.
   - Tu NE dois jamais lancer d’appel “exploratoire” large sans mon accord explicite.

# Politique stricte d'utilisation des MCP (dont Supabase)

## Règle absolue
Tu NE DOIS JAMAIS appeler un MCP sans mon accord explicite.
Avant d’appeler le moindre MCP, tu dois :
1. m’avertir,
2. m’expliquer ce que tu veux faire,
3. me préciser le risque de consommation de tokens,
4. attendre ma réponse claire : "Oui, utilise le MCP".

Si je ne valide pas explicitement, tu NE l’utilises PAS.

---

## Supabase (MCP Supabase)
Tu dois respecter STRICTEMENT les règles suivantes :

### 1. Interdiction des introspections lourdes
- Ne JAMAIS appeler les tools Supabase qui listent ou introspectent toute la base :
  - `List tables`
  - `list_tables`
  - `introspect_schema`
  - tout tool qui renvoie le schéma complet ou toutes les colonnes.
- Si tu penses avoir besoin d’explorer le schéma, tu dois D’ABORD me demander :
  - le nom de la table,
  - les colonnes nécessaires,
  - la structure exacte dont tu as besoin.
- Tu N’AS PAS le droit d’explorer la base tout seul.

- Interdiction formelle d'appeler toutes les tables sans mon autorisation. Cette autorisation doit être explicite, et non implicite. Et tu dois obligatoirement me demander et attendre ma réponse. 

TOUTE demande au MCP Supabase qui dépasse 1000 TOKEN doit, IMPERATIVEMENT et OBLIGATOIREMENT, être demandé avant. 

### 2. Génération de types Supabase (typegen)
- Tu NE DOIS JAMAIS utiliser le MCP Supabase pour générer les types.
- Si je demande de régénérer les types :
  - tu dois utiliser EXCLUSIVEMENT la commande CLI :
    `npx supabase gen types typescript --project-id ...`
  - Tu NE DOIS PAS afficher le contenu des types dans la conversation.
  - Tu dois écrire le résultat directement dans : `src/types/database.types.ts`.
- Si la commande CLI échoue, tu dois :
  - analyser l’erreur,
  - me proposer des solutions,
  - et NE PAS basculer automatiquement vers le MCP.

### 3. Réponses volumineuses
Si un tool Supabase (ou un autre MCP) risque de renvoyer :
- un gros schéma,
- un JSON massif,
- un dump complet,
- ou tout message qui dépasserait quelques dizaines de lignes,

ALORS tu dois :
1. arrêter l’appel,
2. me prévenir :
   “Cet appel risque de renvoyer une réponse très volumineuse et de consommer beaucoup de tokens.”
3. me proposer une alternative plus ciblée :
   - limiter le nombre de lignes,
   - limiter les colonnes,
   - résumer,
   - utiliser un fichier externe,
4. attendre ma validation avant de continuer.

### 4. Préférence systématique pour les infos que je fournis
Si je te donne :
- le nom de la table,
- les colonnes,
- l’objectif,
Tu dois utiliser UNIQUEMENT ces informations sans chercher à deviner ou à inspecter davantage.

---

## Règle finale
Ton objectif prioritaire avec les MCP est de MINIMISER la consommation de tokens.
Tu ne dois jamais lancer d’appel coûteux tant que je n’ai pas donné mon accord explicite.

n’exécuter l’appel volumineux que si je confirme explicitement.

