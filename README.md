# 🕌 Mosquée Omar 

Application web de gestion multi-organisations pour établissements d'enseignement Mosquée Omar.

## ⚡ Installation Rapide

```bash
npm install
npm run dev
```

Ouvrir [http://localhost:3004](http://localhost:3004)

## 🔧 Configuration

### Variables d'environnement (`.env.local`)

**Développement :**
```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://votre-projet.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=votre_cle_anon
SUPABASE_SERVICE_ROLE_KEY=votre_cle_service_role

# Application (HTTP OK en local)
NEXT_PUBLIC_APP_URL=http://localhost:3004

# Email (Resend)
RESEND_API_KEY=re_votre_cle_api
RESEND_FROM_EMAIL=onboarding@resend.dev
RESEND_FROM_NAME=Mosquée-Omar
```

**Production :**
```env
# Application (HTTPS OBLIGATOIRE en production)
NEXT_PUBLIC_APP_URL=https://votre-domaine.com
```

### Obtenir clé Resend
1. Créer compte sur https://resend.com (gratuit 3000 emails/mois)
2. Aller sur https://resend.com/api-keys
3. Créer une clé API
4. Copier dans `.env.local`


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
- ✅ Affichage numéros WhatsApp avec labels (Papa/Maman selon inscription)
- ✅ Changement de classe d'un élève (vers n'importe quelle classe)
- ✅ Système points comportement (barème personnalisable)
- ✅ Déductions points avec punition optionnelle
- ✅ Suivi récitations Coran (progression élève)
- ✅ Gestion sessions cours (horaires, retards)

### 👨‍👩‍👧 Interface Parent
- ✅ Dashboard avec notifications temps réel (48h)
  - Absences récentes
  - Nouvelles récitations
  - Pertes de points + punitions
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

### 📱 PWA (Progressive Web App)
- ✅ Application installable (Android, iOS, Desktop)
- ✅ Mode hors ligne avec fallback
- ✅ Mise à jour automatique instantanée (5 min)
- ✅ Cache optimisé (NetworkFirst)
- ✅ Icônes et splash screens
- ✅ Mode standalone

### 🎯 Système Multi-Organisation
- ✅ Isolation complète des données par organisation
- ✅ Filière Arabe / Filière Qoran
- ✅ Auto-affectation selon formule inscription
- ✅ **Comptes parents créés automatiquement** (création élève, validation inscription, modification email)
- ✅ **Liaison parent-élève automatique** (table `parent_eleves`)
- ✅ Mot de passe temporaire envoyé par email
- ✅ Gestion multi-enfants (un parent peut avoir plusieurs enfants)

## 🛠️ Technologies

- **Next.js 15** (App Router) + TypeScript
- **Supabase** (PostgreSQL + Auth + Storage)
- **TailwindCSS** + ShadcN UI
- **React Hook Form** + Zod
- **Resend** (emails transactionnels)
- **next-pwa** (Progressive Web App)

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
- ✅ Rate limiting (cache mémoire)
  - Login: 5 tentatives / 15 min
  - Inscription: 3 soumissions / 1h
  - ⚠️ Note: Fonctionne sur 1 instance serveur uniquement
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
- `deductions_points` - Déductions comportement + punition optionnelle
- `punitions` - Historique punitions (lecture seule)
- `inscriptions` - Demandes inscription
- `parent_accounts` - Comptes parents
- `parent_eleves` - Liens parent-enfant
- `prises_en_charge` - Demandes aide financière
- `justifications` - Justificatifs absence

### Triggers automatiques
- Réinitialisation mensuelle comportement
- Création automatique solde points élève
- Auto-affectation organisation (héritage depuis élève)

## 🎨 Personnalisation

Couleurs et thème dans `src/app/globals.css`.

## ⚠️ À Faire / Bugs Connus

Aucun bug connu actuellement.

## 📞 Comptes de Test

**Admin Filière Arabe:**
- Email: `admin@arabe.test`
- MDP: Configurer lors du premier lancement

**Admin Filière Qoran:**
- Email: `mehedhbiali78@gmail.com`
- MDP: `Admin123`

---

💙 Développé pour Mosquée Omar
