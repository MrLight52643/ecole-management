# Différences entre Admin et Prof

## Vue d'ensemble

**ADMIN** = Interface complète de gestion de l'école (administrateurs)
**PROF** = Interface limitée pour les professeurs (gestion de leurs propres classes)

---

## 📊 DASHBOARD

### Admin Dashboard
- **Stats globales** : Total élèves école, total classes, total professeurs, total inscriptions
- **Graphiques** : Évolution présences, Absences par classe, Répartition formules
- **Alertes système** : Alertes urgentes (absences répétées, prises en charge, etc.)
- **Vue temps réel** : Revalidation 20 secondes

### Prof Dashboard
- **Stats personnelles** : Mes classes, Total élèves (de mes classes), Présents aujourd'hui, Absents+Retards
- **Notification cours** : Alert si cours dans moins de 15min
- **Mes classes** : Cards avec horaires, jours, bouton "Faire l'appel"
- **Historique récent** : 5 derniers appels effectués
- **Personnalisé** : Affiche "Bienvenue [Prénom Nom]"

**DIFFÉRENCES :**
- ❌ Admin n'a PAS de notification de cours proche
- ❌ Prof n'a PAS de graphiques d'analyse
- ❌ Prof n'a PAS d'alertes système
- ✅ Admin voit TOUTE l'école, Prof voit UNIQUEMENT ses classes

---

## 👥 ÉLÈVES

### Admin > Élèves
- **Actions** :
  - ✅ Créer élève (formulaire complet 5 étapes)
  - ✅ Éditer élève
  - ✅ Supprimer élève
  - ✅ Exporter PDF (bilan complet)
  - ✅ Archiver élève
  - ✅ Modifier classe
  - ✅ Toggle statut actif/inactif
  - ✅ Gérer prise en charge
  - ✅ Gérer autorisation sortie
- **Affichage** : Table avec TOUS les élèves de l'école
- **Filtres** : Recherche, filtre par classe, filtre par statut
- **Fiche détaillée** :
  - Identité complète
  - Inscription (formule, date, statut)
  - Classe (modifiable)
  - Photo + Assurance (liens)
  - Stats présences (30 jours)
  - Historique présences
  - Points comportement + déductions + punitions
  - Notes privées admin
  - Archives
  - **Boutons** : Exporter PDF, Éditer, Supprimer

### Prof > Élèves
- **Actions** :
  - ✅ Voir fiche élève (lecture seule)
  - ✅ Appeler parent (lien WhatsApp)
- **Affichage** : Élèves groupés PAR CLASSE (seulement mes classes)
- **Filtres** : AUCUN
- **Fiche détaillée** :
  - Identité (lecture seule)
  - Téléphones parents (avec lien WhatsApp)
  - Stats présences (30 jours)
  - Historique présences
  - Points comportement (lecture seule)
  - **Boutons** : AUCUN (lecture seule)

**DIFFÉRENCES :**
- ❌ Prof ne peut PAS créer/modifier/supprimer élèves
- ❌ Prof ne peut PAS exporter PDF
- ❌ Prof ne peut PAS modifier classe/statut
- ❌ Prof n'a PAS accès aux notes admin
- ✅ Prof a lien WhatsApp direct (Admin non)
- ✅ Admin voit TOUS les élèves, Prof voit UNIQUEMENT ses élèves

---

## 📋 PRÉSENCES

### Admin > Présences
- **Vue** : TOUTES les présences de TOUS les élèves
- **Filtres** : Par classe, par date, par élève, par statut
- **Actions** :
  - ✅ Justifier absence
  - ✅ Exporter CSV/Excel
  - ✅ Voir historique complet
- **Table** : Élève, Classe, Date, Statut, Justifié, Motif
- **Statistiques** : Taux global

### Prof > Présences
- **Vue** : UNIQUEMENT présences de MES classes
- **Filtres** : Par date (calendrier), par classe
- **Actions** :
  - ✅ Voir présences par jour
  - ✅ Voir statistiques (présents/absents/retards)
- **Affichage** : Calendrier + Stats par jour
- **PAS d'export**
- **PAS de justification** (lecture seule)

**DIFFÉRENCES :**
- ❌ Prof ne peut PAS justifier absences
- ❌ Prof ne peut PAS exporter
- ❌ Prof voit UNIQUEMENT ses classes
- ✅ Prof a vue calendrier (Admin non)

---

## 📝 APPEL

### Admin > Appel
- ❌ **N'EXISTE PAS**
- Admin ne fait pas l'appel directement

### Prof > Appel
- ✅ **EXISTE** (`/prof/appel/[classeId]`)
- **Fonctionnalités** :
  - ✅ Enregistrer heure d'arrivée
  - ✅ Timer session cours (auto-fermeture)
  - ✅ Faire l'appel (Présent/Absent/Retard)
  - ✅ Ajouter durée retard
  - ✅ Liste élèves avec cases à cocher
  - ✅ Enregistrement en temps réel

**DIFFÉRENCES :**
- ✅ Fonctionnalité UNIQUE au Prof
- Admin n'a PAS cette interface

---

## 🎓 GROUPES/CLASSES

### Admin > Groupes
- **Actions** :
  - ✅ Créer groupe
  - ✅ Éditer groupe (nom, niveau, horaires, jours, professeur)
  - ✅ Supprimer groupe
  - ✅ Affecter professeur
  - ✅ Voir élèves du groupe
  - ✅ Gérer planning
- **Affichage** : Table avec TOUS les groupes
- **Fiche détaillée** : Infos complètes + liste élèves

### Prof > Classes
- ❌ **N'EXISTE PAS en section séparée**
- Classes visibles dans Dashboard uniquement
- **Lecture seule**

**DIFFÉRENCES :**
- ❌ Prof ne peut PAS gérer les classes
- ✅ Fonctionnalité ADMIN ONLY

---

## 👨‍🏫 PROFESSEURS

### Admin > Professeurs
- ✅ **EXISTE**
- **Actions** :
  - ✅ Créer professeur
  - ✅ Éditer professeur
  - ✅ Supprimer professeur
  - ✅ Créer compte professeur
  - ✅ Affecter classes
  - ✅ Voir statistiques heures
- **Table** : Tous les professeurs
- **Fiche détaillée** : Infos + classes + stats

### Prof
- ❌ **N'EXISTE PAS**
- Prof ne voit pas la liste des autres profs

**DIFFÉRENCES :**
- ✅ Fonctionnalité ADMIN ONLY

---

## ⏰ HEURES PROFESSEURS

### Admin > Heures Professeurs
- ✅ **EXISTE**
- **Vue** : TOUS les professeurs
- **Stats** :
  - Total sessions
  - Taux ponctualité
  - Sessions en retard
  - Retard moyen
- **Table** : Historique 30 jours (toutes sessions)
- **Par professeur** : Stats individuelles

### Prof
- ❌ **N'EXISTE PAS**
- Prof enregistre ses heures via interface Appel
- Pas de vue statistiques personnelles

**DIFFÉRENCES :**
- ✅ Fonctionnalité ADMIN ONLY
- Prof enregistre mais ne voit pas les stats

---

## 📥 INSCRIPTIONS

### Admin > Inscriptions
- ✅ **EXISTE**
- **Actions** :
  - ✅ Créer inscription (formulaire 5 étapes)
  - ✅ Voir inscriptions
  - ✅ Changer statut (en_attente → contacte → rdv_fixe → valide/refuse)
  - ✅ Approuver inscription
  - ✅ Voir statistiques par statut
- **Table** : Toutes les inscriptions
- **Filtres** : Par statut
- **Stats** : En attente, Contactée, RDV fixé, Validée, Refusée

### Prof
- ❌ **N'EXISTE PAS**

**DIFFÉRENCES :**
- ✅ Fonctionnalité ADMIN ONLY

---

## 📎 JUSTIFICATIONS

### Admin > Justifications
- ✅ **EXISTE**
- **Vue** : TOUTES les justifications
- **Actions** :
  - ✅ Voir justifications
  - ✅ Télécharger fichiers joints
  - ✅ Filtrer par statut
- **Table** : Élève, Date absence, Motif, Document, Statut

### Prof
- ❌ **N'EXISTE PAS**

**DIFFÉRENCES :**
- ✅ Fonctionnalité ADMIN ONLY

---

## 👪 PARENTS

### Admin > Parents
- ✅ **EXISTE**
- **Vue** : TOUS les parents/tuteurs
- **Table** : Nom, Prénom, Téléphones, Email, Enfants
- **Actions** :
  - ✅ Voir fiche parent
  - ✅ Voir enfants liés
  - ✅ Éditer coordonnées
- **Fiche détaillée** : Infos + liste enfants

### Prof
- ❌ **N'EXISTE PAS en section séparée**
- Infos parents visibles dans fiche élève uniquement

**DIFFÉRENCES :**
- ✅ Fonctionnalité ADMIN ONLY

---

## 🤝 PRISES EN CHARGE

### Admin > Prises en charge
- ✅ **EXISTE**
- **Vue** : Élèves nécessitant prise en charge
- **Actions** :
  - ✅ Voir élèves besoin prise en charge
  - ✅ Assigner élève à tuteur
  - ✅ Gérer relations

### Prof
- ❌ **N'EXISTE PAS**

**DIFFÉRENCES :**
- ✅ Fonctionnalité ADMIN ONLY

---

## 🎯 COMPORTEMENT

### Admin
- ❌ **N'EXISTE PAS en section séparée**
- Visible dans fiche élève uniquement

### Prof > Comportement
- ✅ **EXISTE**
- **Actions** :
  - ✅ Déduire points élève
  - ✅ Voir soldes classe
  - ✅ Sélectionner motif barème
  - ✅ Ajouter remarque
- **Affichage** : Liste élèves par classe avec soldes actuels
- **Barème** : Points prédéfinis par motif

**DIFFÉRENCES :**
- ✅ Fonctionnalité PROF ONLY (gestion active)
- Admin voit les résultats mais ne déduit pas

---

## 📖 RÉCITATIONS CORAN

### Admin
- ❌ **N'EXISTE PAS en section séparée**
- Visible dans fiche élève PDF uniquement

### Prof > Récitations
- ✅ **EXISTE**
- **Actions** :
  - ✅ Noter récitation élève
  - ✅ Sélectionner sourate
  - ✅ Sélectionner versets
  - ✅ Attribuer note
  - ✅ Voir historique
- **Affichage** : Liste élèves par classe
- **Stats** : Progression par élève

**DIFFÉRENCES :**
- ✅ Fonctionnalité PROF ONLY
- Admin ne gère pas les récitations

---

## 📦 ARCHIVES

### Admin > Archives
- ✅ **EXISTE**
- **Vue** : Données archivées années précédentes
- **Par élève** : Historique complet
- **Actions** :
  - ✅ Voir archives
  - ✅ Filtrer par année
  - ✅ Consulter historiques

### Prof
- ❌ **N'EXISTE PAS**

**DIFFÉRENCES :**
- ✅ Fonctionnalité ADMIN ONLY

---

## 📅 CYCLE SCOLAIRE

### Admin > Cycle scolaire
- ✅ **EXISTE**
- **Actions** :
  - ✅ Créer cycle
  - ✅ Définir dates début/fin
  - ✅ Activer cycle
  - ✅ Archiver cycle
- **Gestion** : Années scolaires

### Prof
- ❌ **N'EXISTE PAS**

**DIFFÉRENCES :**
- ✅ Fonctionnalité ADMIN ONLY

---

## ⚙️ PARAMÈTRES

### Admin > Paramètres
- **Sous-sections** :
  - ✅ **Comptes** : Créer/gérer comptes utilisateurs
  - ✅ **Nouveau compte** : Formulaire création
  - ✅ **Permissions** : Gérer rôles (admin/prof)
  - ✅ **Profil** : Infos admin
  - ✅ **Mot de passe** : Changer mdp

### Prof > Paramètres
- **Sous-sections** :
  - ✅ **Profil** : Infos personnelles (lecture seule)
  - ✅ **Mot de passe** : Changer mdp

**DIFFÉRENCES :**
- ❌ Prof ne peut PAS gérer comptes
- ❌ Prof ne peut PAS gérer permissions
- ❌ Prof ne peut PAS modifier son profil (lecture seule)

---

## 🎨 INTERFACE & UX

### Admin
- **Sidebar** : Navigation complète (20+ liens)
- **Couleurs** : Bleu professionnel
- **Layout** : Desktop-first
- **Breadcrumbs** : Oui

### Prof
- **Sidebar** : Navigation simplifiée (8 liens)
- **Couleurs** : Même thème
- **Layout** : Desktop-first
- **Breadcrumbs** : Non

**DIFFÉRENCES :**
- Admin a sidebar plus riche
- Prof a interface épurée

---

## 📊 RÉCAPITULATIF

### Fonctionnalités ADMIN ONLY
1. Inscriptions
2. Professeurs
3. Groupes/Classes (gestion)
4. Parents
5. Justifications
6. Prises en charge
7. Archives
8. Cycle scolaire
9. Heures professeurs (stats)
10. Permissions/Comptes
11. Export PDF élèves
12. Modification élèves

### Fonctionnalités PROF ONLY
1. Appel (interface)
2. Comportement (déduction points)
3. Récitations Coran (notation)
4. Notification cours proche
5. WhatsApp liens parents

### Fonctionnalités COMMUNES (avec restrictions Prof)
1. Dashboard (vue différente)
2. Élèves (Admin RW, Prof RO)
3. Présences (Admin RW + export, Prof RO)
4. Paramètres (Admin complet, Prof minimal)

---

## 🔐 PERMISSIONS

### Admin
- ✅ Lecture + Écriture TOUT
- ✅ Suppression
- ✅ Export données
- ✅ Gestion comptes
- ✅ Voir TOUTE l'école

### Prof
- ✅ Lecture UNIQUEMENT ses classes
- ✅ Écriture UNIQUEMENT :
  - Appel
  - Points comportement
  - Récitations
  - Ses heures d'arrivée
- ❌ PAS de suppression
- ❌ PAS d'export
- ❌ PAS de gestion comptes
- ❌ Voit UNIQUEMENT ses classes

---

**FIN DU RAPPORT**
