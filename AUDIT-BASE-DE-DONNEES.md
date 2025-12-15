# Audit Complet de la Base de Données Supabase

**Date** : 2025-12-13
**Project** : ecole-management
**Supabase Project Ref** : mxhvcgxzjrophndsklmb

---

## Résumé Exécutif

- **Nombre total de tables** : 20 tables dans le schéma `public`
- **Table `parent_accounts`** : ❌ **N'EXISTE PAS** (confirme le problème)
- **Architecture parents** : Parents stockés dans `professeur_accounts` avec `roles = ['parent']`

---

## Liste Complète des Tables

| # | Table | Lignes | RLS | Commentaire |
|---|-------|--------|-----|-------------|
| 1 | `professeurs` | 1 | ❌ | Données métier professeurs |
| 2 | `classes` | 2 | ❌ | Classes et groupes |
| 3 | `affectations_profs_classes` | 1 | ❌ | Liaison professeur-classe |
| 4 | `eleves` | 2 | ❌ | Données métier élèves |
| 5 | `presences` | 0 | ❌ | Présences/absences/retards |
| 6 | `inscriptions` | 1 | ❌ | Demandes d'inscription |
| 7 | `points_comportement` | 0 | ✅ | Points de comportement |
| 8 | `professeur_accounts` | 4 | ❌ | **Comptes auth (admin/prof/parent)** |
| 9 | `parent_eleves` | 2 | ❌ | Liaison parent-élève |
| 10 | `justifications` | 0 | ❌ | Justifications d'absence |
| 11 | `sessions_cours` | 0 | ❌ | Suivi heures professeurs |
| 12 | `recitations_coran` | 0 | ❌ | Récitations Coran |
| 13 | `bareme_comportement` | 0 | ❌ | Barème déductions points |
| 14 | `deductions_points` | 0 | ❌ | Déductions comportement |
| 15 | `solde_points_eleves` | 0 | ❌ | Solde points élèves |
| 16 | `punitions` | 0 | ❌ | Punitions automatiques |
| 17 | `prises_en_charge` | 0 | ❌ | Prises en charge financières |
| 18 | `parametres_systeme` | 4 | ✅ | Paramètres système |
| 19 | `historique_actions_admin` | 0 | ✅ | Logs actions admin |
| 20 | `organisations` | 2 | ❌ | Organisations (Arabe/Qoran) |

---

## Détail par Table

### 1. `professeurs` (1 ligne)

**Description** : Données métier des professeurs

| Colonne | Type | Options | Défaut | Contrainte |
|---------|------|---------|--------|------------|
| `id` | uuid | PK, updatable | uuid_generate_v4() | - |
| `nom` | varchar | updatable | - | - |
| `prenom` | varchar | updatable | - | - |
| `email` | varchar | updatable, **unique** | - | - |
| `telephone` | varchar | nullable, updatable | - | - |
| `actif` | boolean | nullable, updatable | true | - |
| `created_at` | timestamptz | nullable, updatable | now() | - |
| `updated_at` | timestamptz | nullable, updatable | now() | - |
| `organisation_id` | uuid | nullable, updatable | - | FK → organisations.id |

**Foreign Keys (IN)** :
- `professeur_accounts.professeur_id` → `professeurs.id`
- `affectations_profs_classes.professeur_id` → `professeurs.id`
- `presences.professeur_id` → `professeurs.id`
- `points_comportement.professeur_id` → `professeurs.id`
- `sessions_cours.professeur_id` → `professeurs.id`
- `recitations_coran.professeur_id` → `professeurs.id`
- `deductions_points.professeur_id` → `professeurs.id`

---

### 2. `classes` (2 lignes)

**Description** : Classes et groupes

| Colonne | Type | Options | Défaut | Contrainte |
|---------|------|---------|--------|------------|
| `id` | uuid | PK, updatable | uuid_generate_v4() | - |
| `nom` | varchar | updatable | - | - |
| `description` | text | nullable, updatable | - | - |
| `niveau` | varchar | nullable, updatable | - | - |
| `capacite_max` | int4 | nullable, updatable | 30 | - |
| `jours_semaine` | text[] | nullable, updatable | - | - |
| `horaire_debut` | time | nullable, updatable | - | - |
| `horaire_fin` | time | nullable, updatable | - | - |
| `actif` | boolean | nullable, updatable | true | - |
| `created_at` | timestamptz | nullable, updatable | now() | - |
| `updated_at` | timestamptz | nullable, updatable | now() | - |
| `organisation_id` | uuid | nullable, updatable | - | FK → organisations.id |
| `horaires_par_jour` | jsonb | nullable, updatable | '{}'::jsonb | - |

**Foreign Keys (IN)** :
- `inscriptions.classe_id` → `classes.id`
- `presences.classe_id` → `classes.id`
- `eleves.classe_id` → `classes.id`
- `sessions_cours.classe_id` → `classes.id`
- `affectations_profs_classes.classe_id` → `classes.id`
- `recitations_coran.classe_id` → `classes.id`
- `deductions_points.classe_id` → `classes.id`

---

### 3. `affectations_profs_classes` (1 ligne)

**Description** : Liaison professeur-classe

| Colonne | Type | Options | Défaut | Contrainte |
|---------|------|---------|--------|------------|
| `id` | uuid | PK, updatable | uuid_generate_v4() | - |
| `professeur_id` | uuid | updatable | - | FK → professeurs.id |
| `classe_id` | uuid | updatable | - | FK → classes.id |
| `date_debut` | date | updatable | CURRENT_DATE | - |
| `date_fin` | date | nullable, updatable | - | - |
| `actif` | boolean | nullable, updatable | true | - |
| `created_at` | timestamptz | nullable, updatable | now() | - |
| `organisation_id` | uuid | nullable, updatable | - | FK → organisations.id |

---

### 4. `eleves` (2 lignes)

**Description** : Table principale des élèves avec toutes leurs informations

| Colonne | Type | Options | Défaut | Contrainte |
|---------|------|---------|--------|------------|
| `id` | uuid | PK, updatable | uuid_generate_v4() | - |
| `nom` | varchar | updatable | - | - |
| `prenom` | varchar | updatable | - | - |
| `date_naissance` | date | updatable | - | - |
| `lieu_naissance` | varchar | nullable, updatable | - | - |
| `sexe` | varchar | nullable, updatable | - | CHECK ('M' ou 'F') |
| `nom_tuteur` | varchar | updatable | - | - |
| `prenom_tuteur` | varchar | updatable | - | - |
| `telephone_tuteur` | varchar | updatable | - | - |
| `telephone_tuteur_2` | varchar | nullable, updatable | - | - |
| `email_tuteur` | varchar | nullable, updatable | - | - |
| `adresse` | text | updatable | - | - |
| `code_postal` | varchar | nullable, updatable | - | - |
| `ville` | varchar | nullable, updatable | - | - |
| `situation_parents` | varchar | nullable, updatable | - | CHECK ('Mariés', 'Divorcés', etc.) |
| `nombre_freres_soeurs` | int4 | nullable, updatable | 0 | - |
| `handicap` | text | nullable, updatable | - | - |
| `allergies` | text | nullable, updatable | - | - |
| `autorisation_sortie` | boolean | nullable, updatable | false | - |
| `autorisation_photo` | boolean | nullable, updatable | false | - |
| `formule_inscription` | varchar | updatable | - | CHECK (6 formules) |
| `classe_id` | uuid | nullable, updatable | - | FK → classes.id |
| `actif` | boolean | nullable, updatable | true | - |
| `date_inscription` | date | nullable, updatable | CURRENT_DATE | - |
| `created_at` | timestamptz | nullable, updatable | now() | - |
| `updated_at` | timestamptz | nullable, updatable | now() | - |
| `statut_eleve` | enum | nullable, updatable | 'actif' | ENUM (actif, ancien_eleve) |
| `reinscrit_annee_suivante` | boolean | nullable, updatable | false | - |
| `date_changement_statut` | timestamptz | nullable, updatable | - | - |
| `note_changement_statut` | text | nullable, updatable | - | - |
| `photo_url` | text | nullable, updatable | - | - |
| `besoin_prise_en_charge` | boolean | updatable | false | - |
| `comportement_dernier_reset_mois` | text | nullable, updatable | to_char(...) | - |
| `organisation_id` | uuid | nullable, updatable | - | FK → organisations.id |
| `telephone_maman` | varchar | nullable, updatable | - | - |
| `archived` | boolean | nullable, updatable | false | - |
| `annee_scolaire` | text | nullable, updatable | - | - |

**Foreign Keys (IN)** : 11 tables référencent `eleves.id`

---

### 5. `presences` (0 lignes)

**Description** : Enregistrement quotidien des présences, absences et retards

| Colonne | Type | Options | Défaut | Contrainte |
|---------|------|---------|--------|------------|
| `id` | uuid | PK, updatable | uuid_generate_v4() | - |
| `eleve_id` | uuid | updatable | - | FK → eleves.id |
| `classe_id` | uuid | updatable | - | FK → classes.id |
| `professeur_id` | uuid | nullable, updatable | - | FK → professeurs.id |
| `date` | date | updatable | CURRENT_DATE | - |
| `statut` | varchar | updatable | - | CHECK ('present', 'absent', 'retard') |
| `justifie` | boolean | nullable, updatable | false | - |
| `motif_justification` | text | nullable, updatable | - | - |
| `date_justification` | timestamptz | nullable, updatable | - | - |
| `notes` | text | nullable, updatable | - | - |
| `created_at` | timestamptz | nullable, updatable | now() | - |
| `updated_at` | timestamptz | nullable, updatable | now() | - |
| `duree_retard` | int4 | nullable, updatable | - | - |
| `organisation_id` | uuid | nullable, updatable | - | FK → organisations.id |
| `annee_scolaire` | text | nullable, updatable | - | - |

---

### 6. `inscriptions` (1 ligne)

**Description** : Demandes d'inscription en attente de validation

| Colonne | Type | Options | Défaut | Contrainte |
|---------|------|---------|--------|------------|
| `id` | uuid | PK, updatable | uuid_generate_v4() | - |
| `nom` | varchar | updatable | - | - |
| `prenom` | varchar | updatable | - | - |
| `date_naissance` | date | updatable | - | - |
| `lieu_naissance` | varchar | nullable, updatable | - | - |
| `sexe` | varchar | nullable, updatable | - | CHECK ('M' ou 'F') |
| `nom_tuteur` | varchar | updatable | - | - |
| `prenom_tuteur` | varchar | updatable | - | - |
| `telephone_tuteur` | varchar | updatable | - | - |
| `telephone_tuteur_2` | varchar | nullable, updatable | - | - |
| `email_tuteur` | varchar | nullable, updatable | - | - |
| `adresse` | text | updatable | - | - |
| `code_postal` | varchar | nullable, updatable | - | - |
| `ville` | varchar | nullable, updatable | - | - |
| `situation_parents` | varchar | nullable, updatable | - | - |
| `nombre_freres_soeurs` | int4 | nullable, updatable | 0 | - |
| `handicap` | text | nullable, updatable | - | - |
| `allergies` | text | nullable, updatable | - | - |
| `autorisation_sortie` | boolean | nullable, updatable | false | - |
| `autorisation_photo` | boolean | nullable, updatable | false | - |
| `formule_inscription` | varchar | updatable | - | CHECK (6 formules) |
| `statut` | varchar | nullable, updatable | 'en_attente' | CHECK (en_attente, contacte, rdv_fixe, valide, refuse) |
| `date_rdv` | timestamptz | nullable, updatable | - | - |
| `notes_admin` | text | nullable, updatable | - | - |
| `raison_refus` | text | nullable, updatable | - | - |
| `eleve_id` | uuid | nullable, updatable | - | FK → eleves.id |
| `created_at` | timestamptz | nullable, updatable | now() | - |
| `updated_at` | timestamptz | nullable, updatable | now() | - |
| `classe_id` | uuid | nullable, updatable | - | FK → classes.id |
| `photo_url` | text | nullable, updatable | - | - |
| `accepte_prise_en_charge` | boolean | nullable, updatable | false | - |
| `telephone_maman` | varchar | updatable | - | - |
| `adulte_arabe` | varchar | nullable, updatable | - | - |
| `organisation_id` | uuid | nullable, updatable | - | FK → organisations.id |
| `type_inscrit` | varchar | nullable, updatable | 'enfant' | CHECK ('enfant', 'adulte') |

---

### 7. `points_comportement` (0 lignes) 🛡️ RLS activé

**Description** : Points de comportement (ancien système)

| Colonne | Type | Options | Défaut | Contrainte |
|---------|------|---------|--------|------------|
| `id` | uuid | PK, updatable | uuid_generate_v4() | - |
| `eleve_id` | uuid | updatable | - | FK → eleves.id |
| `professeur_id` | uuid | nullable, updatable | - | FK → professeurs.id |
| `points` | int4 | updatable | - | - |
| `motif` | text | updatable | - | - |
| `type` | varchar | nullable, updatable | - | CHECK ('positif', 'negatif') |
| `date` | date | nullable, updatable | CURRENT_DATE | - |
| `created_at` | timestamptz | nullable, updatable | now() | - |

---

### 8. `professeur_accounts` (4 lignes) ⚠️ **TABLE CRITIQUE**

**Description** : Lie les comptes auth.users aux professeurs ET GÈRE LES RÔLES (admin/professeur/parent)

| Colonne | Type | Options | Défaut | Contrainte |
|---------|------|---------|--------|------------|
| `id` | uuid | PK, updatable | uuid_generate_v4() | - |
| `user_id` | uuid | updatable, **unique** | - | FK → auth.users.id |
| `professeur_id` | uuid | nullable, updatable, **unique** | - | FK → professeurs.id |
| `role` | varchar | updatable | 'professeur' | CHECK ('admin', 'professeur', 'parent', 'admin_system') |
| `actif` | boolean | nullable, updatable | true | - |
| `created_at` | timestamptz | nullable, updatable | now() | - |
| `updated_at` | timestamptz | nullable, updatable | now() | - |
| `accepte_prise_en_charge` | boolean | nullable, updatable | false | - |
| `roles` | **text[]** | nullable, updatable | ARRAY[]::text[] | **⚠️ MULTI-RÔLES** |
| `active_role` | text | nullable, updatable | - | - |
| `organisation_id` | uuid | nullable, updatable | - | FK → organisations.id |

**Observations critiques** :
1. Cette table contient **TOUS** les types de comptes (admin, professeur, parent)
2. Champ `roles` (array) permet multi-rôles
3. Parents identifiés par `roles = ['parent']`
4. `professeur_id` est **nullable** (NULL pour admins et parents)

**Foreign Keys (IN)** :
- ✅ `parent_eleves.parent_account_id` → `professeur_accounts.id` (pas vers parent_accounts !)
- `prises_en_charge.parent_responsable_id` → `professeur_accounts.id`
- `justifications.parent_account_id` → `professeur_accounts.id`
- `justifications.valideur_id` → `professeur_accounts.id`

---

### 9. `parent_eleves` (2 lignes)

**Description** : Liaison Many-to-Many entre comptes parents et élèves

| Colonne | Type | Options | Défaut | Contrainte |
|---------|------|---------|--------|------------|
| `id` | uuid | PK, updatable | gen_random_uuid() | - |
| `parent_account_id` | uuid | updatable | - | ⚠️ FK → **professeur_accounts.id** |
| `eleve_id` | uuid | updatable | - | FK → eleves.id |
| `relation` | varchar | nullable, updatable | - | - |
| `contact_principal` | boolean | nullable, updatable | false | - |
| `actif` | boolean | nullable, updatable | true | - |
| `created_at` | timestamptz | nullable, updatable | now() | - |
| `updated_at` | timestamptz | nullable, updatable | now() | - |
| `organisation_id` | uuid | nullable, updatable | - | FK → organisations.id |

**⚠️ INCOHÉRENCE CRITIQUE** :
- Nom de la colonne : `parent_account_id`
- Référence FK : `professeur_accounts.id` (PAS parent_accounts !)

---

### 10. `justifications` (0 lignes)

**Description** : Demandes de justification d'absence soumises par les parents

| Colonne | Type | Options | Défaut | Contrainte |
|---------|------|---------|--------|------------|
| `id` | uuid | PK, updatable | gen_random_uuid() | - |
| `presence_id` | uuid | updatable | - | FK → presences.id |
| `parent_account_id` | uuid | updatable | - | ⚠️ FK → **professeur_accounts.id** |
| `eleve_id` | uuid | updatable | - | FK → eleves.id |
| `motif` | text | updatable | - | - |
| `pieces_jointes` | jsonb | nullable, updatable | - | - |
| `statut` | varchar | nullable, updatable | 'en_attente' | CHECK (en_attente, valide, refuse) |
| `date_demande` | timestamptz | nullable, updatable | now() | - |
| `date_traitement` | timestamptz | nullable, updatable | - | - |
| `valideur_id` | uuid | nullable, updatable | - | FK → professeur_accounts.id |
| `note_valideur` | text | nullable, updatable | - | - |
| `raison_refus` | text | nullable, updatable | - | - |
| `created_at` | timestamptz | nullable, updatable | now() | - |
| `updated_at` | timestamptz | nullable, updatable | now() | - |
| `organisation_id` | uuid | nullable, updatable | - | FK → organisations.id |

---

### 11. `sessions_cours` (0 lignes)

**Description** : Suivi des heures d'arrivée et départ des professeurs

| Colonne | Type | Options | Défaut | Contrainte |
|---------|------|---------|--------|------------|
| `id` | uuid | PK, updatable | gen_random_uuid() | - |
| `professeur_id` | uuid | updatable | - | FK → professeurs.id |
| `classe_id` | uuid | updatable | - | FK → classes.id |
| `date` | date | updatable | CURRENT_DATE | - |
| `heure_arrivee` | time | updatable | - | - |
| `heure_depart` | time | nullable, updatable | - | - |
| `heure_prevue_debut` | time | updatable | - | - |
| `heure_prevue_fin` | time | updatable | - | - |
| `retard_minutes` | int4 | **generated**, nullable | CASE WHEN... | Calculé auto |
| `depart_anticipe_minutes` | int4 | **generated**, nullable | CASE WHEN... | Calculé auto |
| `duree_effective_minutes` | int4 | **generated**, nullable | CASE WHEN... | Calculé auto |
| `duree_prevue_minutes` | int4 | **generated**, nullable | EXTRACT(...) | Calculé auto |
| `notes` | text | nullable, updatable | - | - |
| `statut` | varchar | nullable, updatable | 'en_cours' | CHECK (en_cours, termine, annule) |
| `created_at` | timestamptz | nullable, updatable | now() | - |
| `updated_at` | timestamptz | nullable, updatable | now() | - |
| `organisation_id` | uuid | nullable, updatable | - | FK → organisations.id |

---

### 12. `recitations_coran` (0 lignes)

**Description** : Enregistrements des récitations du Coran par les élèves

| Colonne | Type | Options | Défaut | Contrainte |
|---------|------|---------|--------|------------|
| `id` | uuid | PK, updatable | gen_random_uuid() | - |
| `eleve_id` | uuid | updatable | - | FK → eleves.id |
| `professeur_id` | uuid | updatable | - | FK → professeurs.id |
| `classe_id` | uuid | updatable | - | FK → classes.id |
| `sourate_numero` | int4 | updatable | - | CHECK (1-114) |
| `sourate_nom` | varchar | updatable | - | - |
| `verset_debut` | int4 | updatable | - | CHECK (>= 1) |
| `verset_fin` | int4 | updatable | - | - |
| `note` | varchar | updatable | - | CHECK (5 valeurs) |
| `remarque` | text | nullable, updatable | - | - |
| `date_recitation` | date | updatable | CURRENT_DATE | - |
| `created_at` | timestamptz | nullable, updatable | now() | - |
| `updated_at` | timestamptz | nullable, updatable | now() | - |
| `organisation_id` | uuid | nullable, updatable | - | FK → organisations.id |
| `annee_scolaire` | text | nullable, updatable | - | - |

---

### 13. `bareme_comportement` (0 lignes)

**Description** : Barème des déductions de points

| Colonne | Type | Options | Défaut | Contrainte |
|---------|------|---------|--------|------------|
| `id` | uuid | PK, updatable | gen_random_uuid() | - |
| `motif` | varchar | updatable, **unique** | - | - |
| `points_deduits` | int4 | updatable | - | CHECK (>= 0) |
| `categorie` | varchar | nullable, updatable | - | - |
| `description` | text | nullable, updatable | - | - |
| `actif` | boolean | nullable, updatable | true | - |
| `created_at` | timestamptz | nullable, updatable | now() | - |
| `updated_at` | timestamptz | nullable, updatable | now() | - |
| `organisation_id` | uuid | nullable, updatable | - | FK → organisations.id |

---

### 14. `deductions_points` (0 lignes)

**Description** : Déductions de points comportement

| Colonne | Type | Options | Défaut | Contrainte |
|---------|------|---------|--------|------------|
| `id` | uuid | PK, updatable | gen_random_uuid() | - |
| `eleve_id` | uuid | updatable | - | FK → eleves.id |
| `professeur_id` | uuid | updatable | - | FK → professeurs.id |
| `classe_id` | uuid | updatable | - | FK → classes.id |
| `bareme_id` | uuid | nullable, updatable | - | FK → bareme_comportement.id |
| `motif` | varchar | updatable | - | - |
| `points_deduits` | int4 | updatable | - | CHECK (> 0) |
| `remarque` | text | nullable, updatable | - | - |
| `date_deduction` | date | updatable | CURRENT_DATE | - |
| `created_at` | timestamptz | nullable, updatable | now() | - |
| `updated_at` | timestamptz | nullable, updatable | now() | - |
| `organisation_id` | uuid | nullable, updatable | - | FK → organisations.id |
| `annee_scolaire` | text | nullable, updatable | - | - |

---

### 15. `solde_points_eleves` (0 lignes)

**Description** : Solde de points comportement par élève

| Colonne | Type | Options | Défaut | Contrainte |
|---------|------|---------|--------|------------|
| `eleve_id` | uuid | **PK**, updatable | - | FK → eleves.id |
| `points_actuels` | int4 | updatable | 100 | CHECK (0-100) |
| `total_deduit` | int4 | updatable | 0 | - |
| `derniere_deduction_date` | date | nullable, updatable | - | - |
| `derniere_reinitialisation_date` | date | nullable, updatable | - | - |
| `created_at` | timestamptz | nullable, updatable | now() | - |
| `updated_at` | timestamptz | nullable, updatable | now() | - |
| `organisation_id` | uuid | nullable, updatable | - | FK → organisations.id |

---

### 16. `punitions` (0 lignes)

**Description** : Punitions automatiques selon seuils

| Colonne | Type | Options | Défaut | Contrainte |
|---------|------|---------|--------|------------|
| `id` | uuid | PK, updatable | gen_random_uuid() | - |
| `eleve_id` | uuid | updatable | - | FK → eleves.id |
| `deduction_id` | uuid | nullable, updatable | - | FK → deductions_points.id |
| `type_punition` | varchar | updatable | - | - |
| `seuil_atteint` | int4 | updatable | - | - |
| `description` | text | updatable | - | - |
| `statut` | varchar | nullable, updatable | 'en_attente' | CHECK (en_attente, effectuee, annulee) |
| `date_punition` | date | updatable | CURRENT_DATE | - |
| `date_execution` | date | nullable, updatable | - | - |
| `note_execution` | text | nullable, updatable | - | - |
| `created_at` | timestamptz | nullable, updatable | now() | - |
| `updated_at` | timestamptz | nullable, updatable | now() | - |
| `organisation_id` | uuid | nullable, updatable | - | FK → organisations.id |
| `annee_scolaire` | text | nullable, updatable | - | - |

---

### 17. `prises_en_charge` (0 lignes)

**Description** : Gestion des prises en charge d'élèves par des parents non biologiques

| Colonne | Type | Options | Défaut | Contrainte |
|---------|------|---------|--------|------------|
| `id` | uuid | PK, updatable | gen_random_uuid() | - |
| `parent_responsable_id` | uuid | nullable, updatable | - | ⚠️ FK → **professeur_accounts.id** |
| `eleve_id` | uuid | updatable | - | FK → eleves.id |
| `statut` | varchar | updatable | 'en_attente' | CHECK (4 valeurs) |
| `date_demande` | timestamptz | updatable | now() | - |
| `date_reponse` | timestamptz | nullable, updatable | - | - |
| `date_fin` | timestamptz | nullable, updatable | - | - |
| `note_admin` | text | nullable, updatable | - | - |
| `note_parent` | text | nullable, updatable | - | - |
| `actif` | boolean | nullable, updatable | true | - |
| `created_at` | timestamptz | nullable, updatable | now() | - |
| `updated_at` | timestamptz | nullable, updatable | now() | - |
| `parent_eleve_id` | uuid | nullable, updatable | - | FK → eleves.id |
| `organisation_id` | uuid | nullable, updatable | - | FK → organisations.id |

---

### 18. `parametres_systeme` (4 lignes) 🛡️ RLS activé

**Description** : Paramètres système configurables

| Colonne | Type | Options | Défaut | Contrainte |
|---------|------|---------|--------|------------|
| `id` | uuid | PK, updatable | gen_random_uuid() | - |
| `cle` | text | updatable, **unique** | - | - |
| `valeur` | text | updatable | - | - |
| `description` | text | nullable, updatable | - | - |
| `type_donnee` | text | nullable, updatable | 'text' | - |
| `modifiable_par_admin` | boolean | nullable, updatable | true | - |
| `created_at` | timestamptz | nullable, updatable | now() | - |
| `updated_at` | timestamptz | nullable, updatable | now() | - |

---

### 19. `historique_actions_admin` (0 lignes) 🛡️ RLS activé

**Description** : Logs des actions admin

| Colonne | Type | Options | Défaut | Contrainte |
|---------|------|---------|--------|------------|
| `id` | uuid | PK, updatable | gen_random_uuid() | - |
| `admin_user_id` | uuid | updatable | - | - |
| `action_type` | text | updatable | - | - |
| `action_cible` | text | nullable, updatable | - | - |
| `details` | jsonb | nullable, updatable | - | - |
| `created_at` | timestamptz | nullable, updatable | now() | - |

---

### 20. `organisations` (2 lignes)

**Description** : Organisations (Filière Arabe / Filière Qoran)

| Colonne | Type | Options | Défaut | Contrainte |
|---------|------|---------|--------|------------|
| `id` | uuid | PK, updatable | gen_random_uuid() | - |
| `nom` | text | updatable, **unique** | - | - |
| `description` | text | nullable, updatable | - | - |
| `created_at` | timestamptz | nullable, updatable | now() | - |
| `updated_at` | timestamptz | nullable, updatable | now() | - |
| `inscriptions_ouvertes` | boolean | nullable, updatable | false | - |

**Foreign Keys (IN)** : 16 tables référencent `organisations.id`

---

## Observations Clés

### 🔴 Confirmation du Problème Principal

**Table `parent_accounts` : N'EXISTE PAS**

La base de données ne contient **AUCUNE** table nommée `parent_accounts`.

### ✅ Architecture Réelle des Comptes

**Tous les comptes utilisateurs sont dans `professeur_accounts` :**

| Type Compte | Champ `roles` | Champ `professeur_id` |
|-------------|---------------|------------------------|
| Admin | `['admin']` | NULL |
| Professeur | `['professeur']` | UUID vers `professeurs.id` |
| Parent | `['parent']` | NULL |
| Multi-rôles | `['admin', 'professeur']` | UUID ou NULL |

### ⚠️ Incohérences de Nommage

3 tables ont des colonnes nommées `parent_account_id` qui pointent vers `professeur_accounts.id` :

1. `parent_eleves.parent_account_id` → FK vers `professeur_accounts.id`
2. `justifications.parent_account_id` → FK vers `professeur_accounts.id`
3. `prises_en_charge.parent_responsable_id` → FK vers `professeur_accounts.id`

### 🛡️ RLS (Row Level Security)

**RLS activé sur 3 tables seulement** :
- `points_comportement`
- `parametres_systeme`
- `historique_actions_admin`

**RLS désactivé sur toutes les autres tables** (dont `professeur_accounts`, `parent_eleves`, `eleves`)

---

## Parents Existants en Production

Nombre de comptes parents : **2 parents** (selon `professeur_accounts.roles = ['parent']`)

Exemple :
```json
{
  "id": "ae5eb564-f288-49b4-b6e7-442766cc6b2f",
  "user_id": "80515b49-1874-4186-b08c-c129c1bc6ef3",
  "roles": ["parent"],
  "actif": true,
  "professeur_id": null,
  "organisation_id": "..."
}
```

**Nombre de liens parent-élève** : 2 (table `parent_eleves`)

---

## Prochaine Étape

✅ **Étape 1 terminée** : Audit base de données complet
➡️ **Étape 2** : Audit du code source (recherche `.from()`, types, opérations)

---

**Document généré automatiquement le 2025-12-13**
