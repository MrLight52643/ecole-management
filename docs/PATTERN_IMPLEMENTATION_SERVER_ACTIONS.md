# Pattern d'Implémentation - Server Actions Multi-Organisation

## 📖 Guide de Référence pour Développeurs

Ce document détaille le pattern exact à appliquer pour modifier les Server Actions afin de supporter le système multi-organisation.

---

## 🎯 Objectif

Ajouter le filtrage par `organisation_id` dans toutes les fonctions Server Actions pour renforcer la sécurité (en complément des RLS policies).

---

## 📦 Import Requis

Dans chaque fichier d'action, ajouter :

```typescript
import { getCurrentUserOrganisationId, isAdminOrAdminSystem } from '@/lib/helpers/organisation'
```

---

## 🔍 Pattern 1 : Fonctions de Lecture (SELECT)

### Template Général

```typescript
export async function getFonctionName(): Promise<ActionResult<Type[]>> {
  try {
    const supabase = await createClient()

    // 1. Récupérer l'organisation de l'utilisateur connecté
    const orgId = await getCurrentUserOrganisationId()

    // 2. Construire la requête de base
    let query = supabase
      .from('table_name')
      .select('...')
      .order('created_at', { ascending: false })

    // 3. Appliquer le filtre organisation si l'utilisateur en a une
    if (orgId !== undefined && orgId !== null) {
      query = query.eq('organisation_id', orgId)
    }

    // 4. Exécuter la requête
    const { data, error } = await query

    if (error) {
      return { success: false, error: error.message }
    }

    return { success: true, data: data as Type[] }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    }
  }
}
```

### Exemple Concret : `getEleves()`

```typescript
export async function getEleves(): Promise<ActionResult<Eleve[]>> {
  try {
    const supabase = await createClient()
    const orgId = await getCurrentUserOrganisationId()

    let query = supabase
      .from('eleves')
      .select(`
        *,
        classe:classes(id, nom, niveau)
      `)
      .eq('actif', true)
      .order('nom', { ascending: true })

    if (orgId !== undefined && orgId !== null) {
      query = query.eq('organisation_id', orgId)
    }

    const { data, error } = await query

    if (error) {
      return { success: false, error: error.message }
    }

    return { success: true, data: data as Eleve[] }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des élèves',
    }
  }
}
```

### Exemple Concret : `getEleveById()`

```typescript
export async function getEleveById(id: string): Promise<ActionResult<Eleve>> {
  try {
    const supabase = await createClient()
    const orgId = await getCurrentUserOrganisationId()

    let query = supabase
      .from('eleves')
      .select(`
        *,
        classe:classes(id, nom, niveau)
      `)
      .eq('id', id)

    if (orgId !== undefined && orgId !== null) {
      query = query.eq('organisation_id', orgId)
    }

    const { data, error } = await query.single()

    if (error) {
      return { success: false, error: error.message }
    }

    if (!data) {
      return { success: false, error: 'Élève non trouvé ou accès refusé' }
    }

    return { success: true, data: data as Eleve }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération de l\'élève',
    }
  }
}
```

---

## ✏️ Pattern 2 : Fonctions de Création (INSERT)

### Template Général

```typescript
export async function createFonction(formData: FormData): Promise<ActionResult<Type>> {
  try {
    const supabase = await createClient()

    // 1. Récupérer l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId()

    // 2. Préparer les données avec organisation_id
    const insertData = {
      ...formData,
      organisation_id: orgId, // Auto-assigner l'organisation
    }

    // 3. Insérer
    const { data, error } = await supabase
      .from('table_name')
      .insert(insertData)
      .select()
      .single()

    if (error) {
      return { success: false, error: error.message }
    }

    revalidatePath('/chemin/page')
    return { success: true, data: data as Type }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la création',
    }
  }
}
```

### Exemple Concret : `createEleve()`

```typescript
export async function createEleve(formData: EleveFormData): Promise<ActionResult<Eleve>> {
  try {
    const validatedData = eleveSchema.parse(formData)
    const supabase = await createClient()
    const orgId = await getCurrentUserOrganisationId()

    const insertData: TablesInsert<'eleves'> = {
      ...validatedData,
      organisation_id: orgId, // Auto-assigner l'organisation du créateur
      actif: true,
      created_at: new Date().toISOString(),
    }

    const { data, error } = await supabase
      .from('eleves')
      .insert(insertData)
      .select()
      .single()

    if (error) {
      return { success: false, error: error.message }
    }

    revalidatePath('/admin/students')
    return { success: true, data: data as Eleve }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la création de l\'élève',
    }
  }
}
```

---

## 🔄 Pattern 3 : Fonctions de Mise à Jour (UPDATE)

### Template Général

```typescript
export async function updateFonction(
  id: string,
  formData: FormData
): Promise<ActionResult> {
  try {
    const supabase = await createClient()
    const orgId = await getCurrentUserOrganisationId()

    // 1. Vérifier que l'entité appartient à la même organisation
    const { data: entity } = await supabase
      .from('table_name')
      .select('organisation_id')
      .eq('id', id)
      .single()

    if (orgId && entity?.organisation_id !== orgId) {
      return {
        success: false,
        error: 'Impossible de modifier une entité d\'une autre organisation'
      }
    }

    // 2. Mettre à jour
    const { error } = await supabase
      .from('table_name')
      .update(formData)
      .eq('id', id)

    if (error) {
      return { success: false, error: error.message }
    }

    revalidatePath('/chemin/page')
    return { success: true }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la mise à jour',
    }
  }
}
```

### Exemple Concret : `updateEleve()`

```typescript
export async function updateEleve(
  id: string,
  formData: EleveFormData
): Promise<ActionResult> {
  try {
    const validatedData = eleveSchema.parse(formData)
    const supabase = await createClient()
    const orgId = await getCurrentUserOrganisationId()

    // Vérifier que l'élève appartient à la même organisation
    const { data: eleve } = await supabase
      .from('eleves')
      .select('organisation_id')
      .eq('id', id)
      .single()

    if (orgId && eleve?.organisation_id !== orgId) {
      return {
        success: false,
        error: 'Impossible de modifier un élève d\'une autre organisation'
      }
    }

    // Mettre à jour
    const { error } = await supabase
      .from('eleves')
      .update({
        ...validatedData,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)

    if (error) {
      return { success: false, error: error.message }
    }

    revalidatePath('/admin/students')
    return { success: true }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la mise à jour de l\'élève',
    }
  }
}
```

---

## 🗑️ Pattern 4 : Fonctions de Suppression (DELETE)

### Template Général

```typescript
export async function deleteFonction(id: string): Promise<ActionResult> {
  try {
    const supabase = await createClient()
    const orgId = await getCurrentUserOrganisationId()

    // 1. Vérifier que l'entité appartient à la même organisation
    const { data: entity } = await supabase
      .from('table_name')
      .select('organisation_id')
      .eq('id', id)
      .single()

    if (orgId && entity?.organisation_id !== orgId) {
      return {
        success: false,
        error: 'Impossible de supprimer une entité d\'une autre organisation'
      }
    }

    // 2. Supprimer
    const { error } = await supabase
      .from('table_name')
      .delete()
      .eq('id', id)

    if (error) {
      return { success: false, error: error.message }
    }

    revalidatePath('/chemin/page')
    return { success: true }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression',
    }
  }
}
```

### Exemple Concret : `deleteEleve()`

```typescript
export async function deleteEleve(id: string): Promise<ActionResult> {
  try {
    const supabase = await createClient()
    const orgId = await getCurrentUserOrganisationId()

    // Vérifier que l'élève appartient à la même organisation
    const { data: eleve } = await supabase
      .from('eleves')
      .select('organisation_id')
      .eq('id', id)
      .single()

    if (orgId && eleve?.organisation_id !== orgId) {
      return {
        success: false,
        error: 'Impossible de supprimer un élève d\'une autre organisation'
      }
    }

    // Soft delete (marquer comme inactif plutôt que supprimer)
    const { error } = await supabase
      .from('eleves')
      .update({ actif: false })
      .eq('id', id)

    if (error) {
      return { success: false, error: error.message }
    }

    revalidatePath('/admin/students')
    return { success: true, message: 'Élève désactivé avec succès' }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression de l\'élève',
    }
  }
}
```

---

## 🔐 Pattern 5 : Fonctions Admin (Vérification Rôle)

### Template avec Vérification Admin

```typescript
export async function adminFonction(data: FormData): Promise<ActionResult> {
  try {
    const supabase = await createClient()

    // 1. Vérifier que c'est un admin
    const isAdmin = await isAdminOrAdminSystem()
    if (!isAdmin) {
      return { success: false, error: 'Accès réservé aux administrateurs' }
    }

    // 2. Récupérer l'organisation
    const orgId = await getCurrentUserOrganisationId()

    // 3. Appliquer la logique avec filtre organisation
    let query = supabase.from('table_name').select('...')

    if (orgId !== undefined && orgId !== null) {
      query = query.eq('organisation_id', orgId)
    }

    const { data: result, error } = await query

    if (error) {
      return { success: false, error: error.message }
    }

    return { success: true, data: result }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur',
    }
  }
}
```

### Exemple Concret : `approveInscription()`

```typescript
export async function approveInscription(
  inscriptionId: string
): Promise<ActionResult> {
  try {
    const supabase = await createClient()

    // Vérifier que c'est un admin
    const isAdmin = await isAdminOrAdminSystem()
    if (!isAdmin) {
      return { success: false, error: 'Accès réservé aux administrateurs' }
    }

    // Récupérer l'organisation
    const orgId = await getCurrentUserOrganisationId()

    // Vérifier que l'inscription appartient à la même organisation
    const { data: inscription } = await supabase
      .from('inscriptions')
      .select('organisation_id, nom, prenom, formule_inscription')
      .eq('id', inscriptionId)
      .single()

    if (!inscription) {
      return { success: false, error: 'Inscription non trouvée' }
    }

    if (orgId && inscription.organisation_id !== orgId) {
      return {
        success: false,
        error: 'Impossible d\'approuver une inscription d\'une autre organisation'
      }
    }

    // Créer l'élève depuis l'inscription
    const { error: createError } = await supabase
      .from('eleves')
      .insert({
        nom: inscription.nom,
        prenom: inscription.prenom,
        formule_inscription: inscription.formule_inscription,
        organisation_id: inscription.organisation_id, // Propager l'organisation
        actif: true,
      })

    if (createError) {
      return { success: false, error: createError.message }
    }

    // Marquer l'inscription comme approuvée
    const { error: updateError } = await supabase
      .from('inscriptions')
      .update({ statut: 'approuvee' })
      .eq('id', inscriptionId)

    if (updateError) {
      return { success: false, error: updateError.message }
    }

    revalidatePath('/admin/inscriptions')
    return { success: true, message: 'Inscription approuvée avec succès' }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de l\'approbation',
    }
  }
}
```

---

## 🚫 Cas Particuliers : Quand NE PAS Filtrer

### 1. Fonctions Professeur (déjà filtrées par affectation)

```typescript
// ❌ PAS BESOIN de filtrer par organisation
export async function getMesClasses() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Les RLS filtrent déjà via affectations_profs_classes
  const { data } = await supabase
    .from('classes')
    .select(`
      *,
      affectations:affectations_profs_classes!inner(*)
    `)
    .eq('affectations.professeur_id', professorId)

  return { success: true, data }
}
```

### 2. Fonctions Parent (déjà filtrées par parent_eleves)

```typescript
// ❌ PAS BESOIN de filtrer par organisation
export async function getMesEnfants() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Les RLS filtrent déjà via parent_eleves
  const { data } = await supabase
    .from('eleves')
    .select(`
      *,
      parent_eleves!inner(*)
    `)
    .eq('parent_eleves.parent_user_id', user.id)

  return { success: true, data }
}
```

### 3. Fonctions Publiques (sans authentification)

```typescript
// ⚠️ CAS SPÉCIAL : Inscription publique
export async function createInscriptionPublique(data: FormData): Promise<ActionResult> {
  // Pas d'organisation récupérée car pas de user connecté
  // Le trigger auto_assign_organisation s'en charge via formule_inscription

  const supabase = await createClient()

  const { error } = await supabase
    .from('inscriptions')
    .insert({
      ...data,
      // organisation_id sera assigné automatiquement par le trigger
    })

  if (error) {
    return { success: false, error: error.message }
  }

  return { success: true, message: 'Inscription enregistrée' }
}
```

---

## 📊 Checklist d'Implémentation

Pour chaque fichier Server Action :

- [ ] Importer `getCurrentUserOrganisationId` et `isAdminOrAdminSystem`
- [ ] Identifier toutes les fonctions SELECT
- [ ] Ajouter le filtre `organisation_id` dans les SELECT
- [ ] Identifier toutes les fonctions INSERT
- [ ] Auto-assigner `organisation_id` dans les INSERT
- [ ] Identifier toutes les fonctions UPDATE
- [ ] Vérifier l'organisation dans les UPDATE
- [ ] Identifier toutes les fonctions DELETE
- [ ] Vérifier l'organisation dans les DELETE
- [ ] Tester chaque fonction modifiée
- [ ] Vérifier qu'aucune fuite cross-organisation n'est possible

---

## 🔍 Testing Pattern

Pour tester chaque fonction :

```typescript
// Test 1: SuperAdmin Qoran ne doit voir QUE Qoran
// - Se connecter avec oka26989@gmail.com
// - Appeler la fonction
// - Vérifier que tous les résultats ont organisation_id = Qoran

// Test 2: SuperAdmin Arabe ne doit voir QUE Arabe
// - Se connecter avec le SuperAdmin Arabe
// - Appeler la fonction
// - Vérifier que tous les résultats ont organisation_id = Arabe

// Test 3: Tentative cross-organisation doit échouer
// - SuperAdmin Qoran tente de modifier une entité Arabe
// - Doit retourner une erreur "autre organisation"
```

---

## 📝 Notes Importantes

1. **RLS First** : Les RLS policies sont la première ligne de défense. Ce pattern ajoute une couche de sécurité supplémentaire.

2. **Performance** : Filtrer dans le code évite des requêtes inutiles et améliore les performances.

3. **NULL Organisation** : Si `orgId === null`, c'est un super-admin avec accès à tout. Le filtre n'est pas appliqué.

4. **Undefined vs NULL** :
   - `undefined` = erreur (utilisateur non trouvé)
   - `null` = super-admin (accès total)
   - `string UUID` = organisation spécifique

5. **Revalidation** : Toujours appeler `revalidatePath()` après mutations pour actualiser le cache.

---

## 🎯 Résumé

Ce pattern garantit que :
- ✅ Chaque utilisateur ne voit que les données de son organisation
- ✅ Les créations sont auto-assignées à l'organisation du créateur
- ✅ Les modifications cross-organisation sont bloquées
- ✅ Les suppressions cross-organisation sont bloquées
- ✅ La sécurité est renforcée (RLS + code)
- ✅ Le code est cohérent et maintenable

---

**Auteur** : James (Dev Agent)
**Date** : 5 Décembre 2024
**Version** : 1.0
