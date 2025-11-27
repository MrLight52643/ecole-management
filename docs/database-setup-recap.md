# ✅ Configuration Base de Données - COMPLÉTÉE

**Date:** 2025-11-25
**Développeur:** James (Dev Agent) 💻
**Statut:** ✅ PHASE 1 TERMINÉE

---

## 📊 Schéma Base de Données

### Tables Créées (7)

#### 1. `professeurs` (3 lignes)
**Rôle:** Enseignants de l'école

| Colonne | Type | Contraintes |
|---------|------|-------------|
| id | UUID | PRIMARY KEY |
| nom | VARCHAR(100) | NOT NULL |
| prenom | VARCHAR(100) | NOT NULL |
| email | VARCHAR(255) | UNIQUE, NOT NULL |
| telephone | VARCHAR(20) | NULL |
| actif | BOOLEAN | DEFAULT true |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() |

**Index:** email (unique)

---

#### 2. `classes` (9 lignes)
**Rôle:** Les 9 groupes d'enseignement

| Colonne | Type | Contraintes |
|---------|------|-------------|
| id | UUID | PRIMARY KEY |
| nom | VARCHAR(100) | NOT NULL |
| description | TEXT | NULL |
| niveau | VARCHAR(50) | NULL |
| capacite_max | INTEGER | DEFAULT 30 |
| jours_semaine | TEXT[] | NULL (array) |
| horaire_debut | TIME | NULL |
| horaire_fin | TIME | NULL |
| actif | BOOLEAN | DEFAULT true |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() |

**Exemple données:**
- Groupe 1 - Coran Hommes (Débutant)
- Groupe 5 - Coran Enfants A (6-9 ans)
- Groupe 7 - Arabe Débutant

---

#### 3. `affectations_profs_classes` (9 lignes)
**Rôle:** Relation Many-to-Many entre professeurs et classes

| Colonne | Type | Contraintes |
|---------|------|-------------|
| id | UUID | PRIMARY KEY |
| professeur_id | UUID | FK professeurs, NOT NULL |
| classe_id | UUID | FK classes, NOT NULL |
| date_debut | DATE | DEFAULT CURRENT_DATE |
| date_fin | DATE | NULL |
| actif | BOOLEAN | DEFAULT true |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |

**Contrainte unique:** (professeur_id, classe_id, date_debut)

---

#### 4. `eleves` (15 lignes)
**Rôle:** Élèves inscrits avec toutes leurs informations

| Colonne | Type | Contraintes |
|---------|------|-------------|
| id | UUID | PRIMARY KEY |
| **Identité élève** |
| nom | VARCHAR(100) | NOT NULL |
| prenom | VARCHAR(100) | NOT NULL |
| date_naissance | DATE | NOT NULL |
| lieu_naissance | VARCHAR(255) | NULL |
| sexe | VARCHAR(10) | CHECK ('M', 'F') |
| **Tuteur légal** |
| nom_tuteur | VARCHAR(100) | NOT NULL |
| prenom_tuteur | VARCHAR(100) | NOT NULL |
| telephone_tuteur | VARCHAR(20) | NOT NULL |
| telephone_tuteur_2 | VARCHAR(20) | NULL |
| email_tuteur | VARCHAR(255) | NULL |
| adresse | TEXT | NOT NULL |
| code_postal | VARCHAR(10) | NULL |
| ville | VARCHAR(100) | NULL |
| **Situation familiale** |
| situation_parents | VARCHAR(50) | CHECK ('Mariés', 'Divorcés', 'Veuf/Veuve', 'Autre') |
| nombre_freres_soeurs | INTEGER | DEFAULT 0 |
| **Informations spécifiques** |
| handicap | TEXT | NULL |
| allergies | TEXT | NULL |
| autorisation_sortie | BOOLEAN | DEFAULT false |
| autorisation_photo | BOOLEAN | DEFAULT false |
| **Inscription** |
| formule_inscription | VARCHAR(50) | CHECK ('Coran Homme', 'Coran Femme', 'Coran Enfant', 'Arabe') |
| classe_id | UUID | FK classes, NULL |
| actif | BOOLEAN | DEFAULT true |
| date_inscription | DATE | DEFAULT CURRENT_DATE |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() |

**Index:**
- classe_id
- actif
- (nom, prenom)
- telephone_tuteur

---

#### 5. `presences` (15 lignes)
**Rôle:** Enregistrement quotidien présences/absences/retards

| Colonne | Type | Contraintes |
|---------|------|-------------|
| id | UUID | PRIMARY KEY |
| eleve_id | UUID | FK eleves, NOT NULL |
| classe_id | UUID | FK classes, NOT NULL |
| professeur_id | UUID | FK professeurs, NULL |
| date | DATE | DEFAULT CURRENT_DATE |
| statut | VARCHAR(20) | CHECK ('present', 'absent', 'retard') |
| justifie | BOOLEAN | DEFAULT false |
| motif_justification | TEXT | NULL |
| date_justification | TIMESTAMPTZ | NULL |
| notes | TEXT | NULL |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() |

**Contrainte unique:** (eleve_id, date, classe_id)

**Index:**
- date (DESC)
- eleve_id
- classe_id
- statut

---

#### 6. `inscriptions` (3 lignes)
**Rôle:** Demandes d'inscription en attente de validation

| Colonne | Type | Contraintes |
|---------|------|-------------|
| id | UUID | PRIMARY KEY |
| *(Mêmes champs que `eleves`)* |
| **Workflow validation** |
| statut | VARCHAR(30) | CHECK ('en_attente', 'contacte', 'rdv_fixe', 'valide', 'refuse') |
| date_rdv | TIMESTAMPTZ | NULL |
| notes_admin | TEXT | NULL |
| raison_refus | TEXT | NULL |
| eleve_id | UUID | FK eleves, NULL (après conversion) |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() |

**Index:**
- statut
- created_at (DESC)

---

#### 7. `points_comportement` (0 lignes)
**Rôle:** Système de points positifs/négatifs (feature future)

| Colonne | Type | Contraintes |
|---------|------|-------------|
| id | UUID | PRIMARY KEY |
| eleve_id | UUID | FK eleves, NOT NULL |
| professeur_id | UUID | FK professeurs, NULL |
| points | INTEGER | NOT NULL |
| motif | TEXT | NOT NULL |
| type | VARCHAR(20) | CHECK ('positif', 'negatif') |
| date | DATE | DEFAULT CURRENT_DATE |
| created_at | TIMESTAMPTZ | DEFAULT NOW() |

**Index:**
- eleve_id
- date (DESC)

---

## 🔒 Sécurité (Row Level Security)

### Policies Appliquées

#### Table `inscriptions` (Publique)
- ✅ **Public INSERT** - Tout le monde peut soumettre une inscription
- ✅ **Public SELECT** - Lecture accessible

#### Toutes Autres Tables (Authentifiées)
- ✅ **Authenticated SELECT** - Lecture pour utilisateurs connectés
- ✅ **Authenticated ALL** - CRUD complet pour admins

**Note:** Système de rôles (Admin/Prof/Parent) à implémenter en Phase 2

---

## 📦 Données de Test (Seeds)

### 3 Professeurs
1. **Ahmed Benali** - ahmed.benali@ecole.com
   - Groupe 1 - Coran Hommes
   - Groupe 2 - Coran Hommes
   - Groupe 5 - Coran Enfants A

2. **Fatima Moussaoui** - fatima.moussaoui@ecole.com
   - Groupe 3 - Coran Femmes
   - Groupe 4 - Coran Femmes
   - Groupe 6 - Coran Enfants B

3. **Youssef El Amrani** - youssef.elamrani@ecole.com
   - Groupe 7 - Arabe Débutant
   - Groupe 8 - Arabe Intermédiaire
   - Groupe 9 - Arabe Avancé

### 9 Classes
| Nom | Niveau | Capacité | Jours | Horaires |
|-----|--------|----------|-------|----------|
| Groupe 1 - Coran Hommes | Débutant | 25 | Lun/Mer/Ven | 18h-20h |
| Groupe 2 - Coran Hommes | Intermédiaire | 25 | Lun/Mer/Ven | 18h-20h |
| Groupe 3 - Coran Femmes | Débutant | 25 | Mar/Jeu | 14h-16h |
| Groupe 4 - Coran Femmes | Intermédiaire | 25 | Mar/Jeu | 14h-16h |
| Groupe 5 - Coran Enfants A | Enfants | 20 | Samedi | 09h-11h |
| Groupe 6 - Coran Enfants B | Enfants | 20 | Samedi | 11h-13h |
| Groupe 7 - Arabe Débutant | Débutant | 30 | Dimanche | 14h-16h |
| Groupe 8 - Arabe Intermédiaire | Intermédiaire | 30 | Dimanche | 16h-18h |
| Groupe 9 - Arabe Avancé | Avancé | 30 | Dimanche | 18h-20h |

### 15 Élèves Répartis
- **4 élèves** Groupe 5 (Coran Enfants A)
- **3 élèves** Groupe 6 (Coran Enfants B)
- **2 élèves** Groupe 1 (Coran Hommes)
- **2 élèves** Groupes 3-4 (Coran Femmes)
- **4 élèves** Groupes 7-8-9 (Arabe)

### Présences du Jour
- ✅ **11 présents**
- 🔴 **2 absents** (Mansouri justifié RDV médical, Benkirane non justifié)
- ⚠️ **2 retards** (Tahiri, Kadiri)

### 3 Inscriptions en Attente
1. **Idrissi Ryad** - Statut: En attente
2. **Bennani Asma** - Statut: Contactée
3. **Ouazzani Ilyas** - Statut: RDV fixé (27/11/2025 14h00)

---

## 🔧 Fonctionnalités Automatiques

### Triggers
- ✅ **updated_at** auto-mise à jour sur toutes les tables
- ✅ **UUID** génération automatique (uuid_generate_v4())

### Contraintes CHECK
- ✅ Sexe: M ou F uniquement
- ✅ Formule inscription: 4 choix
- ✅ Situation parents: 4 choix
- ✅ Statut inscription: 5 états workflow
- ✅ Statut présence: 3 états
- ✅ Type points: 2 types

### Relations (Foreign Keys)
- ✅ eleves.classe_id → classes.id (ON DELETE SET NULL)
- ✅ presences.eleve_id → eleves.id (ON DELETE CASCADE)
- ✅ presences.classe_id → classes.id (ON DELETE CASCADE)
- ✅ presences.professeur_id → professeurs.id (ON DELETE SET NULL)
- ✅ affectations → professeurs + classes (ON DELETE CASCADE)
- ✅ inscriptions.eleve_id → eleves.id (ON DELETE SET NULL)
- ✅ points_comportement → eleves + professeurs

---

## 📝 Types TypeScript

### Fichiers Créés

#### 1. `/src/types/database.types.ts`
Types générés automatiquement depuis le schéma Supabase:
- Type `Database` complet
- Types `Tables<'nom_table'>` pour lecture
- Types `TablesInsert<'nom_table'>` pour insertion
- Types `TablesUpdate<'nom_table'>` pour mise à jour

#### 2. `/src/lib/supabase/types-examples.ts`
Fichier d'exemples avec:
- Exports de types métier (`Eleve`, `Classe`, etc.)
- Enums/constantes (`STATUTS_PRESENCE`, etc.)
- Types personnalisés (`EleveAvecClasse`, `PresenceComplete`, etc.)
- Fonctions d'exemple typées

### Clients Supabase Typés

#### `/src/lib/supabase/client.ts`
```typescript
import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database.types";

export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
```

#### `/src/lib/supabase/server.ts`
```typescript
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@/types/database.types";

export async function createClient() {
  return createServerClient<Database>(
    // ... config
  );
}
```

---

## ✅ Tests de Compilation

### Build Production
```bash
npm run build
```
**Résultat:** ✅ Compiled successfully in 3.7s

### TypeScript Check
```bash
npx tsc --noEmit
```
**Résultat:** ✅ Aucune erreur TypeScript

---

## 🎯 Utilisation Pratique

### Exemple 1: Récupérer tous les élèves actifs avec leurs classes
```typescript
import { createClient } from '@/lib/supabase/server';
import type { Tables } from '@/types/database.types';

export async function getElevesActifs() {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('eleves')
    .select(`
      *,
      classe:classes(*)
    `)
    .eq('actif', true)
    .order('nom', { ascending: true });

  if (error) throw error;
  return data; // Type-safe!
}
```

### Exemple 2: Créer un nouvel élève
```typescript
import { createClient } from '@/lib/supabase/server';
import type { TablesInsert } from '@/types/database.types';

export async function creerEleve(data: TablesInsert<'eleves'>) {
  const supabase = await createClient();

  const { data: nouvelEleve, error } = await supabase
    .from('eleves')
    .insert(data)
    .select()
    .single();

  if (error) throw error;
  return nouvelEleve;
}
```

### Exemple 3: Marquer une présence
```typescript
import { createClient } from '@/lib/supabase/server';

export async function marquerPresence(
  eleveId: string,
  classeId: string,
  statut: 'present' | 'absent' | 'retard'
) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('presences')
    .insert({
      eleve_id: eleveId,
      classe_id: classeId,
      statut,
      date: new Date().toISOString().split('T')[0],
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}
```

---

## 📊 Migrations Supabase

### Liste des Migrations
1. **`20251125152010_create_base_schema`**
   - Création des 7 tables
   - Contraintes CHECK
   - Foreign Keys
   - Index
   - Triggers updated_at

2. **`20251125152031_enable_rls_policies`**
   - Activation RLS sur toutes les tables
   - Policies pour inscriptions publiques
   - Policies pour accès authentifié

---

## 🚀 Prochaines Étapes

### Phase 2 - Authentification (SUIVANT)
- [ ] Créer table `auth.users` avec rôles
- [ ] Page `/login` avec formulaire
- [ ] Logique connexion Supabase Auth
- [ ] Protection routes admin
- [ ] Middleware authentification

### Phase 3 - MVP Admin #1 (Élèves)
- [ ] Page `/admin/eleves` (liste)
- [ ] CRUD élèves complet
- [ ] Édition inline
- [ ] Composants ShadCN UI

### Phase 4 - MVP Admin #2 (Dashboard)
- [ ] Dashboard temps réel
- [ ] Statistiques présences
- [ ] Graphiques tendances

---

## 📞 Commandes Utiles

### Lister les tables
```typescript
mcp__supabase__list_tables({ schemas: ['public'] })
```

### Lister les migrations
```typescript
mcp__supabase__list_migrations()
```

### Générer types TypeScript
```typescript
mcp__supabase__generate_typescript_types()
```

### Exécuter SQL
```typescript
mcp__supabase__execute_sql({
  query: 'SELECT * FROM eleves LIMIT 10;'
})
```

---

**Configuration BDD complétée avec succès! 🎉**

*Document généré par James (Dev Agent) - 2025-11-25*
