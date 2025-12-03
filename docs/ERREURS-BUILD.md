# 🔧 ERREURS DE BUILD À CORRIGER

**Date de détection:** 3 décembre 2025
**Contexte:** Erreurs détectées lors de la vérification du build après implémentation de la Tâche 15

---

## 📝 Liste des erreurs

### 1. Composant UI Alert manquant

**Erreur:**
```
Module not found: Can't resolve '@/components/ui/alert'
```

**Fichiers affectés:**
- `src/app/admin/cycle-scolaire/page.tsx` (ligne 12)
- `src/app/parent/prises-en-charge/enfants-pris-en-charge-list.tsx` (ligne 8)
- `src/app/parent/prises-en-charge/page.tsx` (ligne 7)

**Cause:** Le composant `alert` de ShadCN UI n'a pas été installé

**Solution:**
- Installer le composant Alert avec `npx shadcn@latest add alert`
- Vérifier que tous les imports sont corrects

---

### 2. Fonctions non-async dans cycle-scolaire.ts

**Erreur:**
```
Server Actions must be async functions.
```

**Fichiers affectés:**
- `src/lib/actions/cycle-scolaire.ts:339` - fonction `isPeriodeReinscription()`
- `src/lib/actions/cycle-scolaire.ts:348` - fonction `isFinCycle()`

**Cause:** Ces fonctions sont exportées depuis un fichier marqué `'use server'` mais ne sont pas déclarées comme `async`, ce qui est requis pour les Server Actions dans Next.js

**Solutions possibles:**
1. **Option A (Recommandée):** Déplacer ces fonctions utilitaires dans un fichier séparé non-marqué `'use server'` (par exemple `src/lib/utils/cycle-scolaire-helpers.ts`)
2. **Option B:** Les rendre `async` même si elles ne font pas d'opérations asynchrones

---

## 📊 Statistiques

| Type d'erreur | Nombre de fichiers | Priorité |
|---------------|-------------------|----------|
| Composant manquant | 3 | 🔴 Haute |
| Fonctions non-async | 1 (2 fonctions) | 🔴 Haute |
| **TOTAL** | **4 fichiers** | |

---

## ✅ Plan d'action

1. **Corriger composant Alert** (estimation: 5 min)
   - Installer `npx shadcn@latest add alert`
   - Vérifier que les 3 fichiers compilent

2. **Corriger fonctions non-async** (estimation: 10 min)
   - Créer fichier `src/lib/utils/cycle-scolaire-helpers.ts`
   - Déplacer `isPeriodeReinscription()` et `isFinCycle()`
   - Mettre à jour les imports dans les fichiers concernés
   - Vérifier la compilation

3. **Vérification finale**
   - Lancer `npm run build` pour confirmer qu'il n'y a plus d'erreurs
   - Tester les fonctionnalités affectées

---

## ✅ Erreurs corrigées

### 1. Composant Alert manquant - ✅ **CORRIGÉ**
- Composant installé avec `npx shadcn@latest add alert`
- Fichier créé: `src/components/ui/alert.tsx`

### 2. Fonctions non-async - ✅ **CORRIGÉ**
- Fichier créé: `src/lib/utils/cycle-scolaire-helpers.ts`
- Fonctions `isPeriodeReinscription()` et `isFinCycle()` déplacées
- Imports mis à jour dans:
  - `src/app/admin/eleves/[id]/eleve-reinscription-toggle.tsx`
  - `src/app/admin/cycle-scolaire/page.tsx`

### 3. Composant Tabs manquant - ✅ **CORRIGÉ**
- Composant installé avec `npx shadcn@latest add tabs`
- Fichier créé: `src/components/ui/tabs.tsx`

### 4. Package Sonner manquant - ✅ **CORRIGÉ**
- Package installé avec `npm install sonner`

---

## ⚠️ Erreurs restantes (non critiques pour développement)

### Types TypeScript manquants pour les nouveaux champs

**Erreur:**
```
Property 'reinscrit_annee_suivante' does not exist on type 'Eleve'
Property 'statut_eleve' does not exist on type 'Eleve'
```

**Fichiers affectés:**
- `src/app/admin/eleves/[id]/page.tsx` (ligne 177-178)

**Cause:** Les champs `reinscrit_annee_suivante` et `statut_eleve` ont été ajoutés dans les migrations de la base de données mais les types TypeScript dans `src/types/database.types.ts` n'ont pas été régénérés depuis Supabase.

**Solution recommandée:**
1. Démarrer Docker Desktop
2. Exécuter `npx supabase start` (si projet local)
3. Exécuter `npx supabase gen types typescript --local > src/types/database.types.ts`
   OU
   Exécuter `npx supabase gen types typescript --project-id <PROJECT_ID> > src/types/database.types.ts` (si projet cloud)

**Workaround temporaire:**
Ajouter les champs manuellement dans le type `eleves` dans `src/types/database.types.ts`:
```typescript
eleves: {
  // ... autres champs
  reinscrit_annee_suivante: boolean | null;
  statut_eleve: "actif" | "ancien_eleve" | null;
}
```

**Note:** Cette erreur n'empêche pas le développement en mode dev (`npm run dev`), seulement le build de production.

---

**Dernière mise à jour:** 3 décembre 2025
