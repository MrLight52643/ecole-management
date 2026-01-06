# 🕌 Mosquée Omar

Application web de gestion multi-organisations pour établissements d'enseignement Mosquée Omar.

## ⚡ Installation Rapide

```bash
npm install
npm run dev
```

Ouvrir [http://localhost:3000](http://localhost:3000)

## 🔧 Configuration

### Variables d'environnement (`.env.local`)

**Développement :**
```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://votre-projet.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=votre_cle_anon
SUPABASE_SERVICE_ROLE_KEY=votre_cle_service_role

# Application (HTTP OK en local)
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Email (Brevo)
BREVO_API_KEY=votre_cle_api_brevo
BREVO_FROM_EMAIL=noreply@votre-domaine.com
BREVO_FROM_NAME=Mosquée Omar

# Push Notifications (VAPID)
NEXT_PUBLIC_VAPID_PUBLIC_KEY=votre_cle_publique_vapid
VAPID_PRIVATE_KEY=votre_cle_privee_vapid
VAPID_SUBJECT=mailto:admin@mosquee-omar.fr
```

**Production :**
```env
# Application (HTTPS OBLIGATOIRE en production)
NEXT_PUBLIC_APP_URL=https://votre-domaine.com
```

### Obtenir clés Brevo
1. Créer compte sur https://brevo.com (gratuit 300 emails/jour)
2. Aller dans **SMTP & API** → **API Keys**
3. Créer une clé API v3
4. Copier dans `.env.local`

### Générer clés VAPID (Push Notifications)
```bash
node scripts/generate-vapid-keys.js
```
Copier la sortie dans `.env.local`

## ✅ Fonctionnalités Complètes

### 👨‍💼 Interface Admin
- ✅ Gestion élèves (CRUD, édition inline, archives)
- ✅ Gestion classes et professeurs
- ✅ Dashboard statistiques temps réel
- ✅ Suivi présences/absences/retards
- ✅ Gestion inscriptions (validation, refus, RDV)
- ✅ Système multi-organisations (isolation données)
- ✅ **Gestion comptes multi-rôles** (admin + prof, admin + parent)
- ✅ **RoleSwitcher** : changement d'interface en un clic
- ✅ Contrôle ouverture/fermeture inscriptions
- ✅ **Suppression intelligente multi-rôles** (préserve comptes)
- ✅ Paramètres système
- ✅ **Dark mode** avec persistance

### 👨‍🏫 Interface Professeur
- ✅ Appel rapide en classe
- ✅ Suivi présences élèves
- ✅ Affichage numéros WhatsApp avec labels (Papa/Maman)
- ✅ Changement de classe d'un élève
- ✅ Système points comportement (barème personnalisable)
- ✅ Déductions points avec punition optionnelle
- ✅ Suivi récitations Coran (progression élève)
- ✅ Gestion sessions cours (horaires, retards)
- ✅ **RoleSwitcher** (si multi-rôles)
- ✅ **Dark mode**

### 👨‍👩‍👧 Interface Parent
- ✅ Dashboard avec notifications temps réel (48h)
  - Absences récentes
  - Nouvelles récitations
  - Pertes de points + punitions
- ✅ **Push Notifications PWA** (absences, récitations, déductions)
- ✅ Fiche suivi enfant (présences, comportement, récitations)
- ✅ Justification absences en ligne (upload pièces jointes)
- ✅ Demandes prises en charge financière
- ✅ Changement mot de passe
- ✅ **RoleSwitcher** (si multi-rôles)
- ✅ **Dark mode**

### 📧 Emails Automatiques (Brevo)
- ✅ Confirmation réception inscription (public)
- ✅ Notification statut "contacté"
- ✅ Rendez-vous fixé (avec date/heure)
- ✅ Inscription refusée (avec raison)
- ✅ Inscription validée + identifiants parent
- ✅ Notification changement mot de passe
- ✅ **Identifiants professeurs** (réparation comptes orphelins)

### 🔔 Push Notifications (Web Push API)
- ✅ **Parents** : notifications pour absences, récitations, déductions
- ✅ **Admin** : notifications pour nouvelles inscriptions
- ✅ Service Worker avec gestion push
- ✅ Subscriptions avec VAPID keys
- ✅ **Gestion automatique** des subscriptions expirées
- ✅ **UI Setup** : activation dans sidebar (bell icon)
- ✅ **Floating prompt** : encouragement activation
- ✅ Routing automatique vers pages pertinentes

### 📱 PWA (Progressive Web App)
- ✅ Application installable (Android, iOS, Desktop)
- ✅ Mode hors ligne avec fallback
- ✅ **Mise à jour automatique instantanée** (vérification toutes les 5 min)
- ✅ Cache optimisé (NetworkFirst)
- ✅ Icônes et splash screens
- ✅ Mode standalone
- ✅ **Push Notifications natives**

### 🎯 Système Multi-Organisation & Multi-Rôles
- ✅ Isolation complète des données par organisation
- ✅ Filière Arabe / Filière Qoran
- ✅ Auto-affectation selon formule inscription
- ✅ **Comptes multi-rôles** : admin + prof, prof + parent, admin + parent
- ✅ **RoleSwitcher** : changement d'interface sans déconnexion
- ✅ **Suppression intelligente** :
  - Suppression prof → garde compte si admin/parent
  - Suppression élève → garde compte parent si autres enfants ou rôles
- ✅ **Protection comptes** : impossible de supprimer accidentellement
- ✅ Comptes parents créés automatiquement
- ✅ Liaison parent-élève automatique (`parent_eleves`)
- ✅ Mot de passe temporaire envoyé par email
- ✅ Gestion multi-enfants (un parent peut avoir plusieurs enfants)

### 🖼️ Gestion des Photos
- ✅ Upload photos élèves (Supabase Storage)
- ✅ **Avatar automatique** avec initiales si pas de photo
- ✅ **Photo obligatoire pour enfants**, optionnelle pour adultes
- ✅ Génération automatique URL avatar (ui-avatars.com)
- ✅ Compression et optimisation images

### 🎨 Interface Utilisateur
- ✅ **Dark mode** avec toggle (persistance localStorage)
- ✅ Sidebar responsive (collapse/expand)
- ✅ Thème adaptatif (clair/sombre)
- ✅ Composants ShadcN UI
- ✅ Toast notifications (Sonner)
- ✅ Formulaires multi-étapes (wizards)

## 🛠️ Technologies

- **Next.js 15** (App Router) + TypeScript
- **Supabase** (PostgreSQL + Auth + Storage + RLS)
- **TailwindCSS** + ShadcN UI
- **React Hook Form** + Zod
- **Brevo** (emails transactionnels)
- **next-pwa** (Progressive Web App)
- **Web Push API** (VAPID notifications)
- **Sonner** (toast notifications)

## 📁 Structure

```
src/
├── app/                    # Pages (routes Next.js)
│   ├── admin/             # Interface administrateur
│   │   ├── fix-profs/     # Réparation profs orphelins
│   │   └── ...
│   ├── prof/              # Interface professeur
│   ├── parent/            # Interface parent
│   └── inscription/       # Formulaire public
│       ├── adulte/        # Inscription adultes
│       └── enfant/        # Inscription enfants
├── components/            # Composants réutilisables
│   ├── ui/               # Composants ShadcN
│   ├── role-switcher.tsx # Changement de rôle
│   ├── theme-toggle.tsx  # Dark mode toggle
│   └── push-notification-setup.tsx
├── lib/
│   ├── actions/          # Server Actions
│   │   ├── fix-orphan-profs.ts # Réparation comptes
│   │   └── multi-roles.ts      # Gestion multi-rôles
│   ├── email/            # Templates et envoi emails (Brevo)
│   ├── notifications/    # Push notifications (VAPID)
│   ├── supabase/         # Config Supabase
│   └── validations/      # Schémas Zod
│       ├── adulte.ts     # Validation formulaire adulte
│       └── eleve.ts      # Validation formulaire enfant
├── public/
│   └── sw-push-handler.js # Service Worker push handler
└── types/                # Types TypeScript générés
```

## 🚀 Scripts

```bash
npm run dev              # Développement (port 3000)
npm run build            # Build production
npm start                # Serveur production
npm run lint             # Vérification code
node scripts/generate-vapid-keys.js  # Générer clés VAPID
npx tsx scripts/fix-orphan-profs.ts  # Réparer profs orphelins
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
- ✅ **Protection multi-rôles** : suppression intelligente
- ✅ **VAPID keys** : authentification push notifications

## 🗂️ Base de Données

### Tables principales
- `organisations` - Filières (Arabe/Qoran)
- `eleves` - Élèves avec photo (avatar auto si absent)
- `classes` - Classes et groupes
- `professeurs` - Professeurs
- `professeur_accounts` - Comptes utilisateurs (multi-rôles)
- `affectations_profs_classes` - Liens prof-classe
- `presences` - Présences/absences/retards
- `recitations_coran` - Suivi récitations
- `deductions_points` - Déductions comportement + punition
- `punitions` - Historique punitions (lecture seule)
- `inscriptions` - Demandes inscription (enfants + adultes)
- `parent_eleves` - Liens parent-enfant (multi-enfants)
- `prises_en_charge` - Demandes aide financière
- `justifications` - Justificatifs absence
- `notification_subscriptions` - Subscriptions push notifications

### Triggers automatiques
- Réinitialisation mensuelle comportement
- Création automatique solde points élève
- Auto-affectation organisation (héritage depuis élève)
- Mise à jour `updated_at` automatique

### RLS (Row Level Security)
- ✅ Isolation par organisation
- ✅ Contrôle accès par rôle (admin, professeur, parent)
- ✅ Parents : accès uniquement à leurs enfants
- ✅ Profs : accès uniquement à leur organisation
- ✅ Admin : accès complet à leur organisation

## 🎨 Personnalisation

- **Couleurs** : `src/app/globals.css`
- **Thème clair/sombre** : Variables CSS dans globals.css
- **Avatars par défaut** : Couleur de fond dans actions (vert pour adultes, bleu pour enfants)

## 🔧 Maintenance

### Réparer les professeurs orphelins
Si des professeurs n'ont pas de compte de connexion :
```bash
npx tsx scripts/fix-orphan-profs.ts
```
Ou accéder à `/admin/fix-profs` dans l'interface admin.

### Régénérer les types TypeScript (Supabase)
```bash
npx supabase gen types typescript --project-id VOTRE_PROJECT_ID > src/types/database.types.ts
```

### Vérifier les push notifications
1. Activer les notifications dans l'interface (bell icon)
2. Vérifier la table `notification_subscriptions`
3. Tester avec une absence/récitation/déduction

## ⚠️ Notes Importantes

### Multi-rôles
- Un utilisateur peut avoir plusieurs rôles (admin + prof, prof + parent)
- La suppression d'un rôle **ne supprime PAS le compte** si d'autres rôles existent
- Le RoleSwitcher permet de changer d'interface sans déconnexion

### Photos
- **Enfants** : photo obligatoire (upload ou avatar auto)
- **Adultes** : photo optionnelle (avatar auto si absent)
- Format avatars : `https://ui-avatars.com/api/?name=Prenom+Nom&size=200&background=COULEUR&color=fff`

### Push Notifications
- Nécessite **HTTPS en production** (obligatoire pour Web Push API)
- Fonctionne en local avec HTTP pour développement
- Les subscriptions expirées (410/404) sont automatiquement désactivées

## 📞 Comptes de Test

**Admin Principal:**
- Email: `mehedhbiali78@gmail.com`
- Rôles: Admin + Professeur
- Peut switcher entre les deux interfaces

---

💙 **Développé pour Mosquée Omar**

**Dernière mise à jour** : Janvier 2026
**Version** : 2.0 (Multi-rôles + Push Notifications)
