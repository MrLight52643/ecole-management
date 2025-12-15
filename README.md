# 🕌 Mosquée Omar - Gestion École Coranique

Application web de gestion multi-organisations pour établissements d'enseignement coranique.

## ⚡ Installation Rapide

```bash
npm install
npm run dev
```

Ouvrir [http://localhost:3004](http://localhost:3004)

## 🔧 Configuration

### Variables d'environnement (`.env.local`)

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://votre-projet.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=votre_cle_anon
SUPABASE_SERVICE_ROLE_KEY=votre_cle_service_role

# Application
NEXT_PUBLIC_APP_URL=http://localhost:3004

# Email (Resend)
RESEND_API_KEY=re_votre_cle_api
RESEND_FROM_EMAIL=onboarding@resend.dev
RESEND_FROM_NAME=Mosquée-Omar

# Redis (PRODUCTION uniquement - Optionnel en dev)
# Utilise cache mémoire si absent
UPSTASH_REDIS_REST_URL=https://votre-instance.upstash.io
UPSTASH_REDIS_REST_TOKEN=votre_token_redis
```

### Obtenir clé Resend
1. Créer compte sur https://resend.com (gratuit 3000 emails/mois)
2. Aller sur https://resend.com/api-keys
3. Créer une clé API
4. Copier dans `.env.local`

### Configurer Redis (Production uniquement)
1. Créer compte gratuit sur https://console.upstash.com
2. Créer une base Redis (région proche de votre hébergeur)
3. Copier REST URL et Token dans `.env.local`
4. En développement, Redis est optionnel (utilise cache mémoire)

## ✅ Fonctionnalités Complètes

### 👨‍💼 Interface Admin
- ✅ Gestion élèves (CRUD, édition inline, archives)
- ✅ Gestion classes et professeurs
- ✅ Dashboard statistiques temps réel
- ✅ Suivi présences/absences/retards
- ✅ Gestion inscriptions (validation, refus, RDV)
- ✅ Système multi-organisations (isolation données)
- ✅ Gestion comptes utilisateurs (multi-rôles)
- ✅ Contrôle ouverture/fermeture inscriptions
- ✅ Paramètres système

### 👨‍🏫 Interface Professeur
- ✅ Appel rapide en classe
- ✅ Suivi présences élèves
- ✅ Système points comportement (barème personnalisable)
- ✅ Déductions points et punitions auto
- ✅ Suivi récitations Coran (progression élève)
- ✅ Gestion sessions cours (horaires, retards)

### 👨‍👩‍👧 Interface Parent
- ✅ Fiche suivi enfant (présences, comportement, récitations)
- ✅ Justification absences en ligne (upload pièces jointes)
- ✅ Demandes prises en charge financière
- ✅ Changement mot de passe

### 📧 Emails Automatiques (Resend)
- ✅ Confirmation réception inscription (public)
- ✅ Notification statut "contacté"
- ✅ Rendez-vous fixé (avec date/heure)
- ✅ Inscription refusée (avec raison)
- ✅ Inscription validée + identifiants parent
- ✅ Notification changement mot de passe

### 🎯 Système Multi-Organisation
- ✅ Isolation complète des données par organisation
- ✅ Filière Arabe / Filière Qoran
- ✅ Auto-affectation selon formule inscription
- ✅ Comptes parents créés automatiquement
- ✅ Mot de passe temporaire envoyé par email

## 🛠️ Technologies

- **Next.js 15** (App Router) + TypeScript
- **Supabase** (PostgreSQL + Auth + Storage)
- **TailwindCSS** + ShadcN UI
- **React Hook Form** + Zod
- **Resend** (emails transactionnels)

## 📁 Structure

```
src/
├── app/                    # Pages (routes Next.js)
│   ├── admin/             # Interface administrateur
│   ├── prof/              # Interface professeur
│   ├── parent/            # Interface parent
│   └── inscription/       # Formulaire public
├── components/            # Composants réutilisables
│   └── ui/               # Composants ShadcN
├── lib/
│   ├── actions/          # Server Actions
│   ├── email/            # Templates et envoi emails
│   ├── supabase/         # Config Supabase
│   └── validations/      # Schémas Zod
└── types/                # Types TypeScript générés
```

## 🚀 Scripts

```bash
npm run dev      # Développement (port 3004)
npm run build    # Build production
npm start        # Serveur production
npm run lint     # Vérification code
```

## 🔐 Sécurité

- ✅ Authentification Supabase Auth
- ✅ Row Level Security (RLS) sur toutes les tables
- ✅ Middleware protection des routes + contrôle rôles
- ✅ Validation serveur + client (Zod)
- ✅ Isolation multi-organisation
- ✅ Rate limiting (Redis en prod, mémoire en dev)
  - Login: 5 tentatives / 15 min
  - Inscription: 3 soumissions / 1h
- ✅ Headers de sécurité (HSTS, CSP, X-Frame-Options)

## 🗂️ Base de Données

### Tables principales
- `organisations` - Filières (Arabe/Qoran)
- `eleves` - Élèves avec photo
- `classes` - Classes et groupes
- `professeurs` - Professeurs
- `affectations_profs_classes` - Liens prof-classe
- `presences` - Présences/absences/retards
- `recitations_coran` - Suivi récitations
- `deductions_points` - Comportement
- `punitions` - Punitions automatiques
- `inscriptions` - Demandes inscription
- `parent_accounts` - Comptes parents
- `parent_eleves` - Liens parent-enfant
- `prises_en_charge` - Demandes aide financière
- `justifications` - Justificatifs absence

### Triggers automatiques
- Réinitialisation mensuelle comportement
- Création automatique solde points élève
- Génération punitions selon seuils

## 🎨 Personnalisation

Couleurs et thème dans `src/app/globals.css`.

## ⚠️ À Faire / Bugs Connus

Aucun bug connu actuellement.

## 📞 Comptes de Test

**Admin Filière Arabe:**
- Email: `admin@arabe.test`
- MDP: Configurer lors du premier lancement

**Admin Filière Qoran:**
- Email: `admin@qoran.test`
- MDP: Configurer lors du premier lancement

---

💙 Développé pour Mosquée Omar
