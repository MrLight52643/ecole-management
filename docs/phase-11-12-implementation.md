# Phase 11-12 : CRUD Professeurs + Suivi Heures

**Date d'implémentation :** 30 novembre 2025
**Version :** 1.6.0
**Statut :** ✅ Terminé

---

## 📋 Vue d'ensemble

Cette phase combine deux fonctionnalités majeures :
1. **Phase 11** : Gestion complète des professeurs (CRUD)
2. **Phase 12** : Suivi automatique des heures d'arrivée/départ des professeurs

---

## 🎯 Phase 11 : CRUD Professeurs

### Objectif
Permettre à l'admin de gérer complètement les professeurs de l'école (création, modification, suppression, statistiques).

### Fonctionnalités implémentées

#### 1. Page de gestion `/admin/professeurs`

**Dashboard statistiques :**
- Carte "Total" : Nombre total de professeurs enregistrés
- Carte "Actifs" : Professeurs actuellement actifs
- Carte "Inactifs" : Professeurs désactivés
- Carte "Avec Classes" : Professeurs ayant des affectations actives

**Tableau professeurs :**
- Recherche par nom, prénom, email, téléphone
- Colonnes : Nom & Prénom, Email (cliquable), Téléphone, Statut
- Actions : Modifier, Supprimer

#### 2. Création de professeur

**Modal "Nouveau Professeur" :**
- Champs obligatoires : Prénom, Nom, Email
- Champ optionnel : Téléphone
- Validation :
  - Email au format valide
  - Email unique (vérifié en base)
  - Téléphone : 10 chiffres

#### 3. Modification de professeur

**Modal "Modifier Professeur" :**
- Formulaire pré-rempli avec données existantes
- Mêmes validations que la création
- Vérification email unique (hors professeur actuel)

#### 4. Suppression de professeur

**Dialogue de confirmation :**
- Désactivation logique (actif → false)
- Vérification : Refuse si affectations actives
- Message clair indiquant le nombre d'affectations à terminer

### Fichiers créés

```
src/lib/actions/professeurs-admin.ts
src/app/admin/professeurs/
├── page.tsx
├── professeurs-table.tsx
├── create-professeur-button.tsx
├── professeur-form.tsx
├── edit-professeur-button.tsx
└── delete-professeur-button.tsx
```

### Server Actions

```typescript
// src/lib/actions/professeurs-admin.ts
- getProfesseurs()              // Liste professeurs actifs
- getProfesseurById(id)         // Détail professeur
- createProfesseur(formData)    // Créer professeur
- updateProfesseur(id, data)    // Modifier professeur
- deleteProfesseur(id)          // Désactiver professeur (soft delete)
- getClassesProfesseur(id)      // Classes affectées
- getStatistiquesProfesseurs()  // Stats globales
```

---

## ⏱️ Phase 12 : Suivi Heures Professeurs

### Objectif
Automatiser le suivi des heures d'arrivée/départ des professeurs et générer des statistiques de ponctualité.

### Architecture base de données

#### Table `sessions_cours`

```sql
CREATE TABLE sessions_cours (
    id UUID PRIMARY KEY,
    professeur_id UUID REFERENCES professeurs(id),
    classe_id UUID REFERENCES classes(id),
    date DATE NOT NULL,

    -- Heures réelles
    heure_arrivee TIME NOT NULL,
    heure_depart TIME,

    -- Heures prévues (copiées depuis classes)
    heure_prevue_debut TIME NOT NULL,
    heure_prevue_fin TIME NOT NULL,

    -- Calculs automatiques (GENERATED COLUMNS)
    retard_minutes INTEGER GENERATED ALWAYS AS (...) STORED,
    depart_anticipe_minutes INTEGER GENERATED ALWAYS AS (...) STORED,
    duree_effective_minutes INTEGER GENERATED ALWAYS AS (...) STORED,
    duree_prevue_minutes INTEGER GENERATED ALWAYS AS (...) STORED,

    -- Métadonnées
    notes TEXT,
    statut VARCHAR(20) DEFAULT 'en_cours',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

**Colonnes calculées automatiquement :**
- `retard_minutes` : Minutes de retard si arrivée > heure prévue
- `depart_anticipe_minutes` : Minutes manquantes si départ < heure prévue
- `duree_effective_minutes` : Durée réelle du cours
- `duree_prevue_minutes` : Durée prévue du cours

**Index créés :**
- `idx_sessions_cours_professeur` sur `professeur_id`
- `idx_sessions_cours_classe` sur `classe_id`
- `idx_sessions_cours_date` sur `date`
- `idx_sessions_cours_prof_date` sur `(professeur_id, date)`
- Index unique : `(professeur_id, classe_id, date)` WHERE statut != 'annule'

#### Fonction PostgreSQL

```sql
CREATE FUNCTION get_stats_sessions_professeur(
    p_professeur_id UUID,
    p_date_debut DATE,
    p_date_fin DATE
) RETURNS TABLE(...);
```

**Statistiques retournées :**
- `total_sessions` : Nombre total de sessions
- `sessions_terminees` : Sessions avec heure de départ
- `moyenne_retard_minutes` : Retard moyen quand il y a retard
- `taux_ponctualite_arrivee` : % sessions à l'heure (arrivée)
- `taux_ponctualite_depart` : % sessions à l'heure (départ)
- `duree_moyenne_effective` : Durée moyenne des cours
- `taux_respect_duree` : % durée effective / durée prévue

### Interface Professeur

#### Composant `SessionTimer`

**Localisation :** Intégré dans `/prof/appel/[classeId]`

**Affichage permanent :**
- Heure actuelle (mise à jour chaque seconde)
- Horaires prévus du cours (ex: 14:00 - 17:00)

**État : Pas de session en cours**
```
┌─────────────────────────────────────┐
│ ⏰ Session de cours     14:35:42    │
│                    Prévu: 14:00-17:00│
│                                      │
│ ⚠️ Aucune session en cours          │
│ [▶ Démarrer la session]              │
└─────────────────────────────────────┘
```

**État : Session en cours**
```
┌─────────────────────────────────────┐
│ ⏰ Session de cours     15:23:18    │
│                    Prévu: 14:00-17:00│
│                                      │
│ ┌─────────┐  ┌──────────┐          │
│ │Arrivée  │  │Durée prévue│         │
│ │14:05    │  │3h           │         │
│ │+5min ❌ │  │14:00-17:00 │         │
│ └─────────┘  └──────────┘          │
│                                      │
│ [⏹ Terminer la session]              │
└─────────────────────────────────────┘
```

**État : Session terminée**
```
┌─────────────────────────────────────┐
│ ⏰ Session de cours     17:05:00    │
│                                      │
│ ┌──────┐ ┌──────┐ ┌──────────┐    │
│ │Arrivée│ │Départ│ │Durée      │    │
│ │14:05  │ │16:55 │ │2h50       │    │
│ │+5min❌│ │-5min❌│ │/ 3h       │    │
│ └──────┘ └──────┘ └──────────┘    │
└─────────────────────────────────────┘
```

**Badges affichés :**
- 🟢 "À l'heure" : Arrivée/départ pile à l'heure
- 🔵 "-Xmin d'avance" : Arrivée avant heure prévue
- 🟠 "+Xmin de retard" : Arrivée après heure prévue
- 🔴 "-Xmin" : Départ anticipé
- 🔵 "+Xmin" : Départ prolongé

### Interface Admin

#### Page `/admin/heures-professeurs`

**Dashboard global (30 derniers jours) :**

```
┌──────────────┬──────────────┬──────────────┬──────────────┐
│Total Sessions│ Ponctualité  │Sessions      │Retard Moyen  │
│     142      │    85%       │en Retard     │    7 min     │
│              │              │     21       │              │
└──────────────┴──────────────┴──────────────┴──────────────┘
```

**Statistiques par professeur :**

| Professeur | Sessions | Ponctualité Arrivée | Ponctualité Départ | Retard Moyen | Respect Durée |
|------------|----------|---------------------|-------------------|--------------|---------------|
| Ahmed B.   | 25       | 🟢 96%              | 🟢 92%            | 🟢 0 min     | 🟢 98%        |
| Fatima M.  | 18       | 🔵 88%              | 🟢 94%            | 🟠 5 min     | 🔵 95%        |
| Omar K.    | 22       | 🟠 68%              | 🔵 82%            | 🔴 12 min    | 🟠 87%        |

**Badges couleur :**
- 🟢 Vert (≥95%) : Excellent
- 🔵 Bleu (≥80%) : Bon
- 🟠 Orange (≥60%) : Moyen
- 🔴 Rouge (<60%) : À améliorer

**Tableau historique complet :**

| Date | Professeur | Classe | Horaire Prévu | Arrivée | Départ | Durée | Statut |
|------|------------|--------|---------------|---------|--------|-------|--------|
| 29 nov | Ahmed B. | CP-A | 14:00-17:00 | 14:05 🔴+5min | 16:55 🔴-5min | 2h50 / 3h | 🟢 Terminé |
| 29 nov | Fatima M. | CE1 | 09:00-12:00 | 09:00 🟢 | - | - / 3h | 🔵 En cours |

**Filtres disponibles :**
- Recherche par professeur ou classe
- Période (affichage 30 derniers jours par défaut)

### Fichiers créés

```
supabase/migrations/20251130_create_sessions_cours.sql

src/lib/actions/sessions-cours.ts
src/app/prof/appel/[classeId]/session-timer.tsx

src/app/admin/heures-professeurs/
├── page.tsx
├── sessions-table.tsx
└── stats-professeurs.tsx
```

### Server Actions

```typescript
// src/lib/actions/sessions-cours.ts
- demarrerSession(classeId, heureArrivee)
- terminerSession(sessionId, heureDepart)
- getSessionEnCours(classeId)
- getSessionsProfesseur(profId, dateDebut, dateFin)
- getToutesSessions(dateDebut, dateFin)
- getStatsProfesseur(profId, dateDebut, dateFin)
- modifierSession(sessionId, data)
```

---

## 🎨 Améliorations UX

### Modal de suppression groupe amélioré

**Avant :**
```
Êtes-vous sûr de vouloir supprimer le groupe "CP-A" ?
[Annuler] [Supprimer]
```

**Après :**
```
┌────────────────────────────────────────────┐
│ 🗑️ Supprimer le groupe                     │
│                                             │
│ Vous êtes sur le point de supprimer :      │
│ ┌─────────┐                                │
│ │  CP-A   │                                │
│ └─────────┘                                │
│                                             │
│ ⚠️ Attention : 25 élèves concernés         │
│ Les 25 élèves de ce groupe seront          │
│ automatiquement désaffectés.                │
│                                             │
│ ℹ️ Ce qui va se passer :                   │
│ • Le groupe sera désactivé                  │
│ • Les 25 élèves seront désaffectés         │
│ • Les données historiques conservées        │
│ • Action réversible depuis BDD              │
│                                             │
│         [Annuler] [🗑️ Confirmer]            │
└────────────────────────────────────────────┘
```

**Améliorations :**
- Nom du groupe mis en évidence
- Avertissement visuel avec nombre d'élèves
- Section "Ce qui va se passer" explicative
- Badge adaptatif (orange si élèves, vert si vide)
- Boutons avec icônes claires

---

## 📊 Cas d'usage concrets

### Scénario 1 : Professeur en retard

**Horaire prévu :** 14:00 - 17:00 (3h)

1. **14:05** - Prof arrive avec 5 minutes de retard
   - Clic "Démarrer la session"
   - Badge affiché : "🔴 +5min de retard"

2. **14:05 - 16:55** - Cours en session
   - Heure actuelle s'affiche en temps réel
   - Durée prévue visible : 3h

3. **16:55** - Prof part 5 minutes en avance
   - Clic "Terminer la session"
   - Badges affichés :
     - Arrivée : "🔴 +5min"
     - Départ : "🔴 -5min"
     - Durée : "2h50 / 3h"

4. **Admin consulte** `/admin/heures-professeurs`
   - Voit dans l'historique : retard 5min, départ anticipé 5min
   - Stats prof mises à jour automatiquement
   - Taux ponctualité recalculé

### Scénario 2 : Professeur ponctuel

**Horaire prévu :** 09:00 - 12:00 (3h)

1. **09:00** - Prof arrive pile à l'heure
   - Badge : "🟢 À l'heure"

2. **12:05** - Prof part 5 minutes après (cours prolongé)
   - Badge départ : "🔵 +5min"
   - Durée : "3h05 / 3h"

3. **Admin voit** :
   - Taux ponctualité arrivée : 100% ✅
   - Taux ponctualité départ : 0% (parti après)
   - Durée effective > prévue : Engagement du prof 👍

---

## 🔧 Configuration technique

### RLS (Row Level Security)

**Lecture sessions :**
- Admin : Voit toutes les sessions
- Professeur : Voit uniquement ses sessions

**Création sessions :**
- Professeur : Peut créer ses sessions uniquement

**Modification sessions :**
- Professeur : Peut modifier ses sessions du jour uniquement
- Admin : Peut modifier toutes les sessions

**Suppression sessions :**
- Admin uniquement

### Performance

**Index optimisés :**
- Recherche par professeur : `idx_sessions_cours_professeur`
- Recherche par date : `idx_sessions_cours_date`
- Recherche combinée : `idx_sessions_cours_prof_date`

**Colonnes GENERATED :**
- Calculs automatiques côté PostgreSQL
- Pas de calcul en JavaScript
- Performance maximale

---

## 📈 Métriques de succès

### Phase 11 - CRUD Professeurs
- ✅ Gestion complète des professeurs
- ✅ Validation email unique
- ✅ Protection : impossible de supprimer si affectations actives
- ✅ Interface intuitive avec recherche

### Phase 12 - Suivi Heures
- ✅ Enregistrement automatique heures arrivée/départ
- ✅ Calcul automatique retards/avances
- ✅ Statistiques en temps réel
- ✅ Horloge temps réel dans l'interface
- ✅ 2 clics seulement (démarrer/terminer)
- ✅ Aucune saisie manuelle de durée

---

## 🚀 Prochaines étapes

### Améliorations possibles

1. **Notifications automatiques**
   - Email hebdomadaire aux profs : récap ponctualité
   - Alerte admin si retard > 15min

2. **Export Excel heures professeurs**
   - Rapport mensuel par professeur
   - Feuille de paie (heures effectuées)

3. **Graphiques évolution**
   - Courbe ponctualité sur 30 jours
   - Comparaison entre professeurs

4. **Gestion des absences prof**
   - Déclarer absence à l'avance
   - Trouver remplaçant

---

**Dernière mise à jour :** 30 novembre 2025
**Version :** 1.6.0
**Auteur :** James (Dev Agent)
