# Récapitulatif - Implémentation Système Devoirs

**Date:** 28 décembre 2025
**Projet:** Gestion École Omar (ecole-management)
**ID Projet Supabase:** `mxhvcgxzjrophndsklmb`

---

## ✅ Fonctionnalités Implémentées

### 1. Système de Devoirs Complet

**Tables créées:**
- `devoirs` - Stocke les devoirs avec titre, description, note, deadline
- `devoirs_vus` - Tracking de lecture par parent/élève

**Migrations appliquées:**
- `20251227_create_devoirs_system.sql` - Création tables + RLS
- `20251228_simplify_rls_eleves.sql` - RLS simplifiées pour élèves

**Fonctionnalités:**
- ✅ Admin peut créer devoirs pour classe OU élève individuel
- ✅ Prof peut créer devoirs pour classe OU élève individuel (seulement ses classes)
- ✅ Deadline optionnelle
- ✅ Note optionnelle (modifiable après création)
- ✅ Assignation: soit classe entière, soit élève individuel (mutuellement exclusif)
- ✅ Tracking "vu" individuel par élève/parent
- ✅ Admin/Prof peuvent voir qui a vu et qui n'a pas vu

**Pages créées:**
- `/admin/devoirs` - CRUD complet pour admin
- `/prof/devoirs` - CRUD pour prof (seulement ses devoirs)
- `/parent/devoirs` - Consultation + marquage "vu"

**Composants créés:**
- `src/components/devoirs/devoir-form.tsx` - Formulaire création/édition
- `src/components/devoirs/devoirs-list.tsx` - Liste pour admin/prof
- `src/components/devoirs/devoirs-parent-list.tsx` - Liste pour parents
- `src/components/devoirs/devoir-statuts-vus.tsx` - Dialog tracking "vu"

**Actions serveur:**
- `src/lib/actions/devoirs.ts` - CRUD complet
  - `createDevoir()`
  - `updateDevoir()`
  - `deleteDevoir()`
  - `getDevoirs()` - Pour admin/prof
  - `getDevoirsForParent()` - Pour parents
  - `marquerDevoirVu()` - Parent marque comme vu
  - `getDevoirStatutsVus()` - Voir qui a vu

**Validation:**
- `src/lib/validations/devoir.ts` - Schémas Zod

**Sidebar:**
- Lien "Devoirs" ajouté dans admin-sidebar, prof-sidebar, parent-sidebar

---

## 🔧 Problèmes Résolus

### 1. Assurance Obligatoire (Inscription)
**Problème:** L'assurance était marquée "obligatoire" mais ne l'était pas vraiment.

**Solution:**
- Modifié `src/lib/validations/eleve.ts` ligne 88-90
- Ajouté validation front dans `inscription-wizard-shared.tsx` ligne 84-88
- Assurance maintenant VRAIMENT obligatoire

---

### 2. RLS Élèves - Admin/Prof

**Problème initial:** Fonction `is_admin_or_admin_system()` inexistante, RLS cassées.

**Solution finale (20251228_simplify_rls_eleves.sql):**

```sql
-- Admin voit TOUS les élèves de son organisation
CREATE POLICY "Admin voit tous les eleves de son org"
  ON eleves FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM professeur_accounts pa
      WHERE pa.user_id = auth.uid()
        AND (pa.active_role = 'admin' OR pa.role = 'admin')
        AND pa.organisation_id = eleves.organisation_id
    )
  );

-- Prof voit UNIQUEMENT les élèves de ses classes
CREATE POLICY "Prof voit ses eleves"
  ON eleves FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM affectations_profs_classes apc
      INNER JOIN professeur_accounts pa ON pa.professeur_id = apc.professeur_id
      WHERE pa.user_id = auth.uid()
        AND (pa.active_role = 'professeur' OR pa.role = 'professeur')
        AND apc.classe_id = eleves.classe_id
        AND apc.organisation_id = eleves.organisation_id
        AND apc.actif = true
    )
  );

-- Parent voit ses enfants
CREATE POLICY "Parent voit ses enfants"
  ON eleves FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM parent_eleves pe
      INNER JOIN professeur_accounts pa ON pa.id = pe.parent_account_id
      WHERE pa.user_id = auth.uid()
        AND pa.role = 'parent'
        AND pe.eleve_id = eleves.id
        AND pe.actif = true
    )
  );
```

**Tables concernées:**
- `professeur_accounts` - Comptes admin/prof/parent avec rôles
- `affectations_profs_classes` - Affectations prof → classe
- `parent_eleves` - Relations parent → enfant
- `eleves` - Table des élèves

**Logique:**
- **Admin:** `professeur_accounts.role = 'admin'` → voit TOUT dans son organisation
- **Prof:** Via `affectations_profs_classes` → voit seulement élèves de ses classes
- **Parent:** Via `parent_eleves` → voit seulement ses enfants

---

### 3. Combobox avec Recherche

**Problème:** Select dans Dialog ne s'ouvrait pas, pas de recherche.

**Solution:**
- Créé composant `Combobox` avec recherche (`src/components/ui/combobox.tsx`)
- Créé composants UI manquants:
  - `src/components/ui/command.tsx`
  - `src/components/ui/popover.tsx`
- Installé dépendances: `cmdk @radix-ui/react-popover @radix-ui/react-icons`
- Remplacé Select par Combobox dans `devoir-form.tsx`

**Fonctionnalités:**
- ✅ Recherche par nom/prénom pour élèves
- ✅ Recherche par nom pour classes
- ✅ Fonctionne dans Dialog (utilise Portal)

---

## ⚠️ Problème En Cours (Non Critique)

### Transparence/Lisibilité Combobox

**Symptôme:** Texte des options (Groupe 2, Groupe 3, etc.) apparaît en gris clair, difficile à lire.

**Tentatives:**
- ✅ Ajouté `backgroundColor: white` inline
- ✅ Ajouté `color: #000000` inline
- ✅ Ajouté classes Tailwind `text-black font-semibold`
- ❌ Toujours gris clair (problème CSS override)

**État:** Non résolu, mais **pas prioritaire** selon l'utilisateur.

**Prochaine solution possible:**
- Ajouter un fichier CSS global avec `!important`
- Ou inspecter le DOM pour trouver quel style override

---

## 📋 Prochaines Étapes

### Priorité 1: Vérifier RLS Élèves
**Action requise:** Tester que les RLS fonctionnent correctement:

1. **Test Admin:**
   - Se connecter en tant qu'admin
   - Aller sur `/admin/devoirs` → Nouveau devoir → Assigner à un élève
   - Vérifier que TOUS les élèves de l'organisation s'affichent
   - Console: "Élèves récupérés: X" doit montrer le total

2. **Test Prof:**
   - Se connecter en tant que prof
   - Aller sur `/prof/devoirs` → Nouveau devoir → Assigner à un élève
   - Vérifier que SEULEMENT les élèves de ses classes s'affichent
   - Console: "Élèves récupérés (prof): X" doit montrer ses élèves uniquement

**Debug SQL si problème:**
```sql
-- Vérifier le compte actuel
SELECT
  pa.user_id,
  pa.role,
  pa.active_role,
  pa.organisation_id
FROM professeur_accounts pa
WHERE pa.user_id = auth.uid();

-- Compter élèves visibles (avec RLS)
SELECT COUNT(*) FROM eleves WHERE actif = true;

-- Pour prof: vérifier affectations
SELECT
  apc.classe_id,
  c.nom as classe_nom,
  COUNT(e.id) as nb_eleves
FROM affectations_profs_classes apc
INNER JOIN professeur_accounts pa ON pa.professeur_id = apc.professeur_id
INNER JOIN classes c ON c.id = apc.classe_id
LEFT JOIN eleves e ON e.classe_id = apc.classe_id AND e.actif = true
WHERE pa.user_id = auth.uid()
  AND apc.actif = true
GROUP BY apc.classe_id, c.nom;
```

---

## 📁 Fichiers Modifiés/Créés

### Migrations
- `supabase/migrations/20251227_create_devoirs_system.sql`
- `supabase/migrations/20251227_add_whatsapp_preferences.sql` (WhatsApp)
- `supabase/migrations/20251228_fix_prof_eleves_policy.sql` (abandonné - remplacé)
- `supabase/migrations/20251228_simplify_rls_eleves.sql` ✅ ACTUEL

### Validations
- `src/lib/validations/devoir.ts` - Nouveau
- `src/lib/validations/eleve.ts` - Modifié (assurance obligatoire)

### Actions
- `src/lib/actions/devoirs.ts` - Nouveau
- `src/lib/actions/inscriptions.ts` - Modifié (WhatsApp fields ligne 354-356)

### Composants Devoirs
- `src/components/devoirs/devoir-form.tsx` - Nouveau
- `src/components/devoirs/devoirs-list.tsx` - Nouveau
- `src/components/devoirs/devoirs-parent-list.tsx` - Nouveau
- `src/components/devoirs/devoir-statuts-vus.tsx` - Nouveau

### Composants UI
- `src/components/ui/combobox.tsx` - Nouveau
- `src/components/ui/command.tsx` - Nouveau
- `src/components/ui/popover.tsx` - Nouveau

### Pages
- `src/app/admin/devoirs/page.tsx` - Nouveau
- `src/app/prof/devoirs/page.tsx` - Nouveau
- `src/app/parent/devoirs/page.tsx` - Nouveau

### Sidebars
- `src/app/admin/admin-sidebar.tsx` - Ajouté lien Devoirs ligne 69
- `src/app/prof/prof-sidebar.tsx` - Ajouté lien Devoirs ligne 50
- `src/app/parent/parent-sidebar.tsx` - Ajouté lien Devoirs ligne 45

### Inscription (WhatsApp + Assurance)
- `src/components/shared/inscription-wizard-shared.tsx` - WhatsApp + assurance obligatoire
- `src/app/inscription/enfant/inscription-wizard-enfant.tsx` - WhatsApp fields
- `src/app/admin/inscriptions/[id]/page.tsx` - Affichage WhatsApp ligne 228-249
- `src/app/admin/eleves/[id]/eleve-editable-fields.tsx` - Affichage WhatsApp ligne 101-122

---

## 🔑 Points Importants

### Structure des Données Devoirs

```typescript
// Table devoirs
{
  id: UUID,
  organisation_id: UUID,
  titre: string,
  description: string | null,
  note: string | null,
  deadline: timestamp | null,

  // Assignation (mutuellement exclusif)
  eleve_id: UUID | null,
  classe_id: UUID | null,

  created_by: UUID (user_id),
  created_at: timestamp,
  updated_at: timestamp
}

// Contrainte CHECK
(eleve_id IS NOT NULL AND classe_id IS NULL) OR
(eleve_id IS NULL AND classe_id IS NOT NULL)
```

### RLS Policies Devoirs

```sql
-- Admin: voit tous les devoirs de son org
-- Prof: voit seulement ses propres devoirs (created_by = auth.uid())
-- Parent: voit devoirs de ses enfants (via parent_eleves)
```

---

## 📝 Notes Techniques

1. **MCP Supabase timeout:** Certaines migrations doivent être exécutées manuellement via SQL Editor
2. **Types TypeScript:** Régénérer après chaque migration avec:
   ```bash
   npx supabase gen types typescript --project-id mxhvcgxzjrophndsklmb > src/types/database.types.ts
   ```

3. **Console logs ajoutés** pour debug:
   - Admin: "Élèves récupérés: X"
   - Prof: "Élèves récupérés (prof): X"
   - Combobox: "Combobox options: X items"

---

## ✅ Checklist Validation

- [x] Migration devoirs appliquée
- [x] Migration RLS élèves appliquée
- [x] Pages admin/prof/parent créées
- [x] Liens sidebar ajoutés
- [x] Assurance obligatoire
- [ ] **Test RLS admin (voit TOUS les élèves)** ⚠️ À VÉRIFIER
- [ ] **Test RLS prof (voit SES élèves)** ⚠️ À VÉRIFIER
- [ ] Fix style Combobox (non prioritaire)

---

**Fin du récapitulatif**
