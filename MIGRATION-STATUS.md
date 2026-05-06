# Migration Supabase → PostgreSQL Direct - État d'avancement

## Contexte

Migration de l'application Next.js de Supabase vers PostgreSQL direct (VPS local).
- **Authentification** : Migrée vers NextAuth avec PostgreSQL (table `users`)
- **Base de données** : PostgreSQL local synchronisé avec Supabase
- **Objectif** : Remplacer tous les appels `createClient()` / `createAdminClient()` de Supabase par des requêtes SQL via le client `pg`

* *Dernière mise à jour** : 2026-01-26

---

## ✅ MIGRATION COMPLÈTE

### Résumé

| Catégorie | Fichiers migrés | Status |
|-----------|-----------------|--------|
| Infrastructure | 1 | ✅ |
| Auth | 4 | ✅ |
| Helpers | 4 | ✅ |
| Actions | 31 | ✅ |
| Notifications | 2 | ✅ |
| Composants TSX | 6 | ✅ |
| Routes API | 1 | ✅ |
| **TOTAL** | **49 fichiers** | ✅ |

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
| `src/lib/actions/auth-password.ts` | changePassword, requestPasswordReset, verifyResetToken, resetPasswordWithToken |

### 4. Fichiers actions migrés (31 fichiers)
| Fichier | Fonctions principales |
|---------|----------------------|
| `src/lib/actions/eleves.ts` | getEleves, createEleve, updateEleve, deleteEleve, archiver, statistiques, **getElevesForDevoirs**, **getDataForPdfExport**, **updateAutorisationSortie** |
| `src/lib/actions/groupes.ts` | getTousLesGroupes, creerGroupe, modifierGroupe, supprimerGroupe, affectations profs, **getClassesActives** |
| `src/lib/actions/presences.ts` | getPresencesByDate, marquerPresence, justifierAbsence |
| `src/lib/actions/dashboard.ts` | getDashboardStats, évolutions, alertes, comparatifs |
| `src/lib/actions/professeurs.ts` | getClassesProfesseurAvecEleves |
| `src/lib/actions/parent.ts` | getMesEnfants, getPresencesEnfant, justifications, prochains cours |
| `src/lib/actions/inscriptions.ts` | getInscriptions, createInscription, validerInscription, refuserInscription |
| `src/lib/actions/recitations.ts` | getRecitations, createRecitation, updateRecitation, getStatistiques |
| `src/lib/actions/comportement.ts` | getComportements, addComportement, getStatistiques élèves |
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
| `src/lib/notifications/sendWebPush.ts` | markSubscriptionInactive() |

### 6. Composants TSX migrés (2026-01-26)
| Fichier | Migration |
|---------|-----------|
| `src/app/admin/eleves/[id]/page.tsx` | Supabase → `@/lib/db` pour présences |
| `src/app/admin/eleves/[id]/export-pdf-button.tsx` | Supabase → action `getDataForPdfExport()` |
| `src/app/admin/eleves/[id]/eleve-autorisation-sortie-toggle.tsx` | Supabase → action `updateAutorisationSortie()` |
| `src/app/admin/devoirs/page.tsx` | Supabase → actions `getElevesForDevoirs()`, `getClassesActives()` |
| `src/app/prof/eleves/[id]/page.tsx` | Supabase → `@/lib/db` pour présences |
| `src/app/prof/devoirs/page.tsx` | Supabase → actions existantes |
| `src/app/prof/recitations/recitations-stats.tsx` | Supabase → `@/lib/db` |
| `src/app/prof/comportement/comportement-stats.tsx` | Supabase → `@/lib/db` |
| `src/app/parent/devoirs/page.tsx` | Supabase → action `getMesEnfants()` |
| `src/app/reset-password/reset-password-form.tsx` | Supabase Auth → actions `verifyResetToken()`, `resetPasswordWithToken()` |

### 7. Routes API migrées (2026-01-26)
| Fichier | Migration |
|---------|-----------|
| `src/app/api/admin/eleves/search/route.ts` | Supabase → `@/lib/db` |

---

## 🗑️ Fichiers supprimés (2026-01-26)

| Fichier/Dossier | Raison |
|-----------------|--------|
| `src/lib/supabase/` | Dossier complet (client.ts, server.ts, admin.ts, types-examples.ts) |
| `src/app/debug-role/page.tsx` | Page de debug obsolète |
| `src/hooks/EXAMPLE.tsx` | Fichier exemple obsolète |
| `src/hooks/README.md` | Documentation obsolète |
| `src/lib/actions/dashboard.ts.bak` | Fichier backup |
| `src/types/database.types.ts.mcp` | Fichier temporaire |
| `src/types/database.types.ts.tmp` | Fichier temporaire |

---

## ℹ️ Mentions Supabase restantes (non bloquantes)

Ces fichiers contiennent le mot "supabase" mais **n'importent pas** le client Supabase :

| Fichier | Type | Raison |
|---------|------|--------|
| `src/app/api/image/[...path]/route.ts` | Code | Proxy pour anciennes images Supabase Storage |
| `src/app/layout.tsx` | Code | Preconnect pour chargement images |
| `src/lib/utils/image.ts` | Code | Utilitaire pour URLs images |
| `src/types/database.types.ts` | Types | Types générés par Supabase CLI |
| `src/types/database.types.gen.ts` | Types | Types générés |
| Divers fichiers | Commentaires | Commentaires historiques |

**Ces fichiers sont nécessaires pour afficher les anciennes photos stockées sur Supabase Storage.**

---

## ✅ Nouvelles actions créées (2026-01-26)

| Fichier | Action | Description |
|---------|--------|-------------|
| `eleves.ts` | `getElevesForDevoirs()` | Élèves avec classe_id pour formulaires devoirs |
| `eleves.ts` | `getDataForPdfExport()` | Données complètes pour génération PDF bilan |
| `eleves.ts` | `updateAutorisationSortie()` | Toggle autorisation sortie élève |
| `groupes.ts` | `getClassesActives()` | Classes actives pour formulaires devoirs |
| `auth-password.ts` | `verifyResetToken()` | Vérification token reset password |
| `auth-password.ts` | `resetPasswordWithToken()` | Reset password avec token |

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

1. **Plus aucun import de `@/lib/supabase`** dans le code actif.

2. **Images Storage** : Les anciennes photos sur Supabase Storage sont toujours accessibles via le proxy `/api/image/`.

3. **Jointures** : Utiliser `json_build_object()` ou `json_agg()` pour reproduire les relations Supabase.

4. **Organisation ID** : Toujours utiliser `getCurrentUserOrganisationId()` pour filtrer par organisation.

5. **Auth** : Utiliser `auth()` de NextAuth pour récupérer la session.

6. **Création utilisateurs** : Utiliser `hashPassword()` + INSERT dans table `users`.

7. **Reset password** : Nouveau système avec tokens stockés en base (colonnes `reset_token`, `reset_token_expires` dans table `users`).

---

## Commandes de vérification

```bash
# Vérifier qu'il n'y a plus d'imports Supabase actifs
grep -r "from '@/lib/supabase" src/ --include="*.ts" --include="*.tsx"
# Résultat attendu: aucun fichier

# Vérifier les mentions restantes (commentaires, types, proxy images)
grep -ri "supabase" src/ --include="*.ts" --include="*.tsx" | wc -l
# Résultat attendu: ~20 lignes (commentaires + types + proxy)
```
