# 📋 Récapitulatif - Implémentation Inscription Enfant vs Adulte

**Date:** 11 Décembre 2025
**Statut:** ✅ Implémentation à 75% complétée

---

## 🎯 Objectif du Projet

Permettre aux utilisateurs de choisir entre deux types d'inscriptions :
- **Inscription Enfant** : Formulaire avec informations tuteur légal
- **Inscription Adulte** : Formulaire adapté sans champs tuteur/famille

---

## ✅ CE QUI A ÉTÉ FAIT

### 1. **Base de Données** ✅ TERMINÉ

**Fichier:** `supabase/migrations/20251211_add_type_inscrit_to_inscriptions.sql`

```sql
ALTER TABLE inscriptions
ADD COLUMN IF NOT EXISTS type_inscrit VARCHAR(20) DEFAULT 'enfant'
CHECK (type_inscrit IN ('enfant', 'adulte'));
```

**Migration appliquée avec succès à la BDD Supabase.**

---

### 2. **Schéma de Validation Adulte** ✅ TERMINÉ

**Fichier:** `src/lib/validations/adulte.ts`

Nouveau schéma Zod pour valider les inscriptions adultes :
- ✅ Champs identité (nom, prénom, date_naissance, sexe)
- ✅ `telephone_principal` et `email` (obligatoires)
- ✅ `situation_personnelle` (Célibataire/Marié/Divorcé/Veuf)
- ✅ Formules adultes uniquement : Coran Homme, Coran Femme, Arabe Adulte
- ❌ **PAS DE** : nom_tuteur, prenom_tuteur, telephone_maman, nombre_freres_soeurs, autorisation_sortie

---

### 3. **Actions Serveur** ✅ TERMINÉ

**Fichier:** `src/lib/actions/inscriptions.ts`

#### Nouvelle fonction `createInscriptionAdulte()`
- ✅ Mappe les champs adulte vers les champs BDD existants
- ✅ Définit `type_inscrit = 'adulte'`
- ✅ Envoie email de confirmation adapté
- ✅ Détermine automatiquement l'organisation (Arabe vs Qoran)

#### Modification fonction `createInscription()`
- ✅ Ajout de `type_inscrit: 'enfant'` pour différencier

---

### 4. **Interface Utilisateur - Pages** ✅ TERMINÉ

#### **Page de Choix** (`/inscription`)
**Fichier:** `src/app/inscription/page.tsx`

- ✅ Affiche 2 cartes : "Inscription Enfant" vs "Inscription Adulte"
- ✅ Boutons redirigeant vers `/inscription/enfant` ou `/inscription/adulte`
- ✅ Design cohérent avec logo et gradient

**Composant:** `src/app/inscription/choix-formule.tsx`
- ✅ Carte bleue pour enfants (icône Users)
- ✅ Carte verte pour adultes (icône User)

#### **Page Formulaire Enfant** (`/inscription/enfant`)
**Fichier:** `src/app/inscription/enfant/page.tsx`

- ✅ Header adapté : "Inscription Enfant"
- ✅ Bouton retour vers page de choix
- ✅ Utilise le wizard enfant

---

### 5. **Wizard Enfant** ✅ TERMINÉ

**Fichier:** `src/app/inscription/enfant/inscription-wizard-enfant.tsx`

**Modifications apportées:**
- ✅ Renommé `InscriptionWizard` → `InscriptionWizardEnfant`
- ✅ **Formules filtrées** : Ne montre que "Coran Enfant" et "Arabe Enfant"
- ✅ Conserve les 5 étapes :
  1. Identité de l'élève
  2. Tuteur légal
  3. Situation familiale
  4. Formule d'inscription
  5. Règlement intérieur

---

## ⚠️ CE QUI RESTE À FAIRE

### 6. **Wizard Adulte** ❌ À CRÉER

**Fichier à créer:** `src/app/inscription/adulte/inscription-wizard-adulte.tsx`

**Étapes nécessaires:**

#### Structure des étapes (4 au lieu de 5)
```javascript
const STEPS = [
  { id: 1, title: 'Identité', description: 'Vos informations personnelles' },
  { id: 2, title: 'Coordonnées', description: 'Vos coordonnées complètes' },
  { id: 3, title: 'Informations complémentaires', description: 'Situation et besoins' },
  { id: 4, title: 'Règlement intérieur', description: 'Acceptation obligatoire' },
];
```

#### Changements par rapport au wizard enfant :

**Imports:**
```typescript
import { adulteSchema, type AdulteFormData, adulteDefaultValues } from '@/lib/validations/adulte';
import { createInscriptionAdulte } from '@/lib/actions/inscriptions';
```

**useForm:**
```typescript
const form = useForm<AdulteFormData>({
  resolver: zodResolver(adulteSchema),
  defaultValues: adulteDefaultValues,
});
```

**Step 1 - Identité** (identique à enfant)
- Nom, Prénom, Date naissance, Lieu naissance, Sexe, Photo

**Step 2 - Coordonnées** (NOUVEAU)
```jsx
// RETIRER: nom_tuteur, prenom_tuteur, telephone_maman
// AJOUTER:
<Label htmlFor="telephone_principal">Téléphone principal *</Label>
<Input id="telephone_principal" {...register('telephone_principal')} />

<Label htmlFor="email">Email *</Label>
<Input id="email" type="email" {...register('email')} />

// GARDER: adresse, code_postal, ville
```

**Step 3 - Informations complémentaires** (MODIFIÉ)
```jsx
// RETIRER: nombre_freres_soeurs, autorisation_sortie

// MODIFIER situation_parents vers situation_personnelle:
<Label htmlFor="situation_personnelle">Situation personnelle</Label>
<Select value={watch('situation_personnelle')} onValueChange={(value) => setValue('situation_personnelle', value)}>
  <SelectItem value="Célibataire">Célibataire</SelectItem>
  <SelectItem value="Marié(e)">Marié(e)</SelectItem>
  <SelectItem value="Divorcé(e)">Divorcé(e)</SelectItem>
  <SelectItem value="Veuf/Veuve">Veuf/Veuve</SelectItem>
</Select>

// GARDER: handicap, allergies, autorisation_photo, accepte_prise_en_charge
```

**Step 4 - Formule** (MODIFIÉ)
```jsx
<SelectContent>
  <SelectItem value="Coran Homme">Coran Homme</SelectItem>
  <SelectItem value="Coran Femme Semaine">Coran Femme Semaine</SelectItem>
  <SelectItem value="Coran Femme Weekend">Coran Femme Weekend</SelectItem>
  <SelectItem value="Arabe Adulte">Arabe Adulte</SelectItem>
</SelectContent>
```

**onSubmit:**
```typescript
const onSubmit = (data: AdulteFormData) => {
  startTransition(async () => {
    const result = await createInscriptionAdulte({
      nom: data.nom,
      prenom: data.prenom,
      date_naissance: data.date_naissance,
      lieu_naissance: data.lieu_naissance,
      sexe: data.sexe,
      telephone_principal: data.telephone_principal,
      email: data.email,
      adresse: data.adresse,
      code_postal: data.code_postal,
      ville: data.ville,
      situation_personnelle: data.situation_personnelle,
      handicap: data.handicap,
      allergies: data.allergies,
      autorisation_photo: data.autorisation_photo,
      besoin_prise_en_charge: data.besoin_prise_en_charge,
      accepte_prise_en_charge: data.accepte_prise_en_charge,
      formule_inscription: data.formule_inscription,
      photo_url: photoUrl,
    });

    if (result.success) {
      setIsSuccess(true);
    } else {
      alert(result.error);
    }
  });
};
```

---

### 7. **Page Formulaire Adulte** ❌ À CRÉER

**Fichier à créer:** `src/app/inscription/adulte/page.tsx`

**Contenu (copier-coller de la page enfant et adapter):**

```tsx
import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { InscriptionWizardAdulte } from './inscription-wizard-adulte';
import { isInscriptionsActives } from '@/lib/actions/parametres-systeme';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';

export default async function InscriptionAdultePage() {
  const inscriptionsActives = await isInscriptionsActives();

  if (!inscriptionsActives) {
    redirect('/inscription');
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-green-50 via-white to-blue-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        {/* Bouton retour */}
        <div className="mb-6">
          <Link href="/inscription">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Retour au choix
            </Button>
          </Link>
        </div>

        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex justify-center mb-6">
            <Image
              src="/logo.png"
              alt="Logo"
              width={150}
              height={150}
              priority
              className="object-contain"
            />
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            Inscription Adulte
          </h1>
          <p className="text-lg text-gray-600">
            Remplissez le formulaire ci-dessous pour votre inscription
          </p>
          <p className="text-sm text-gray-500 mt-2">
            Tous les champs marqués d&apos;un astérisque (*) sont obligatoires
          </p>
        </div>

        {/* Wizard */}
        <InscriptionWizardAdulte />
      </div>
    </main>
  );
}
```

---

## 📊 Statut Détaillé

| Composant | Statut | Fichier |
|-----------|--------|---------|
| Migration BDD | ✅ | `supabase/migrations/20251211_add_type_inscrit_to_inscriptions.sql` |
| Schéma validation adulte | ✅ | `src/lib/validations/adulte.ts` |
| Action `createInscriptionAdulte` | ✅ | `src/lib/actions/inscriptions.ts` |
| Page choix formule | ✅ | `src/app/inscription/page.tsx` |
| Composant choix | ✅ | `src/app/inscription/choix-formule.tsx` |
| Page formulaire enfant | ✅ | `src/app/inscription/enfant/page.tsx` |
| Wizard enfant adapté | ✅ | `src/app/inscription/enfant/inscription-wizard-enfant.tsx` |
| **Wizard adulte** | ❌ **À CRÉER** | `src/app/inscription/adulte/inscription-wizard-adulte.tsx` |
| **Page formulaire adulte** | ❌ **À CRÉER** | `src/app/inscription/adulte/page.tsx` |

---

## 🚀 Comment Terminer l'Implémentation

### Étape 1: Créer le Wizard Adulte
```bash
# Copier le wizard enfant comme base
cp src/app/inscription/enfant/inscription-wizard-enfant.tsx src/app/inscription/adulte/inscription-wizard-adulte.tsx

# Puis modifier selon les instructions ci-dessus
```

### Étape 2: Créer la Page Adulte
```bash
# Créer le fichier avec le contenu fourni ci-dessus
```

### Étape 3: Tester
1. Aller sur `/inscription`
2. Cliquer sur "Inscription Enfant" → Vérifier formule (uniquement Coran/Arabe Enfant)
3. Cliquer sur "Inscription Adulte" → Compléter et soumettre
4. Vérifier dans admin que `type_inscrit` est bien renseigné

---

## 📁 Structure Finale des Fichiers

```
src/app/inscription/
├── page.tsx                              ✅ Page de choix
├── choix-formule.tsx                     ✅ Composant 2 cartes
├── page-old.tsx                          📦 Backup ancien fichier
├── enfant/
│   ├── page.tsx                          ✅ Page formulaire enfant
│   └── inscription-wizard-enfant.tsx     ✅ Wizard enfant adapté
└── adulte/
    ├── page.tsx                          ❌ À CRÉER
    └── inscription-wizard-adulte.tsx     ❌ À CRÉER

src/lib/
├── actions/
│   └── inscriptions.ts                   ✅ Ajout createInscriptionAdulte
└── validations/
    ├── eleve.ts                          ✅ Existant
    └── adulte.ts                         ✅ Nouveau schéma

supabase/migrations/
└── 20251211_add_type_inscrit_to_inscriptions.sql  ✅ Migration appliquée
```

---

## 🎨 Différences Visuelles Finales

### Formulaire Enfant
- **Titre:** "Inscription Enfant"
- **Step 2:** "Tuteur légal" (nom/prénom tuteur, tél papa, tél maman)
- **Step 3:** "Situation familiale" (situation parents, nb frères/soeurs, sortie seul)
- **Formules:** Coran Enfant, Arabe Enfant

### Formulaire Adulte
- **Titre:** "Inscription Adulte"
- **Step 2:** "Coordonnées" (tél principal, email)
- **Step 3:** "Informations complémentaires" (situation personnelle célibataire/marié)
- **Formules:** Coran Homme, Coran Femme Semaine, Coran Femme Weekend, Arabe Adulte

---

## ⚡ Actions Rapides

**Pour finir rapidement:**
1. Ouvrir `src/app/inscription/enfant/inscription-wizard-enfant.tsx`
2. Copier-coller vers `src/app/inscription/adulte/inscription-wizard-adulte.tsx`
3. Faire les modifications listées dans la section "Wizard Adulte" ci-dessus
4. Créer `src/app/inscription/adulte/page.tsx` avec le contenu fourni

**Temps estimé:** 30-45 minutes

---

## 📝 Notes Importantes

1. **Mapping BDD:** Les champs adulte sont mappés vers les champs enfant existants :
   - `telephone_principal` → `telephone_tuteur` (BDD)
   - `email` → `email_tuteur` (BDD)
   - `situation_personnelle` → `situation_parents` (BDD)

2. **Emails:** La fonction `createInscriptionAdulte` envoie bien les emails avec le nom de l'adulte (pas de tuteur)

3. **Organisation:** L'affectation automatique Arabe vs Qoran fonctionne pour les deux types

4. **RLS Supabase:** Aucune modification nécessaire, le `type_inscrit` est juste informatif

---

**✅ Progression:** 75% complété
**⏰ Temps restant estimé:** 30-45 minutes pour finaliser

---

*Document créé le 11 Décembre 2025 par Claude (Dev Agent)*
