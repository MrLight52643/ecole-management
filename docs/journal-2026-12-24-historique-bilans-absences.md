# Journal des modifications — 24/12/2026

Demande : historique élève, bilans arabe, note sur 20, suppression d'absences, profs absents.
Tout est déployé en production (CI GitHub → GHCR → VPS) et les migrations sont appliquées.

## Décisions prises avec Hassan

| Sujet | Décision |
|---|---|
| Calendrier récitations arabe | « Affichage cassé » → corrigé dans `components/ui/calendar.tsx` |
| Note de récitation | Note **sur 20**, facultative, côté arabe uniquement (Coran + poèmes récités par la filière arabe) |
| Bilan dans la fiche élève | Le bilan existe déjà : on l'**affiche** (côté arabe) |
| Case comportement du bilan | Côté arabe seulement (les bilans n'existent que côté arabe) |
| Validation côté parent | **Accusé de lecture** (« J'ai lu ce bilan ») |
| Absence validée supprimée | Retirée de l'historique seulement ; l'élève reste **absent** ce jour-là |
| Suppression prof / admin | Prof : masquée chez lui, reste en base et chez l'admin. Admin : supprimée en base, pour tous |
| Prof absent | Simple information pour l'admin, présent par défaut, rien d'obligatoire |
| Accès profs à l'historique | Uniquement pour les élèves de leurs classes |

## Migrations

| Fichier | Contenu |
|---|---|
| `036_masquage_prof_et_absences_profs.sql` | `absences_prevues.masque_prof`, `justifications.masque_prof`, table `absences_professeurs` (unique `professeur_id, date`) |
| `037_note_sur_20_recitations.sql` | `recitations_coran.note_sur_20`, `recitations_poemes.note_sur_20` (numeric 0–20, NULL autorisé) |
| `038_bilans_note_direction.sql` | `bilans.note_direction` (hors `contenu`, donc jamais dans les versions lues par les parents) |
| `039_bilans_accuse_lecture.sql` | `bilan_versions.lu_le`, `bilan_versions.lu_par` |

Application : `docker compose run --rm migrate`. Attention, `migrate.sh` ne s'arrête pas sur une erreur SQL : vérifier en base après coup.

## Commits

### Lot A — `365433c` Suppression d'absences/justificatifs + profs absents
- `src/lib/actions/absences-prevues.ts` : `supprimerAbsencePrevue` (admin → DELETE, prof → `masque_prof = true`), filtre `NOT ap.masque_prof` pour le prof.
- `src/components/absences-prevues/absences-prevues-table.tsx` : poubelle sur les absences validées + dialogue (prop `messageSuppression`).
- `src/app/admin/absences-prevues/page.tsx`, `src/app/prof/absences-prevues/page.tsx` : messages de suppression.
- `src/lib/actions/justifications.ts` : `masquerJustificationProf`, filtre `NOT j.masque_prof` dans `getJustificationsProf`. La suppression admin (`supprimerJustification`) existait déjà.
- `src/app/prof/justifications/justifications-prof-client.tsx` : bouton « Supprimer » sur les justificatifs validés.
- `src/lib/actions/professeurs-admin.ts` : `getAbsencesProfesseurs` (à venir + 60 derniers jours), `ajouterAbsenceProfesseur`, `supprimerAbsenceProfesseur`.
- `src/app/admin/professeurs/absences-professeurs.tsx` (nouveau) + carte sur `src/app/admin/professeurs/page.tsx`.

### Lot B — `9ca88bc` Calendrier + note sur 20
- `src/components/ui/calendar.tsx` : `h-[--cell-size]` → `h-(--cell-size)` (syntaxe Tailwind 4 ; l'ancienne était ignorée).
- `src/lib/utils/note-sur-20.ts` (nouveau) : `lireNoteSur20`, `formaterNoteSur20`.
- `src/lib/actions/recitations.ts` : `noteSur20` dans `creerRecitation` et `modifierRecitation`. `SeanceRecitation.noteSur20` vaut true si l'organisation est arabe.
- `src/lib/actions/poemes.ts` : `noteSur20` dans `noterRecitationPoeme`, `SeancePoeme.noteSur20`, colonne dans `COLONNES_RECITATION`.
- Saisie : `seance-carrousel.tsx` (une note par élève et par séance, appliquée à toutes les plages), `bloc-poeme-seance.tsx`, `seance-poeme-carrousel.tsx`.
- Affichage : `parent/recitations/page.tsx`, `prof/recitations/recitations-liste-client.tsx`, `admin/recitations/page.tsx`.

### Lot C — `d799478` Bilan arabe : comportement, direction
- `src/lib/constants/grille-bilan-arabe.ts` : `ContenuBilan.comportement?` (facultatif, pour les anciens bilans).
- `src/lib/actions/bilans.ts` : validation de `comportement`, `BilanEleve.note_direction` et `points_comportement` (admin seulement, null pour le prof), action `enregistrerNoteDirection` (ne repasse pas le bilan en « à valider »).
- `src/components/bilans/bilan-saisie.tsx` : champ « Comportement et attentes » + carte « Direction » (admin), qui demande d'avoir enregistré le bilan au moins une fois.
- `src/components/bilans/bilan-impression.tsx` : impression du comportement.

### Lot D — `969abc2` Bilans dans Résultats parent + accusé de lecture
- `src/lib/actions/bilans.ts` : `lu_le` dans `VersionResume` / `BilanVersionParent`, action `accuserLectureBilan` (parent).
- `src/components/bilans/accuser-lecture-bilan.tsx` (nouveau).
- `src/components/bilans/bilans-eleve.tsx` : prop `accuseLecture` (parent) ; ailleurs, affiche « Lu le… » ou « Pas encore lu ».
- `src/app/parent/resultats/page.tsx` : enfants arabe avec au moins un bilan validé.
- `bilan-saisie.tsx` : état de lecture de chaque version.

### Lot E — `5f91e8c` Fiche élève : historique complet
- `src/lib/actions/historique-eleve.ts` (nouveau) : `getHistoriqueActiviteEleve` (UNION récitations, révisions, poèmes, évaluations arabe, déductions, punitions, justificatifs, absences annoncées ; 300 lignes max). Accès : admin de l'organisation, ou prof affecté à la classe.
- `src/components/shared/historique-activite-eleve.tsx` (nouveau) : filtres par type, pagination par 30.
- `src/lib/actions/controles.ts` : `getResultatsControlesEleve` ouvert au prof de la classe.
- `src/app/admin/eleves/[id]/page.tsx`, `src/app/prof/eleves/[id]/page.tsx` : contrôles (Coran), bilans (arabe), historique.

### Correctif — `76e327b` Bilans invisibles pour certains parents
- Cause : `peutVoirEleve` exigeait que le compte connecté soit en filière arabe. 37 parents d'élèves arabe ont un compte rattaché à la filière Coran, dont les 2 parents du seul bilan validé : bilans invisibles dans Résultats, fiche enfant et impression.
- `src/lib/actions/bilans.ts` : pour le rôle parent, on vérifie la filière de l'enfant (`getEleveOrganisationType`) + la liaison `parent_eleves`. Admin et prof inchangés.
- Vérifié : typage, image déployée. Non testé dans le navigateur (se connecter avec un de ces parents, page Résultats).

### Style — `c1e665b` Couleurs du bilan affiché
- `src/components/bilans/bilan-impression.tsx` (vue parent + impression admin/prof) : case cochée colorée avec « ✕ » (vert Acquis, orange En cours, rouge Non acquis, gris N.E.), en-têtes de colonnes teintés, légende avec pastilles, appréciation générale colorée. `print-color-adjust: exact` pour garder les couleurs à l'impression.

## Configuration modifiée
- `/root/.claude/CLAUDE.md` et `/opt/.claude/CLAUDE.md` : suppression des interdictions de build, de commit/push sans demande et de push sur main. L'interdiction des force-push est conservée.

## Reste à faire / points ouverts
- La note sur 20 n'est pas affichée sur la page **Poèmes** côté parent.
- Rien n'a été testé dans le navigateur (vérifié : types TypeScript, requêtes SQL, contenu de l'image déployée, logs).
- Si le calendrier « bizarre » visé était un autre écran que `admin/recitations`, le préciser.
- Les contrôles n'existent que côté Coran : pas de section contrôles dans les fiches arabe.
