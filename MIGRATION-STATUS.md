# Migration Supabase → PostgreSQL Direct - État d'avancement

## Contexte

Migration de l'application Next.js de Supabase vers PostgreSQL direct (VPS local).
- **Authentification** : Migrée vers NextAuth avec PostgreSQL (table `users`)
- **Base de données** : PostgreSQL local synchronisé avec Supabase
- **Objectif** : Remplacer tous les appels `createClient()` / `createAdminClient()` de Supabase par des requêtes SQL via le client `pg`

**Dernière mise à jour** : 2026-01-26

---

## ✅ MIGRATION COMPLÈTE - Phase 4 terminée

### Résumé

| Catégorie | Fichiers migrés | Status |
|-----------|-----------------|--------|
| Infrastructure | 1 | ✅ |
| Auth | 4 | ✅ |
| Helpers | 4 | ✅ |
| Actions | 31 | ✅ |
| Notifications | 1 | ✅ |
| **TOTAL** | **41 fichiers** | ✅ |

---

## ✅ Ce qui a été fait

### 1. Client PostgreSQL créé
**Fichier** : `src/lib/db/index.ts`
```typescript
import { query, queryOne, execute, transaction } from '@/lib/db'
```

### 2. Fichiers helpers migrés
| Fichier | Description |
|---------|-------------|
| `src/lib/helpers/organisation.ts` | Récupération organisation via NextAuth + PostgreSQL |
| `src/lib/helpers/parent-linking.ts` | Création/liaison comptes parents (sans Supabase Auth) |
| `src/lib/helpers/auth-professeur.ts` | getCurrentProfesseurId() via NextAuth |
| `src/lib/utils/password.ts` | Ajout `hashPassword()` pour création comptes |

### 3. Fichiers auth migrés
| Fichier | Description |
|---------|-------------|
| `src/lib/auth/actions.ts` | login, signup, getCurrentAccount, getCurrentUserRole |
| `src/lib/auth/auth.ts` | Configuration NextAuth |
| `src/lib/auth/auth.config.ts` | Credentials provider avec PostgreSQL direct |

### 4. Fichiers actions migrés (31 fichiers)
| Fichier | Fonctions principales |
|---------|----------------------|
| `src/lib/actions/eleves.ts` | getEleves, createEleve, updateEleve, deleteEleve, archiver, statistiques |
| `src/lib/actions/groupes.ts` | getTousLesGroupes, creerGroupe, modifierGroupe, supprimerGroupe, affectations profs |
| `src/lib/actions/presences.ts` | getPresencesByDate, marquerPresence, justifierAbsence |
| `src/lib/actions/dashboard.ts` | getDashboardStats, évolutions, alertes, comparatifs |
| `src/lib/actions/professeurs.ts` | getClassesProfesseurAvecEleves |
| `src/lib/actions/parent.ts` | getMesEnfants, getPresencesEnfant, justifications, prochains cours |
| `src/lib/actions/inscriptions.ts` | getInscriptions, createInscription, validerInscription, refuserInscription |
| `src/lib/actions/recitations.ts` | getRecitations, createRecitation, updateRecitation, getStatistiques |
| `src/lib/actions/comportement.ts` | getComportements, addComportement, getStatistiques élèves |
| `src/lib/actions/auth-password.ts` | changePassword, requestPasswordReset |
| `src/lib/actions/justifications.ts` | getToutesJustifications, soumettreJustification, validerJustification |
| `src/lib/actions/professeur.ts` | getProfesseurActuel, getMesClasses, marquerPresences, getStatistiquesProfesseur |
| `src/lib/actions/professeurs-admin.ts` | getProfesseurs, createProfesseur, updateProfesseur, deleteProfesseur |
| `src/lib/actions/parametres-systeme.ts` | getParametreSysteme, isInscriptionsActives, toggleInscriptions |
| `src/lib/actions/profile.ts` | getUserProfile, updatePassword, updateProfesseurProfile |
| `src/lib/actions/create-account.ts` | createNewAccount (avec hashPassword + transaction) |
| `src/lib/actions/cycle-scolaire.ts` | getStatsCycleScolaire, marquerReinscription, archiverElevesNonReinscrits |
| `src/lib/actions/devoirs.ts` | createDevoir, updateDevoir, deleteDevoir, getDevoirs, getDevoirsForParent |
| `src/lib/actions/sessions-cours.ts` | demarrerSession, terminerSession, getSessionsProfesseur |
| `src/lib/actions/eleves-archives.ts` | getElevesArchives, getEleveArchiveDetails |
| `src/lib/actions/professeur-classes.ts` | getClassesProfesseur, getElevesClasse |
| `src/lib/actions/archive.ts` | toggleInscriptionsOuvertes, areInscriptionsOuvertes |
| `src/lib/actions/archives.ts` | getElevesArchives (admin) |
| `src/lib/actions/multi-roles.ts` | getUserRoles, switchActiveRole |
| `src/lib/actions/fix-orphan-profs.ts` | fixAliMehedbhi, createOrphanProfsAccounts |
| `src/lib/actions/notes-admin.ts` | creerNoteAdmin, getNotesEleve, supprimerNoteAdmin |
| `src/lib/actions/evaluations-arabe.ts` | creerEvaluationArabe, getEvaluationsEleve, modifierEvaluationArabe |
| `src/lib/actions/parents-admin.ts` | getAllParents, getParentDetails, updateParentEmail, resetParentPassword |
| `src/lib/actions/admin-system.ts` | getAllAccounts, createAccount, changeUserRole, resetUserPassword, deleteAccount |
| `src/lib/actions/prises-en-charge.ts` | assignerPriseEnCharge, terminerPriseEnCharge, getAllPrisesEnCharge |

### 5. Fichiers notifications migrés
| Fichier | Description |
|---------|-------------|
| `src/lib/notifications/getSubscriptions.ts` | getParentSubscriptionsForEleve, getAdminSubscriptionsForOrganisation |

---

## ⚠️ Supabase Storage conservé

Les fichiers suivants utilisent **Supabase Storage** pour l'upload de fichiers :
- `src/lib/actions/eleves.ts` - Suppression photos (ligne 614)
- `src/components/upload-photo-eleve.tsx`
- `src/components/upload-assurance-eleve.tsx`
- `src/components/ui/photo-upload.tsx`

**Décision** : Garder Supabase Storage pour les fichiers (photos, assurances).

---

## Pattern de migration

### AVANT (Supabase)
```typescript
import { createClient } from '@/lib/supabase/server';

const supabase = await createClient();
const { data, error } = await supabase
  .from('eleves')
  .select('*, classes(*)')
  .eq('actif', true)
  .order('nom');
```

### APRÈS (PostgreSQL)
```typescript
import { query } from '@/lib/db';

const data = await query<EleveWithClasse>(
  `SELECT e.*,
          CASE WHEN c.id IS NOT NULL
               THEN json_build_object('id', c.id, 'nom', c.nom)
               ELSE NULL
          END as classe
   FROM eleves e
   LEFT JOIN classes c ON c.id = e.classe_id
   WHERE e.actif = $1
   ORDER BY e.nom ASC`,
  [true]
);
```

---

## Points importants

1. **Supabase Storage conservé** : Les uploads de fichiers (photos, assurances) restent sur Supabase Storage.

2. **Jointures** : Utiliser `json_build_object()` ou `json_agg()` pour reproduire les relations Supabase.

3. **Organisation ID** : Toujours utiliser `getCurrentUserOrganisationId()` pour filtrer par organisation.

4. **Auth** : Utiliser `auth()` de NextAuth pour récupérer la session.

5. **Création utilisateurs** : Utiliser `hashPassword()` + INSERT dans table `users`.

---

## Commandes utiles

```bash
# Trouver tous les fichiers utilisant encore Supabase (devrait retourner uniquement eleves.ts pour Storage)
grep -r "createClient\|createAdminClient" src/lib/actions --include="*.ts"

# NE PAS exécuter npm run build (demander à l'utilisateur)
```
