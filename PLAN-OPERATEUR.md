# Plan d'implementation - Role Operateur

## Statut global : IMPLEMENTATION TERMINEE — Reste finalisation

---

## Phase 1 : Fondations (Backend + Config) — TERMINEE

### 1.1 Variables d'environnement
- [x] Generer `OPERATOR_ROUTE_SECRET` (hash aleatoire long)
- [x] Definir `OPERATOR_EMAIL` et `OPERATOR_PASSWORD_HASH` (hash bcrypt)
- [x] Ajouter dans `.env`

### 1.2 Types NextAuth
- [x] Ajouter `isOperateur` dans `src/types/next-auth.d.ts` (Session, User, JWT)

### 1.3 Auth config
- [x] Modifier `src/lib/auth/auth.config.ts` : login operateur via env vars (pas de DB)
- [x] Propager `isOperateur` dans les callbacks JWT et session
- [x] Modifier `src/lib/auth/actions.ts` : `requireOperateur()`, `requireRole()` accepte operateur

### 1.4 Layout + Sidebar + Login
- [x] `src/app/op/[token]/layout.tsx` : verification token + auth, sinon 404
- [x] `src/app/op/[token]/operateur-sidebar.tsx` : navigation desktop
- [x] `src/app/op/[token]/operateur-mobile-header.tsx` : navigation mobile
- [x] `src/app/op/[token]/login/page.tsx` : page de connexion dediee
- [x] `src/app/op/[token]/login/operateur-login-form.tsx` : formulaire login

---

## Phase 2 + 3 : Pages + Actions — TERMINEE

### 2.2 + 3.1 Dashboard + Actions operateur
- [x] `src/lib/actions/operateur.ts` : stats dashboard, CRUD admins, reset password
- [x] `src/app/op/[token]/page.tsx` : dashboard avec stats + dernieres inscriptions

### 2.3 Gestion des admins
- [x] `src/app/op/[token]/admins/page.tsx` : page server avec chargement admins
- [x] `src/app/op/[token]/admins/admins-manager.tsx` : CRUD complet (creer, activer/desactiver, reset password, supprimer)

### 2.4 Gestion des donnees
- [x] `src/lib/actions/operateur-donnees.ts` : lister entites, supprimer, compter
- [x] `src/app/op/[token]/donnees/page.tsx` : page server
- [x] `src/app/op/[token]/donnees/donnees-manager.tsx` : selecteur entite, table paginee, recherche, suppression

### 2.5 + 3.2 Browser base de donnees
- [x] `src/lib/actions/operateur-db.ts` : lister tables, colonnes, lire pagine, modifier cellule, ajouter/supprimer ligne, export CSV/JSON
- [x] `src/app/op/[token]/base/page.tsx` : page server
- [x] `src/app/op/[token]/base/db-browser.tsx` : mini phpMyAdmin (liste tables, edition inline double-clic, filtres, ajout ligne, export)

### 2.6 Systeme
- [x] `src/lib/actions/operateur-systeme.ts` : infos serveur (disque, RAM, uptime), infos PostgreSQL, statut Docker
- [x] `src/app/op/[token]/systeme/page.tsx` : cards infos systeme + conteneurs Docker
- [x] `src/app/op/[token]/systeme/system-refresh.tsx` : bouton rafraichir

### 2.7 + 3.3 Sauvegardes
- [x] `src/lib/actions/operateur-backups.ts` : lister backups, creer backup manuel (pg_dump), restaurer
- [x] `src/app/op/[token]/sauvegardes/page.tsx` : page server
- [x] `src/app/op/[token]/sauvegardes/backups-manager.tsx` : interface backup/restore avec double confirmation

---

## Phase 4 : Finalisation — A FAIRE

### Securite
- [ ] Verifier qu'aucun lien vers `/op/` n'apparait dans l'app publique
- [ ] Tester le build
- [ ] Tester le login operateur

### Documentation
- [ ] Mettre a jour `CLAUDE.md` avec le role operateur et les nouvelles env vars
- [ ] Mettre a jour la hierarchie des roles

---

## Fichiers crees/modifies

| Fichier | Action |
|---------|--------|
| `.env` | Modifie — ajout OPERATOR_ROUTE_SECRET, OPERATOR_EMAIL, OPERATOR_PASSWORD_HASH |
| `src/types/next-auth.d.ts` | Modifie — ajout isOperateur |
| `src/lib/auth/auth.config.ts` | Modifie — login operateur + callbacks |
| `src/lib/auth/actions.ts` | Modifie — requireOperateur(), requireRole() |
| `src/lib/actions/operateur.ts` | Cree — stats, CRUD admins |
| `src/lib/actions/operateur-donnees.ts` | Cree — CRUD entites generique |
| `src/lib/actions/operateur-db.ts` | Cree — browser DB complet |
| `src/lib/actions/operateur-systeme.ts` | Cree — infos systeme, Docker |
| `src/lib/actions/operateur-backups.ts` | Cree — backup/restore PostgreSQL |
| `src/app/op/[token]/layout.tsx` | Cree — layout avec protection token |
| `src/app/op/[token]/operateur-sidebar.tsx` | Cree — sidebar desktop |
| `src/app/op/[token]/operateur-mobile-header.tsx` | Cree — header mobile |
| `src/app/op/[token]/login/page.tsx` | Cree — page login |
| `src/app/op/[token]/login/operateur-login-form.tsx` | Cree — formulaire login |
| `src/app/op/[token]/page.tsx` | Cree — dashboard |
| `src/app/op/[token]/admins/page.tsx` | Cree — page admins |
| `src/app/op/[token]/admins/admins-manager.tsx` | Cree — CRUD admins |
| `src/app/op/[token]/donnees/page.tsx` | Cree — page donnees |
| `src/app/op/[token]/donnees/donnees-manager.tsx` | Cree — gestionnaire entites |
| `src/app/op/[token]/base/page.tsx` | Cree — page DB browser |
| `src/app/op/[token]/base/db-browser.tsx` | Cree — mini phpMyAdmin |
| `src/app/op/[token]/systeme/page.tsx` | Cree — page systeme |
| `src/app/op/[token]/systeme/system-refresh.tsx` | Cree — bouton refresh |
| `src/app/op/[token]/sauvegardes/page.tsx` | Cree — page sauvegardes |
| `src/app/op/[token]/sauvegardes/backups-manager.tsx` | Cree — interface backup/restore |

---

## URL d'acces

```
Login : /op/9418c6032a8671f9d402d24e93ac89b6e1413bd6f2913d49/login
Dashboard : /op/9418c6032a8671f9d402d24e93ac89b6e1413bd6f2913d49/
Admins : /op/9418c6032a8671f9d402d24e93ac89b6e1413bd6f2913d49/admins
Donnees : /op/9418c6032a8671f9d402d24e93ac89b6e1413bd6f2913d49/donnees
Base DB : /op/9418c6032a8671f9d402d24e93ac89b6e1413bd6f2913d49/base
Systeme : /op/9418c6032a8671f9d402d24e93ac89b6e1413bd6f2913d49/systeme
Sauvegardes : /op/9418c6032a8671f9d402d24e93ac89b6e1413bd6f2913d49/sauvegardes
```

---

## Notes techniques

- **Auth operateur** : credentials stockes en env vars, pas en DB (au-dessus du systeme)
- **Route** : `/op/[token]/` avec token = `OPERATOR_ROUTE_SECRET` verifie cote serveur
- **Token invalide** : retourne 404 (notFound()), pas de redirection
- **Session** : JWT NextAuth avec `isOperateur: true`, role `operateur`
- **Un seul operateur** : impossible d'en creer d'autres via l'interface
- **Design** : theme sombre (gray-950/900), accents rouges pour differencier de l'admin
- **DB browser** : edition inline (double-clic), validation noms tables/colonnes par regex, export limite a 5000 lignes
- **Backups** : pg_dump compresse (gzip), restauration avec double confirmation
- **Securite DB** : tous les noms de tables/colonnes valides par regex `/^[a-z_][a-z0-9_]*$/`
