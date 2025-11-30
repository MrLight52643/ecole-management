# Phase 12 - Améliorations : Session Automatisée Professeurs

**Date d'implémentation :** 30 novembre 2025
**Version :** 1.7.0
**Statut :** ✅ Terminé

---

## 📋 Vue d'ensemble

Refonte complète du système de suivi des heures professeurs pour une expérience **100% automatisée et fluide**.

### Changement majeur

**Avant (Phase 12 initiale) :**
- Bouton "Démarrer session" dans la page d'appel
- Mélangé avec l'appel des élèves
- 2 clics minimum (navigation + démarrer)

**Après (Phase 12 améliorée) :**
- **Widget permanent** sur le dashboard professeur
- **Pop-up automatique** 15min avant le cours
- **Activation automatique** si connexion ≤5min avant
- **Fermeture automatique** à l'heure de fin prévue
- **Séparation claire** : Session ≠ Appel

---

## 🎯 Fonctionnalités Implémentées

### 1. Widget "Mes cours aujourd'hui"

**Localisation :** Dashboard professeur (`/prof/dashboard`)
**Composant :** `cours-widget.tsx`

**Affichage permanent en haut du dashboard :**

```
┌────────────────────────────────────────────────┐
│ 📚 Mes cours aujourd'hui - Samedi 30 nov       │
├────────────────────────────────────────────────┤
│                                                 │
│ ┌─────────────────────────────────────────┐   │
│ │ 🕐 CP-A                     14:00-17:00  │   │
│ │                                           │   │
│ │ ⏱️ Démarre dans 25 minutes               │   │
│ │                                           │   │
│ │        [🚪 Entrer en cours]               │   │
│ └─────────────────────────────────────────┘   │
└────────────────────────────────────────────────┘
```

**Caractéristiques :**
- ✅ Visible **UNIQUEMENT** si cours aujourd'hui
- ✅ Si aucun cours : widget absent (dashboard normal)
- ✅ Horloge temps réel (mise à jour chaque seconde)
- ✅ État dynamique (à venir / en cours / terminé)

---

### 2. Pop-up Automatique

**Déclenchement :** 15 minutes avant l'heure de début du cours
**Composant :** `session-popup.tsx`

```
┌─────────────────────────────────────────────┐
│                                              │
│           🕐 Cours à venir                   │
│                                              │
│     Votre cours de CP-A commence            │
│           dans 15 minutes                    │
│                                              │
│         Horaire : 14:00 - 17:00              │
│                                              │
│                                              │
│   [🚪 Entrer en cours maintenant]           │
│                                              │
│           [Fermer]                           │
│                                              │
└─────────────────────────────────────────────┘
```

**Règles de fonctionnement :**
- ✅ **Apparaît automatiquement** 15min avant le cours
- ✅ **Reste affichée** tant que le prof ne clique pas
- ✅ **Disparaît automatiquement** 15min après le début du cours
- ✅ **Overlay semi-transparent** avec animation
- ✅ **2 actions possibles** :
  - "Entrer en cours" → Démarre la session
  - "Fermer" → Ferme la pop-up (peut revenir plus tard)

---

### 3. Activation Automatique

**Règle :** Si le prof se connecte **≤5min avant** le cours → Session démarre AUTO

**Scénario :**
1. Cours prévu : 14:00 - 17:00
2. Prof se connecte à : 13:58 (2min avant)
3. ✅ **Session démarre automatiquement**
4. Heure d'arrivée enregistrée : 13:58
5. Badge affiché : 🔵 "-2min d'avance"

**Avantage :**
- Aucune action manuelle requise
- Ponctualité encouragée
- Gain de temps pour le prof

---

### 4. Fermeture Automatique

**Règle :** Si le prof oublie de cliquer "Quitter le cours" → Session se ferme **pile à l'heure de fin prévue**

**Scénario :**
1. Session démarrée à 14:05
2. Heure de fin prévue : 17:00
3. Prof oublie de cliquer "Quitter"
4. ✅ **17:00 : Session fermée automatiquement**
5. Heure de départ enregistrée : 17:00 (heure prévue)
6. Note ajoutée : "⚠️ Session fermée automatiquement à l'heure de fin prévue."

**Avantage :**
- Pas de sessions infinies oubliées
- Stats toujours cohérentes
- Protection contre les erreurs

---

### 5. États du Widget

#### État : **Cours à venir** (pas encore démarré)

```
┌────────────────────────────────────────────┐
│ 🕐 CP-A                     14:00-17:00    │
│                                             │
│ ⏱️ Démarre dans 25 minutes                 │
│                                             │
│        [🚪 Entrer en cours]                 │
└────────────────────────────────────────────┘
```

Si cours déjà commencé (retard) :
```
┌────────────────────────────────────────────┐
│ 🕐 CP-A                     14:00-17:00    │
│                                             │
│ ⚠️ Cours commencé il y a 10 minutes        │
│                                             │
│        [🚪 Entrer en cours]                 │
└────────────────────────────────────────────┘
```

#### État : **Session en cours**

```
┌────────────────────────────────────────────┐
│ 🟢 SESSION EN COURS           15:23:18     │
├────────────────────────────────────────────┤
│ 📚 CP-A • 14:00-17:00                      │
│                                             │
│ ┌──────────┬──────────────┬──────────────┐│
│ │ Arrivée  │ Temps écoulé │  Fin prévue  ││
│ │  14:05   │   1h 18min   │    17:00     ││
│ │ 🟠 +5min │              │              ││
│ └──────────┴──────────────┴──────────────┘│
│                                             │
│          [🚪 Quitter le cours]              │
└────────────────────────────────────────────┘
```

**Données affichées :**
- Heure actuelle (mise à jour chaque seconde)
- Heure d'arrivée réelle
- Badge retard/avance/à l'heure
- Temps écoulé depuis l'arrivée
- Heure de fin prévue

#### État : **Session terminée**

```
┌────────────────────────────────────────────┐
│ 🕐 CP-A                     14:00-17:00    │
│                                             │
│ ✅ Session terminée à 17:02                │
│ 🟢 À l'heure • 3h02 de cours               │
└────────────────────────────────────────────┘
```

**Résumé affiché :**
- Heure de départ
- Badge ponctualité (arrivée/départ)
- Durée totale du cours

---

## 🔄 Flux Utilisateur

### Scénario 1 : Arrivée à l'heure

**Timeline :**

| Heure  | Événement                                        | Action                           |
|--------|--------------------------------------------------|----------------------------------|
| 13:45  | 🔔 Pop-up apparaît (15min avant)                 | "Cours dans 15 minutes"          |
| 13:58  | Prof clique "Entrer en cours"                    | ✅ Session démarre (13:58)       |
|        | Badge : 🔵 "-2min d'avance"                      | Widget passe en "EN COURS"       |
| 17:02  | Prof clique "Quitter le cours"                   | ✅ Session termine (17:02)       |
|        | Badge : 🔵 "+2min" (prolongé)                    | Widget affiche résumé            |

**Résultat :**
- Arrivée : 13:58 (-2min d'avance) ✅
- Départ : 17:02 (+2min prolongé) ✅
- Durée : 3h04 / 3h prévues
- Ponctualité : Excellent

---

### Scénario 2 : Connexion tardive (5min avant)

**Timeline :**

| Heure  | Événement                                        | Action                           |
|--------|--------------------------------------------------|----------------------------------|
| 13:55  | Prof se connecte (5min avant cours)              | **✅ Activation AUTO**           |
|        | Session démarre instantanément                   | Badge : 🔵 "-5min d'avance"      |
|        | Aucun clic requis                                | Widget "EN COURS" immédiat       |
| 17:00  | Prof clique "Quitter le cours"                   | ✅ Session termine (17:00)       |

**Résultat :**
- **Aucune action manuelle** pour démarrer
- Arrivée enregistrée : 13:55
- Gain de temps : 2 clics économisés

---

### Scénario 3 : Professeur en retard

**Timeline :**

| Heure  | Événement                                        | Action                           |
|--------|--------------------------------------------------|----------------------------------|
| 13:45  | 🔔 Pop-up apparaît (15min avant)                 | Prof n'est pas connecté          |
| 14:00  | Cours commence (prof absent)                     | Pop-up toujours active           |
| 14:10  | Prof se connecte (10min de retard)               | Pop-up affichée                  |
|        | Message : "Commencé il y a 10min"                | Bouton "Entrer en cours"         |
| 14:10  | Prof clique "Entrer en cours"                    | ✅ Session démarre (14:10)       |
|        | Badge : 🔴 "+10min de retard"                    | Widget "EN COURS"                |
| 16:55  | Prof part 5min en avance                         | Clic "Quitter"                   |
|        | Badge départ : 🔴 "-5min"                        | Session termine (16:55)          |

**Résultat :**
- Arrivée : 14:10 (+10min retard) ⚠️
- Départ : 16:55 (-5min anticipé) ⚠️
- Durée : 2h45 / 3h prévues
- Ponctualité : À améliorer

---

### Scénario 4 : Oubli de cliquer "Quitter"

**Timeline :**

| Heure  | Événement                                        | Action                           |
|--------|--------------------------------------------------|----------------------------------|
| 14:00  | Session démarre                                  | Badge : 🟢 À l'heure             |
| 17:00  | Heure de fin prévue atteinte                     | **✅ Fermeture AUTO**            |
|        | Prof n'a pas cliqué "Quitter"                    | Heure départ = 17:00             |
|        | Note ajoutée automatiquement                     | Widget affiche résumé            |

**Résultat :**
- Heure de départ : 17:00 (auto)
- Note : "⚠️ Session fermée automatiquement..."
- Stats cohérentes garanties

---

## 📊 Cas d'Usage Avancés

### Plusieurs cours le même jour

**Exemple : Prof a 2 cours aujourd'hui**

Widget affiche :
```
┌────────────────────────────────────────────┐
│ 📚 Mes cours aujourd'hui                   │
├────────────────────────────────────────────┤
│ ┌─────────────────────────────────────┐   │
│ │ 🕐 CP-A          09:00-12:00 │   │
│ │ ✅ Terminée • 3h de cours            │   │
│ └─────────────────────────────────────┘   │
│                                             │
│ ┌─────────────────────────────────────┐   │
│ │ 🕐 CE1-B         14:00-17:00         │   │
│ │ ⏱️ Démarre dans 1h30                │   │
│ │ [🚪 Entrer en cours]                 │   │
│ └─────────────────────────────────────┘   │
└────────────────────────────────────────────┘
```

**Comportement pop-up :**
- 13:45 : Pop-up pour CE1-B uniquement
- Pas de pop-up pour cours déjà terminés

---

### Jours sans cours

**Comportement :**
- ✅ Widget complètement absent
- Dashboard affiche seulement :
  - En-tête accueil
  - Statistiques (4 cartes)
  - Mes classes (liste complète)
  - Historique récent

**Avantage :**
- Interface épurée
- Pas de confusion
- Focus sur les données pertinentes

---

## 🛠️ Architecture Technique

### Fichiers Créés

```
src/app/prof/dashboard/
├── cours-widget.tsx              ✨ NOUVEAU - Widget principal
├── session-popup.tsx             ✨ NOUVEAU - Pop-up automatique
└── page.tsx                      ✏️ MODIFIÉ - Intégration widget

src/lib/actions/
└── sessions-cours.ts             ✏️ MODIFIÉ - 2 nouvelles fonctions

src/app/api/sessions/
├── demarrer/route.ts             ✨ NOUVEAU - API démarrer session
└── terminer/route.ts             ✨ NOUVEAU - API terminer session
```

### Nouvelles Server Actions

```typescript
// src/lib/actions/sessions-cours.ts

/**
 * Fermer automatiquement les sessions qui ont dépassé l'heure de fin prévue
 * Appelée au chargement du dashboard
 */
export async function fermerSessionsAutomatiquement()

/**
 * Récupérer les cours du jour pour le professeur avec leurs sessions
 * Retourne : classe + sessionEnCours + sessionTerminee
 */
export async function getCoursAujourdhui()
```

### Routes API

```typescript
// POST /api/sessions/demarrer
Body: { classeId: string, heureArrivee: string }
Response: { success: boolean, data: SessionCours }

// POST /api/sessions/terminer
Body: { sessionId: string, heureDepart: string }
Response: { success: boolean, data: SessionCours }
```

---

## ⚙️ Logique de Détection

### Pop-up automatique

**Code dans `cours-widget.tsx` :**

```typescript
useEffect(() => {
  const now = new Date();
  const minutesAvantDebut = calculateMinutesBeforeStart(cours);

  // RÈGLE 1: Afficher 15min avant
  if (minutesAvantDebut <= 15 && minutesAvantDebut > 0) {
    setShowPopup(true);
  }

  // RÈGLE 2: Disparaître 15min après début
  if (minutesAvantDebut < -15) {
    setShowPopup(false);
  }
}, [currentTime]);
```

### Activation automatique

```typescript
useEffect(() => {
  const minutesAvantDebut = calculateMinutesBeforeStart(cours);

  // RÈGLE 3: Auto-start si ≤5min avant
  if (minutesAvantDebut <= 5 && minutesAvantDebut > 0 && !hasAutoStarted) {
    handleDemarrerSession(cours.classe.id);
    setHasAutoStarted(true);
  }
}, [currentTime]);
```

### Fermeture automatique

```typescript
// Appelée au chargement du dashboard
export async function fermerSessionsAutomatiquement() {
  const sessionsEnCours = await getSessionsEnCours();

  for (const session of sessionsEnCours) {
    const heureFin = session.heure_prevue_fin;
    const currentTime = getCurrentTime();

    // Si heure actuelle >= heure fin prévue
    if (currentTime >= heureFin) {
      // Fermer la session avec heure_depart = heure_prevue_fin
      await terminerSession(session.id, heureFin);
    }
  }
}
```

---

## 🎨 Améliorations UX

### Badges Automatiques

**Badge retard/avance (arrivée) :**
- 🟢 "À l'heure" : retard = 0
- 🔵 "-Xmin d'avance" : retard < 0
- 🟠 "+Xmin" : 0 < retard ≤ 10
- 🔴 "+Xmin de retard" : retard > 10

**Badge départ :**
- 🟢 "À l'heure" : départ = heure prévue
- 🔵 "+Xmin" : départ prolongé
- 🔴 "-Xmin" : départ anticipé

### Horloge temps réel

```typescript
const [currentTime, setCurrentTime] = useState(new Date());

useEffect(() => {
  const timer = setInterval(() => {
    setCurrentTime(new Date());
  }, 1000);

  return () => clearInterval(timer);
}, []);

// Affichage : 15:23:18 (mise à jour chaque seconde)
```

### Animation pop-up

```css
/* Tailwind classes */
className="animate-in fade-in zoom-in duration-300"
```

---

## 📈 Métriques de Succès

### Gain de temps

**Avant (Phase 12 initiale) :**
- Navigation : `/prof/dashboard` → `/prof/appel/[id]` (2 clics)
- Démarrer session : 1 clic
- **Total : 3 clics + 1 navigation**

**Après (Phase 12 améliorée) :**
- Pop-up automatique : 0 navigation
- Activation auto (≤5min) : **0 clic**
- Ou clic "Entrer en cours" : **1 clic**
- **Total : 0-1 clic, 0 navigation**

**⏱️ Gain : ~15 secondes par session**

---

### Amélioration ponctualité

**Hypothèse :**
- Pop-up 15min avant → Prof rappelé à temps
- Activation auto (≤5min) → Encourage arrivée anticipée
- Fermeture auto → Stats toujours cohérentes

**Impact attendu :**
- Taux ponctualité arrivée : +10-15%
- Réduction retards moyens : -3 minutes
- Zéro sessions oubliées ouvertes

---

## 🚀 Évolutions Futures

### Notifications Push (Phase 13)

```
📱 Notification (13:45)
"Votre cours de CP-A commence dans 15 minutes"
[Voir] [Ignorer]
```

### Historique sessions professeur

```
Page : /prof/mes-sessions

┌────────────────────────────────────────────┐
│ 📊 Mes statistiques (30 derniers jours)    │
├────────────────────────────────────────────┤
│ Ponctualité arrivée : 92% 🟢               │
│ Ponctualité départ : 88% 🟢                │
│ Retard moyen : 3min                        │
│ Sessions : 24                              │
└────────────────────────────────────────────┘
```

### Intégration calendrier

```
Import automatique dans Google Calendar / Outlook
Rappels natifs smartphone
```

---

## 🔧 Configuration

### Variables environnement

Aucune nouvelle variable requise. Utilise les mêmes que Phase 11-12 :

```env
NEXT_PUBLIC_SUPABASE_URL=https://...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

### Base de données

Aucune migration nécessaire. Utilise la table `sessions_cours` existante (Phase 12).

---

## ✅ Checklist Validation

- [x] Widget affiché UNIQUEMENT si cours aujourd'hui
- [x] Pop-up apparaît 15min avant cours
- [x] Pop-up disparaît 15min après début cours
- [x] Activation auto si connexion ≤5min avant
- [x] Fermeture auto à heure fin prévue
- [x] Horloge temps réel (1 sec)
- [x] Badges retard/avance automatiques
- [x] 3 états widget (à venir / en cours / terminé)
- [x] API routes `/api/sessions/demarrer` + `terminer`
- [x] Server actions `getCoursAujourdhui()` + `fermerSessionsAutomatiquement()`
- [x] Gestion plusieurs cours même jour
- [x] Intégration dashboard professeur

---

**Dernière mise à jour :** 30 novembre 2025
**Version :** 1.7.0
**Auteur :** James (Dev Agent)
