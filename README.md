# Application de Gestion École Coranique

Application web complète de gestion scolaire pour établissement d'enseignement coranique.

## 🎯 Fonctionnalités Principales

### Phase 1 - MVP Admin ✅
- ✅ Gestion complète des élèves (CRUD avec édition inline)
- ✅ Gestion des classes et groupes (9 groupes)
- ✅ Gestion des professeurs et affectations
- ✅ Dashboard statistiques temps réel
- ✅ Suivi présences/absences/retards
- ✅ Formulaire inscription en ligne
- ✅ Système d'archivage élèves (actif/inactif)
- ✅ Contrôle ouverture/fermeture des inscriptions
- ✅ Page dédiée archives avec recherche et désarchivage

### Phase 2 - Interface Professeur ✅
- ✅ Appel rapide en classe
- ✅ Système de points comportementaux avec barème
- ✅ Déductions de points et punitions automatiques
- ✅ Suivi des heures de cours
- ✅ Gestion des présences par classe

### Phase 3 - Interface Parent ✅
- ✅ Fiche de suivi enfant
- ✅ Justification absences en ligne avec pièces jointes
- ✅ Système de prises en charge financière
- ✅ Validation des demandes par l'admin

### Mises à jour récentes (Décembre 2024)
- ✅ **Réinitialisation mensuelle automatique du comportement** : Les points de comportement se réinitialisent à 0 automatiquement chaque mois via trigger SQL
- ✅ **Système d'archives simplifié** : Suppression du système de réinscription manuel, archivage/désarchivage simple par l'admin
- ✅ **Contrôle des inscriptions** : Interface admin pour activer/désactiver les inscriptions avec visibilité conditionnelle du bouton sur la page d'accueil

## 🛠️ Stack Technique

- **Framework**: Next.js 14 (App Router)
- **Langage**: TypeScript
- **Styling**: TailwindCSS + ShadcN UI
- **Base de données**: Supabase (PostgreSQL)
- **Authentification**: Supabase Auth
- **Intégrations**: WhatsApp Business API

## 📦 Installation

1. Cloner le repository
2. Installer les dépendances:
```bash
npm install
```

3. Configurer les variables d'environnement:
```bash
cp .env.local.example .env.local
```

4. Remplir les variables Supabase dans `.env.local`:
- `NEXT_PUBLIC_SUPABASE_URL`: URL de votre projet Supabase
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Clé anonyme Supabase
- `SUPABASE_SERVICE_ROLE_KEY`: Clé service role (pour opérations admin)

## 🚀 Développement

Lancer le serveur de développement:
```bash
npm run dev
```

Ouvrir [http://localhost:3000](http://localhost:3000) dans votre navigateur.

## 📁 Structure du Projet

```
ecole-management/
├── src/
│   ├── app/                 # Pages Next.js (App Router)
│   ├── components/          # Composants React réutilisables
│   │   └── ui/             # Composants UI (ShadcN)
│   ├── lib/                # Utilitaires et helpers
│   │   └── supabase/       # Configuration Supabase
│   └── types/              # Types TypeScript
├── public/                 # Fichiers statiques
└── ...config files
```

## 🔒 Sécurité

- Authentification sécurisée via Supabase Auth
- Row Level Security (RLS) sur toutes les tables
- Protection des routes via middleware
- Validation des données côté serveur et client
- Variables d'environnement pour les secrets

## 📝 Scripts Disponibles

- `npm run dev` - Démarre le serveur de développement
- `npm run build` - Compile l'application pour production
- `npm start` - Démarre le serveur de production
- `npm run lint` - Vérifie le code avec ESLint

## 🎨 Customisation

Le projet utilise TailwindCSS avec des variables CSS personnalisables dans `src/app/globals.css`.

## 📞 Support

Pour toute question ou problème, consultez la documentation du projet dans `/docs/brainstorming-session-results.md`.

---

Développé avec ❤️ pour la gestion moderne des établissements d'enseignement coranique
