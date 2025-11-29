# 📚 Feature - Gestion des Groupes (Classes)

**Date:** 29 novembre 2025
**Version:** 1.4.0
**Statut:** ✅ TERMINÉE

---

## 🎯 Objectif

Ajouter une page admin permettant de visualiser tous les groupes (classes) avec :
- Vue d'ensemble des groupes avec statistiques globales
- Grille d'affichage des groupes avec informations clés
- Page détail pour chaque groupe avec liste complète des élèves

---

## 🏗️ Architecture

### Tables utilisées

La fonctionnalité utilise les tables existantes **sans migration** :

#### 1. **classes** (groupes)
```sql
id              UUID PRIMARY KEY
nom             VARCHAR(100)
niveau          VARCHAR(50)
description     TEXT
capacite_max    INTEGER
horaire_debut   TIME
horaire_fin     TIME
jours_semaine   TEXT[]
actif           BOOLEAN DEFAULT true
created_at      TIMESTAMPTZ
```

#### 2. **eleves**
```sql
id                      UUID PRIMARY KEY
classe_id               UUID → classes(id)
nom, prenom             VARCHAR(100)
date_naissance          DATE
sexe                    VARCHAR(10)
formule_inscription     VARCHAR(50)
actif                   BOOLEAN
```

#### 3. **affectations_profs_classes**
```sql
id              UUID PRIMARY KEY
professeur_id   UUID → professeurs(id)
classe_id       UUID → classes(id)
actif           BOOLEAN DEFAULT true
date_debut      DATE
date_fin        DATE
```

#### 4. **professeurs**
```sql
id              UUID PRIMARY KEY
nom             VARCHAR(100)
prenom          VARCHAR(100)
```

---

## 📁 Fichiers créés

### 1. Server Actions (`/src/lib/actions/groupes.ts`)

**Fonctions exportées :**

#### `getTousLesGroupes(filters?)`
Récupère tous les groupes avec leurs statistiques.

**Paramètres :**
```typescript
filters?: {
  actif?: boolean;      // Filtrer par statut actif/inactif
  niveau?: string;      // Filtrer par niveau
}
```

**Retour :**
```typescript
ActionResult<GroupeAvecDetails[]>

type GroupeAvecDetails = {
  id: string;
  nom: string;
  niveau: string | null;
  description: string | null;
  capacite_max: number | null;
  horaire_debut: string | null;
  horaire_fin: string | null;
  jours_semaine: string[] | null;
  actif: boolean | null;
  created_at: string | null;
  // Statistiques calculées
  total_eleves: number;
  eleves_actifs: number;
  // Professeur affecté
  professeur: {
    id: string;
    nom: string;
    prenom: string;
  } | null;
};
```

**Logique :**
1. Récupère toutes les classes avec filtres
2. Pour chaque classe :
   - Compte le nombre total d'élèves
   - Compte le nombre d'élèves actifs
   - Récupère le professeur affecté actif (via affectations_profs_classes)
3. Retourne le tableau enrichi

---

#### `getGroupeAvecEleves(groupeId)`
Récupère un groupe avec la liste complète de ses élèves.

**Paramètres :**
```typescript
groupeId: string  // UUID du groupe
```

**Retour :**
```typescript
ActionResult<GroupeDetailAvecEleves>

type GroupeDetailAvecEleves = GroupeAvecDetails & {
  eleves: {
    id: string;
    nom: string;
    prenom: string;
    date_naissance: string | null;
    sexe: string | null;
    formule_inscription: string | null;
    actif: boolean | null;
  }[];
};
```

**Logique :**
1. Récupère la classe par ID
2. Récupère le professeur affecté
3. Récupère tous les élèves de la classe triés par nom
4. Compte les élèves actifs
5. Retourne le groupe avec la liste complète des élèves

---

#### `getStatsGroupes()`
Récupère les statistiques globales de tous les groupes.

**Retour :**
```typescript
ActionResult<{
  total_groupes: number;       // Nombre total de groupes
  groupes_actifs: number;      // Nombre de groupes actifs
  total_eleves: number;        // Nombre total d'élèves actifs
  capacite_totale: number;     // Somme des capacités max
  taux_remplissage: number;    // % = total_eleves / capacite_totale
}>
```

**Logique :**
1. Compte tous les groupes
2. Compte les groupes actifs
3. Compte tous les élèves actifs
4. Calcule la capacité totale (somme capacite_max des groupes actifs)
5. Calcule le taux de remplissage en %

---

### 2. Page principale (`/src/app/admin/groupes/page.tsx`)

**Route :** `/admin/groupes`

**Composants :**

#### `StatsGroupes` (Server Component)
Affiche 4 cartes de statistiques :
- **Total Groupes** : total_groupes (groupes_actifs actifs)
- **Total Élèves** : total_eleves (répartis dans les groupes)
- **Capacité Totale** : capacite_totale (places disponibles)
- **Taux Remplissage** : taux_remplissage% (total_eleves / capacite_totale)

#### `ListeGroupes` (Server Component)
Affiche la liste des groupes actifs via `GroupesGrid`.

**Hiérarchie :**
```
GroupesPage
├── Suspense (fallback: skeleton 4 cards)
│   └── StatsGroupes
└── Suspense (fallback: skeleton list)
    └── ListeGroupes
        └── GroupesGrid
```

---

### 3. Grille des groupes (`/src/app/admin/groupes/groupes-grid.tsx`)

**Type :** Client Component (`'use client'`)

**Props :**
```typescript
interface GroupesGridProps {
  groupes: GroupeAvecDetails[];
}
```

**Affichage :**
Grille responsive (md:grid-cols-2 lg:grid-cols-3) de cartes.

**Chaque carte affiche :**
- **Header :**
  - Nom du groupe (titre)
  - Niveau (badge secondary)
  - Statut actif/inactif (badge default/destructive)
  - Description (line-clamp-2)

- **Body :**
  - 👨‍🏫 **Professeur** : Prénom Nom ou "Aucun professeur affecté"
  - 👥 **Élèves** : X actifs / Y total (+ badge "Max: Z" si capacite_max)
  - 🕐 **Horaires** : HH:MM - HH:MM (si définis)
  - 📅 **Jours** : Badges pour chaque jour de cours

- **Footer :**
  - Bouton "Voir détails" → lien vers `/admin/groupes/{id}`

---

### 4. Page détail groupe (`/src/app/admin/groupes/[id]/page.tsx`)

**Route :** `/admin/groupes/[id]`

**Pattern Next.js 15+ :**
```typescript
interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function GroupeDetailPage({ params }: PageProps) {
  const { id } = await params;  // ⚠️ IMPORTANT: await params
  // ...
}
```

**Sections :**

#### 1. En-tête
- Titre : Nom du groupe
- Badges : Actif/Inactif + Niveau
- Description (si présente)
- Bouton "Retour" → `/admin/groupes`

#### 2. Cartes d'information (4 cards)
- **Total Élèves** : total_eleves (eleves_actifs actifs)
- **Capacité Max** : capacite_max (X% rempli)
- **Horaires** : horaire_debut - horaire_fin
- **Professeur** : Prénom Nom ou "Non affecté"

#### 3. Jours de cours (Card)
- Affiche les jours de la semaine sous forme de badges
- Uniquement si jours_semaine non vide

#### 4. Liste des élèves (Card + Table)
- Titre : "Liste des élèves (X)"
- Description : "Tous les élèves inscrits dans ce groupe"

**Colonnes du tableau :**
| Nom | Prénom | Âge | Sexe | Formule | Statut |
|-----|--------|-----|------|---------|--------|
| String | String | X ans | Badge | Badge | Badge actif/inactif |

**Fonction utilitaire :**
```typescript
const calculateAge = (dateNaissance: string | null) => {
  if (!dateNaissance) return null;
  const today = new Date();
  const birthDate = new Date(dateNaissance);
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
};
```

---

### 5. Navigation (`/src/app/admin/admin-header.tsx`)

**Ajout du lien "Groupes" :**
```typescript
const navItems = [
  { href: '/admin/dashboard', label: 'Dashboard' },
  { href: '/admin/eleves', label: 'Élèves' },
  { href: '/admin/groupes', label: 'Groupes' },  // ✨ NOUVEAU
  { href: '/admin/presences', label: 'Présences' },
  { href: '/admin/inscriptions', label: 'Inscriptions' },
  { href: '/admin/justifications', label: 'Justifications' },
];
```

---

## 🔐 Permissions

**Toutes les routes sont protégées Admin uniquement :**
```typescript
// Dans chaque Server Action
const role = await getCurrentUserRole();
if (role !== 'admin') {
  return { success: false, error: 'Accès réservé aux administrateurs' };
}
```

**Routes :**
- `/admin/groupes` → Admin uniquement
- `/admin/groupes/[id]` → Admin uniquement

---

## 🎨 UI/UX

### Composants ShadCN utilisés
- `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`
- `Badge` (variants: default, secondary, outline, destructive)
- `Button` (variants: default, outline)
- `Table`, `TableHeader`, `TableHead`, `TableBody`, `TableRow`, `TableCell`

### Icônes Lucide
- `Users` - Élèves
- `UserCheck` - Professeur
- `Calendar` - Jours de cours
- `Clock` - Horaires
- `ArrowLeft` - Retour
- `User` - Liste élèves
- `Eye` - Voir détails
- `BookOpen` - Total groupes
- `Target` - Capacité
- `TrendingUp` - Taux remplissage

### Design Patterns
- **Responsive :** Grille md:2cols, lg:3cols
- **Loading states :** Suspense avec skeletons
- **Empty states :** Messages centrés si pas de données
- **Hover effects :** hover:shadow-lg sur cartes
- **Color coding :**
  - Vert (default) = Actif
  - Rouge (destructive) = Inactif
  - Gris (secondary) = Niveau/Formule
  - Outline = Jours/Capacité

---

## 🐛 Erreurs corrigées

### 1. TypeScript Error - professeurs.specialite
**Erreur initiale :**
```
column 'specialite' does not exist on 'professeurs'
```

**Cause :**
Le code initial essayait de récupérer `specialite` qui n'existe pas dans la table `professeurs`.

**Solution :**
- Supprimé toutes les références à `specialite` dans les queries
- Mis à jour les types TypeScript

**Fichiers modifiés :**
- `/src/lib/actions/groupes.ts` (lignes 112-117, 190-195)
- `/src/app/admin/groupes/groupes-grid.tsx` (suppression affichage)
- `/src/app/admin/groupes/[id]/page.tsx` (suppression affichage)

---

## ✅ Tests & Validation

### Build TypeScript
```bash
npm run build
```
**Résultat :** ✅ Pas d'erreurs

**Routes générées :**
```
Route (app)                              Size     First Load JS
...
├ ƒ /admin/groupes                      2.54 kB    193 kB
├ ƒ /admin/groupes/[id]                 2.31 kB    192 kB
...
```

### Tests fonctionnels manuels
- ✅ Affichage liste groupes avec stats
- ✅ Filtrage groupes actifs
- ✅ Affichage détail groupe
- ✅ Liste élèves dans groupe
- ✅ Calcul âge élèves
- ✅ Navigation retour
- ✅ Responsive design (mobile/tablet/desktop)
- ✅ Loading states (Suspense)
- ✅ Empty states

---

## 📊 Impact Projet

### Statistiques ajoutées
- **+3 fichiers TypeScript** : groupes.ts, page.tsx, groupes-grid.tsx, [id]/page.tsx
- **+2 routes** : /admin/groupes, /admin/groupes/[id]
- **+1 Server Actions file** : groupes.ts (308 lignes)
- **+1 navigation link** : Header admin

### Lignes de code
- **groupes.ts** : 308 lignes
- **page.tsx** : 151 lignes
- **groupes-grid.tsx** : 109 lignes
- **[id]/page.tsx** : 245 lignes
- **Total** : ~813 lignes

---

## 🎯 Améliorations futures possibles

### Phase 10+
1. **Édition groupes** :
   - Ajouter/modifier/supprimer groupes
   - Affecter/désaffecter professeur
   - Modifier capacité/horaires

2. **Gestion élèves dans groupe** :
   - Déplacer élève d'un groupe à un autre
   - Ajouter élève dans groupe
   - Retirer élève du groupe

3. **Filtres avancés** :
   - Filtrer par niveau
   - Filtrer par professeur
   - Recherche textuelle

4. **Export** :
   - Export Excel liste groupes
   - Export PDF fiche groupe
   - Export liste élèves par groupe

5. **Statistiques enrichies** :
   - Évolution effectifs par groupe
   - Taux de présence par groupe
   - Graphiques occupancy

---

## 📚 Références

### Code référencé
- Pattern `params: Promise<{id}>` : Phase 7 (parent/enfants/[id]/page.tsx)
- Server Actions pattern : eleves.ts, presences.ts
- Card grid layout : groupes déjà existant dans d'autres pages

### Documentation
- Next.js 15 Dynamic Routes : https://nextjs.org/docs/app/api-reference/file-conventions/page
- Supabase Queries : https://supabase.com/docs/reference/javascript/select
- ShadCN UI Cards : https://ui.shadcn.com/docs/components/card

---

**Développé par :** James (Dev Agent)
**Date de complétion :** 29 novembre 2025
**Version projet :** 1.4.0
