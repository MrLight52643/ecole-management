# Système Multi-Organisation - Documentation Complète

## Vue d'ensemble

Le système multi-organisation permet de séparer **totalement** les données entre deux filières distinctes :
- **Filière Arabe** : Cours d'arabe
- **Filière Qoran** : Cours de Qoran (enfants, hommes, femmes)

Chaque SuperAdmin gère **son propre écosystème complet** sans voir les données de l'autre organisation.

## Architecture

### 1. Table `organisations`

```sql
CREATE TABLE organisations (
  id UUID PRIMARY KEY,
  nom TEXT UNIQUE NOT NULL,  -- 'Filière Arabe' ou 'Filière Qoran'
  description TEXT,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
);
```

**Données actuelles :**
- `c04b820b-092e-4fcb-b770-63258b2b0f78` → Filière Arabe
- `d36e21b3-e474-4af2-91ae-91ec73468796` → Filière Qoran

### 2. Colonne `organisation_id` ajoutée

La colonne `organisation_id UUID` a été ajoutée dans **toutes** les tables principales :

#### Tables modifiées :
1. **professeur_accounts** - Comptes utilisateurs (admins, profs, parents, superadmins)
2. **professeurs** - Données des professeurs
3. **eleves** - Élèves inscrits
4. **classes** - Classes/groupes
5. **inscriptions** - Demandes d'inscription

#### Tables à modifier prochainement :
- **presences** - Présences quotidiennes
- **recitations_coran** - Récitations
- **deductions_points** - Système comportement
- **solde_points_eleves** - Soldes comportement
- **punitions** - Punitions élèves
- **justifications** - Justifications absences
- **prises_en_charge** - Prises en charge parents
- **affectations_profs_classes** - Affectations prof/classe
- **sessions_cours** - Sessions de cours
- **bareme_comportement** - Barème points

### 3. SuperAdmins actuels

| SuperAdmin | User ID | Email | Organisation |
|------------|---------|-------|--------------|
| Oumar Ka | `76731a3b-d6d5-41e1-ba05-502b0f03bb18` | oka26989@gmail.com | **Filière Qoran** |
| SuperAdmin 2 | `21080faa-35c2-40f2-a09d-46944e2880dc` | (non renseigné) | **Filière Arabe** |

### 4. Auto-détection de l'organisation

#### Fonction SQL

```sql
CREATE FUNCTION get_organisation_id_from_type_cours(type_cours TEXT)
RETURNS UUID AS $$
BEGIN
  IF LOWER(type_cours) LIKE '%arabe%' THEN
    RETURN (SELECT id FROM organisations WHERE nom = 'Filière Arabe');
  ELSE
    RETURN (SELECT id FROM organisations WHERE nom = 'Filière Qoran');
  END IF;
END;
$$ LANGUAGE plpgsql;
```

#### Mapping des formules d'inscription

| formule_inscription | Organisation |
|---------------------|--------------|
| "Arabe" | Filière Arabe |
| "Coran Homme" | Filière Qoran |
| "Coran Femme" | Filière Qoran |
| "Coran Enfant" | Filière Qoran |

#### Triggers automatiques

**Sur table `eleves` :**
```sql
CREATE TRIGGER trigger_auto_assign_organisation_eleve
  BEFORE INSERT OR UPDATE ON eleves
  FOR EACH ROW
  EXECUTE FUNCTION auto_assign_organisation();
```

**Sur table `inscriptions` :**
```sql
CREATE TRIGGER trigger_auto_assign_organisation_inscription
  BEFORE INSERT OR UPDATE ON inscriptions
  FOR EACH ROW
  EXECUTE FUNCTION auto_assign_organisation();
```

Lors de l'insertion/mise à jour :
- Si `organisation_id` est NULL
- Et que `formule_inscription` est renseigné
- Alors → assigne automatiquement l'organisation selon la formule

### 5. Politiques RLS (Row Level Security)

#### Politique actuelle sur `professeur_accounts`

```sql
-- Voir son propre compte
CREATE POLICY "Users can view own account"
  ON professeur_accounts FOR SELECT
  USING (auth.uid() = user_id);

-- SuperAdmin voit les comptes de son organisation
CREATE POLICY "Admin system can view accounts in their org"
  ON professeur_accounts FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM professeur_accounts AS admin_acc
      WHERE admin_acc.user_id = auth.uid()
        AND (admin_acc.role = 'admin_system'
             OR admin_acc.roles @> ARRAY['admin_system']::text[]
             OR admin_acc.active_role = 'admin_system')
        AND (admin_acc.organisation_id = professeur_accounts.organisation_id
             OR admin_acc.organisation_id IS NULL) -- NULL = accès total
    )
  );
```

**Règle importante :**
- Si SuperAdmin a `organisation_id = NULL` → il voit **TOUS** les comptes (super-super-admin)
- Sinon → il ne voit **QUE** les comptes de son organisation

#### Politiques RLS à créer/modifier

Pour **TOUTES** les tables suivantes, il faut ajouter des politiques qui filtrent par organisation :

1. **eleves** - Filtrer par organisation
2. **classes** - Filtrer par organisation
3. **inscriptions** - Filtrer par organisation
4. **professeurs** - Filtrer par organisation
5. **presences** - Filtrer via eleve.organisation_id
6. **recitations_coran** - Filtrer via eleve.organisation_id
7. **deductions_points** - Filtrer via eleve.organisation_id
8. **justifications** - Filtrer via eleve.organisation_id
9. **prises_en_charge** - Filtrer via eleve.organisation_id
10. **sessions_cours** - Filtrer via classe.organisation_id
11. **affectations_profs_classes** - Filtrer via classe.organisation_id

## Règles de séparation des données

### Principe fondamental

**Séparation totale** : Un utilisateur d'une organisation ne peut **JAMAIS** voir/modifier les données d'une autre organisation.

### Par rôle utilisateur

#### 1. SuperAdmin (role = 'admin_system')

**Peut voir/modifier :**
- ✅ Comptes (admins, profs, parents) de **son organisation uniquement**
- ✅ Élèves de **son organisation uniquement**
- ✅ Classes de **son organisation uniquement**
- ✅ Inscriptions de **son organisation uniquement**
- ✅ Présences des élèves de **son organisation**
- ✅ Comportement des élèves de **son organisation**
- ✅ Tous les paramètres liés à **son organisation**

**Ne peut PAS voir :**
- ❌ Aucune donnée de l'autre organisation

**Exception :**
- Si `organisation_id IS NULL` → accès à **toutes** les organisations (réservé au compte master)

#### 2. Admin (role = 'admin')

**Peut voir/modifier :**
- ✅ Élèves de **son organisation**
- ✅ Inscriptions de **son organisation**
- ✅ Classes de **son organisation**
- ✅ Professeurs de **son organisation**
- ✅ Parents de **son organisation**
- ✅ Présences de **son organisation**
- ✅ Comportement de **son organisation**

**Ne peut PAS :**
- ❌ Créer/modifier des comptes utilisateurs (réservé aux SuperAdmins)
- ❌ Voir les données de l'autre organisation

#### 3. Professeur (role = 'professeur')

**Peut voir/modifier :**
- ✅ **SES** classes (via affectations_profs_classes)
- ✅ Élèves de **ses classes** (même organisation)
- ✅ Présences de **ses élèves**
- ✅ Récitations de **ses élèves**
- ✅ Comportement de **ses élèves**

**Ne peut PAS :**
- ❌ Voir les classes d'autres professeurs (même organisation)
- ❌ Voir les données de l'autre organisation

#### 4. Parent (role = 'parent')

**Peut voir :**
- ✅ **SES** enfants uniquement (via table parent_eleves)
- ✅ Présences de **ses enfants**
- ✅ Comportement de **ses enfants**
- ✅ Récitations de **ses enfants**
- ✅ Justifications de **ses enfants**

**Peut créer :**
- ✅ Justifications pour **ses enfants**

**Ne peut PAS :**
- ❌ Voir les autres élèves (même de son organisation)
- ❌ Voir les données de l'autre organisation

### Exemples concrets

#### Exemple 1 : Inscription Arabe

1. Un parent remplit le formulaire public avec `formule_inscription = "Arabe"`
2. Le trigger `auto_assign_organisation` détecte "Arabe" → assigne `organisation_id = c04b820b...` (Filière Arabe)
3. L'inscription apparaît **uniquement** dans le dashboard du SuperAdmin Arabe
4. Le SuperAdmin Qoran (Oumar Ka) **ne voit pas** cette inscription

#### Exemple 2 : Inscription Qoran Enfant

1. Parent choisit `formule_inscription = "Coran Enfant"`
2. Trigger → assigne `organisation_id = d36e21b3...` (Filière Qoran)
3. L'inscription apparaît **uniquement** pour SuperAdmin Qoran (Oumar Ka)
4. Le SuperAdmin Arabe **ne la voit pas**

#### Exemple 3 : Création d'un Admin

1. SuperAdmin Qoran (Oumar Ka) crée un nouveau compte admin
2. Le système assigne automatiquement `organisation_id = d36e21b3...` (même org que le créateur)
3. Ce nouvel admin ne voit **QUE** les données de la Filière Qoran
4. Il ne peut **JAMAIS** accéder aux données de la Filière Arabe

#### Exemple 4 : Professeur multi-classes

1. SuperAdmin Arabe crée un professeur
2. Professeur assigné à l'organisation Arabe
3. Ce professeur est affecté à 3 classes d'arabe
4. Il voit **uniquement** ses 3 classes et leurs élèves
5. Il ne voit **RIEN** de la Filière Qoran

## Modifications nécessaires

### 1. Code côté serveur (Server Actions)

#### Fichier : `/src/lib/actions/admin-system.ts`

**Fonctions à modifier :**

✅ **FAIT** : `getAllAccounts()` - Filtrer par organisation_id du SuperAdmin
⏳ **TODO** : `createAccount()` - Assigner organisation_id au nouveau compte
⏳ **TODO** : Toutes les autres fonctions CRUD

#### Fichier : `/src/lib/actions/eleves.ts` (à créer/modifier)

⏳ **TODO** : Filtrer tous les SELECT par organisation_id

#### Fichier : `/src/lib/actions/classes.ts`

⏳ **TODO** : Filtrer tous les SELECT par organisation_id

#### Fichier : `/src/lib/actions/inscriptions.ts`

⏳ **TODO** : Filtrer tous les SELECT par organisation_id

#### Fichier : `/src/lib/actions/presences.ts`

⏳ **TODO** : Filtrer via JOIN avec eleves.organisation_id

#### Fichier : `/src/lib/actions/comportement.ts`

⏳ **TODO** : Filtrer via JOIN avec eleves.organisation_id

### 2. API Routes

#### Fichier : `/src/app/api/admin-system/create-user/route.ts`

⏳ **EN COURS** : Assigner organisation_id lors de la création :
- Récupérer organisation_id du SuperAdmin connecté
- L'assigner au nouveau professeur_accounts
- L'assigner au nouveau professeur (si applicable)

#### Fichier : `/src/app/api/admin-system/update-roles/route.ts`

✅ **OK** : Déjà compatible (modifie seulement les comptes visibles)

#### Fichier : `/src/app/api/admin-system/update-professeur/route.ts`

✅ **OK** : Utilise service role mais opère sur comptes déjà filtrés

#### Autres API routes à vérifier :
- `/api/admin-system/update-email/route.ts`
- `/api/admin-system/toggle-status/route.ts`
- `/api/attendance/*`
- `/api/justification/*`
- `/api/admin/*`

### 3. Composants UI

**Aucune modification UI nécessaire** - Les interfaces restent identiques, seules les données affichées changent selon l'organisation.

### 4. Migrations à créer

#### Migration : Ajouter organisation_id aux tables manquantes

```sql
-- Tables de suivi
ALTER TABLE presences ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);
ALTER TABLE recitations_coran ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);
ALTER TABLE deductions_points ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);
ALTER TABLE solde_points_eleves ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);
ALTER TABLE punitions ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);
ALTER TABLE justifications ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);
ALTER TABLE prises_en_charge ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);

-- Tables de gestion
ALTER TABLE affectations_profs_classes ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);
ALTER TABLE sessions_cours ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);
ALTER TABLE parent_eleves ADD COLUMN IF NOT EXISTS organisation_id UUID REFERENCES organisations(id);

-- Triggers pour auto-assignation via eleve_id
CREATE OR REPLACE FUNCTION auto_assign_org_from_eleve()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.organisation_id IS NULL AND NEW.eleve_id IS NOT NULL THEN
    SELECT organisation_id INTO NEW.organisation_id
    FROM eleves WHERE id = NEW.eleve_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Appliquer sur toutes les tables avec eleve_id
CREATE TRIGGER trigger_auto_org_presences
  BEFORE INSERT OR UPDATE ON presences
  FOR EACH ROW EXECUTE FUNCTION auto_assign_org_from_eleve();

-- ... (répéter pour chaque table)
```

#### Migration : Politiques RLS complètes

Pour chaque table, créer des politiques qui :
1. Permettent à l'utilisateur de voir ses propres données
2. Filtrent par organisation_id pour les admins/superadmins
3. Filtrent par affectation pour les professeurs
4. Filtrent par parent_eleves pour les parents

### 5. Tests à effectuer

#### Test 1 : Séparation des inscriptions
1. Se connecter en SuperAdmin Arabe
2. Vérifier que seules les inscriptions "Arabe" sont visibles
3. Se connecter en SuperAdmin Qoran
4. Vérifier que seules les inscriptions Qoran (enfant/homme/femme) sont visibles

#### Test 2 : Création de compte
1. SuperAdmin Arabe crée un admin
2. Se connecter avec ce nouvel admin
3. Vérifier qu'il ne voit que les données Arabe

#### Test 3 : Professeur
1. SuperAdmin Qoran crée un professeur
2. Connecter ce professeur
3. Vérifier qu'il ne voit que ses classes Qoran

#### Test 4 : Parent
1. Parent avec enfant en Arabe se connecte
2. Vérifier qu'il voit son enfant
3. Vérifier qu'il ne voit aucun élève Qoran

## Plan de migration des données existantes

### Étape 1 : Identifier les données sans organisation

```sql
SELECT COUNT(*) FROM eleves WHERE organisation_id IS NULL;
SELECT COUNT(*) FROM classes WHERE organisation_id IS NULL;
SELECT COUNT(*) FROM professeur_accounts WHERE organisation_id IS NULL AND role != 'admin_system';
```

### Étape 2 : Assigner manuellement si nécessaire

```sql
-- Exemple : Assigner tous les élèves orphelins à Qoran
UPDATE eleves
SET organisation_id = 'd36e21b3-e474-4af2-91ae-91ec73468796'
WHERE organisation_id IS NULL;
```

### Étape 3 : Propagation en cascade

Une fois les élèves assignés, propager leur organisation_id aux tables liées :

```sql
-- Mettre à jour les présences selon l'élève
UPDATE presences p
SET organisation_id = e.organisation_id
FROM eleves e
WHERE p.eleve_id = e.id AND p.organisation_id IS NULL;

-- Mettre à jour les récitations selon l'élève
UPDATE recitations_coran r
SET organisation_id = e.organisation_id
FROM eleves e
WHERE r.eleve_id = e.id AND r.organisation_id IS NULL;

-- ... (répéter pour chaque table)
```

## Sécurité et contraintes

### Contraintes importantes

1. **Un compte ne peut changer d'organisation** - Une fois assigné, un compte reste dans son organisation
2. **Les SuperAdmins ne peuvent pas être modifiés** - Sauf par un compte master (organisation_id = NULL)
3. **Les élèves ne peuvent pas être transférés** - Entre organisations
4. **Les classes sont strictement séparées** - Pas de classe multi-organisation

### Validation des données

Avant toute opération d'écriture, vérifier :
- L'utilisateur appartient à la même organisation que les données qu'il modifie
- Les relations (prof → classe, parent → élève) respectent l'organisation
- Aucune fuite de données entre organisations

### Logs d'audit

Créer une table pour tracer :
- Qui a accédé à quelles données
- Détection de tentatives d'accès cross-organisation
- Modifications des organisation_id (ne devrait jamais arriver)

```sql
CREATE TABLE audit_organisation_access (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  user_organisation_id UUID,
  target_table TEXT,
  target_organisation_id UUID,
  action TEXT,
  is_cross_org BOOLEAN,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

## Résumé des fichiers modifiés

### ✅ Complété

1. `/supabase/migrations/20251205000000_add_multi_organisation.sql` - Migration principale
2. `/src/lib/actions/admin-system.ts` - Fonction getAllAccounts() filtrée
3. `/src/app/admin-system/layout.tsx` - Vérification multi-rôles compatible

### ⏳ En cours

1. `/src/app/api/admin-system/create-user/route.ts` - Assigner organisation_id

### 📋 À faire

1. Toutes les autres fonctions dans `/src/lib/actions/*`
2. Ajouter organisation_id aux tables manquantes
3. Créer les politiques RLS pour toutes les tables
4. Tester exhaustivement la séparation

## Points d'attention critiques

⚠️ **CRITIQUE 1** : Les RLS policies doivent être testées rigoureusement
⚠️ **CRITIQUE 2** : Aucune requête ne doit bypasser le filtre organisation_id
⚠️ **CRITIQUE 3** : Les service_role operations doivent respecter l'organisation
⚠️ **CRITIQUE 4** : Les inscriptions publiques doivent s'auto-assigner correctement

## Prochaines étapes

1. ✅ Terminer modification de `/api/admin-system/create-user/route.ts`
2. Modifier toutes les fonctions dans `/lib/actions/admin-system.ts`
3. Créer migration pour ajouter organisation_id aux tables manquantes
4. Créer politiques RLS complètes pour toutes les tables
5. Modifier les Server Actions pour filtrer par organisation
6. Tester exhaustivement chaque rôle dans chaque organisation
7. Documenter les cas limites et exceptions
