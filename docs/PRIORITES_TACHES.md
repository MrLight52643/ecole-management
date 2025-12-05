# Priorités des Tâches

**Dernière mise à jour :** 4 décembre 2024

---

## 🔴 Urgent - En Cours

### 1. Corrections Techniques Build
**Statut :** 🚧 En cours de résolution (80% complété)
**Dernière mise à jour :** 4 décembre 2025 - 14h00

**Problème initial :**
- Erreurs de build TypeScript après implémentation du système d'archives
- Types database manquants ou incompatibles (champ `besoin_prise_en_charge` notamment)

**Actions réalisées :**
- [x] Régénérer les types TypeScript depuis Supabase (via MCP Supabase)
- [x] Créer types simplifiés dans `src/types/database.types.ts` avec tables essentielles :
  - `professeur_accounts` (Row/Insert/Update complets)
  - `professeurs` (Row/Insert/Update complets)
  - `eleves` (Row/Insert/Update avec besoin_prise_en_charge)
  - Enums `statut_eleve`
  - Fonctions PostgreSQL (get_user_role, is_admin_system, etc.)
- [x] ✅ **Erreur 1 résolue** : `besoin_prise_en_charge` existe maintenant dans types `eleves`
- [x] ✅ **Erreur 2 résolue** : Type `AccountWithDetails` maintenant correct (professeur_accounts complet)

**Actions réalisées (suite) :**
- [x] ✅ **Erreur 3 résolue** : `admin-system/layout.tsx:29` - Ajout typage explicite `.single<{ role: string }>()`

**Actions en cours :**
- [ ] **Erreur 4 (actuelle)** : `admin-system/page.tsx:13` - Type `never` pour `accounts?.filter((a) => a.actif)`
  - **Cause** : Même problème - typage Supabase mal inféré
  - **Solution prévue** : Typage explicite de la requête `getAllAccounts()`
  - **Fichier concerné** : `/src/app/admin-system/page.tsx` ligne 13-16

**Actions restantes :**
- [ ] Corriger le typage dans `admin-system/page.tsx`
- [ ] Relancer build complet pour détecter autres erreurs potentielles
- [ ] Vérifier que toutes les pages compilent sans erreurs (on progresse page par page)
- [ ] Tester les nouvelles pages (archives, paramètres, admin-system)

**Progression :** 4 erreurs résolues / estimation 5-6 erreurs au total
**Temps écoulé :** ~25 minutes
**Temps estimé restant :** 10-15 minutes

---

## 🟡 Haute Priorité

### 2. Export Données Global
**Statut :** ⏳ À faire

**Description :**
- Bouton admin pour exporter toutes les données (élèves, classes, professeurs, présences)
- Format Excel/CSV
- Utile pour backup manuel et conformité/inspection

**Ressources nécessaires :**
- Bibliothèque : `xlsx` ou `papaparse`
- Formatage données propre
- Gestion volumes (400-500 élèves)

**Temps estimé :** 1 jour

---

### 3. Tests Complets du Système d'Archives
**Statut :** ⏳ À faire

**Description :**
- Tester l'archivage/désarchivage d'élèves
- Vérifier que les données historiques sont préservées
- S'assurer que les élèves archivés n'apparaissent plus dans les listes actives
- Vérifier les permissions (seul admin peut archiver)

**Temps estimé :** 2-3 heures

---

### 4. Documentation Utilisateur
**Statut :** ⏳ À faire

**Description :**
- Guide d'utilisation pour les admins
- Guide pour les professeurs
- Guide pour les parents
- Documentation des nouvelles fonctionnalités (archives, contrôle inscriptions)

**Temps estimé :** 1 jour

---

## 🟢 Moyenne Priorité

### 5. Système d'Archivage Automatique en Juillet
**Statut :** 📋 Planifié

**Description :**
- Archiver automatiquement tous les élèves en juillet
- Système de nouvelle année scolaire
- Possibilité de réinscrire les élèves archivés

**Ressources nécessaires :**
- Cron job ou Supabase Edge Function
- Configuration du mois de déclenchement
- Interface admin pour gérer les années scolaires

**Temps estimé :** 2-3 jours

---

### 6. Amélioration UX Mobile
**Statut :** 📋 À planifier

**Description :**
- Optimiser l'interface pour les écrans tactiles
- Améliorer la navigation mobile pour les professeurs
- Tester sur différents appareils

**Temps estimé :** 2-3 jours

---

### 7. Statistiques Avancées Dashboard
**Statut :** 📋 À planifier

**Description :**
- Graphiques de tendances sur plusieurs mois
- Comparaison entre classes
- Taux de réussite et progression élèves
- Export des statistiques en PDF

**Temps estimé :** 3-4 jours

---

## 🔵 Basse Priorité (Phase Future)

### 8. API WhatsApp Messages Automatiques
**Statut :** 📋 Phase 3

**Description :**
- Configuration WhatsApp Business API pour envoi automatique
- Messages personnalisés (absence, retard, points, validation inscription)
- Templates messages approuvés Meta

**Ressources nécessaires :**
- Compte WhatsApp Business API (Meta ou Twilio)
- Système queue messages
- Gestion erreurs/échecs envoi

**Temps estimé :** 1 semaine

---

### 9. Campagnes Relance Automatisées
**Statut :** 📋 Phase 3

**Description :**
- Admin configure campagnes (inscriptions, rappels)
- Envoi groupé messages personnalisés
- Suivi ouvertures/réponses

**Temps estimé :** 2 semaines

---

### 10. Système Récompenses Positif
**Statut :** 📋 Phase 3

**Description :**
- Détection automatique succès prolongé élève
- Alerte prof pour recommander récompense
- Historique récompenses élève

**Temps estimé :** 1 semaine

---

### 11. Statut Temps Réel Parent
**Statut :** 💡 Moonshot

**Description :**
- Parents voient badge temps réel "En classe" / "Absent" / "En retard"
- Notification instantanée changement statut
- Infrastructure temps réel (WebSockets ou Supabase Realtime)

**Temps estimé :** 2-3 semaines

---

### 12. Application Mobile Native
**Statut :** 💡 Moonshot

**Description :**
- Transformer PWA en app native (iOS + Android)
- Notifications push riches
- Mode hors-ligne pour professeurs
- Widget iOS/Android

**Temps estimé :** 2-3 mois

---

## 📊 Légende des Statuts

- 🔴 **Urgent** : À faire immédiatement, bloquant
- 🟡 **Haute priorité** : Important, à faire rapidement
- 🟢 **Moyenne priorité** : Amélioration notable
- 🔵 **Basse priorité** : Nice to have, futur
- 💡 **Moonshot** : Idées ambitieuses, long terme

- 🚧 **En cours** : Travail actif en ce moment
- ⏳ **À faire** : Prochaine sur la liste
- 📋 **Planifié** : Besoin de planification détaillée
- 💡 **Idée** : Concept à explorer

---

## 🎯 Focus Actuel

**Cette semaine :**
1. ✅ Système d'archives élèves
2. ✅ Contrôle inscriptions
3. ✅ Réinitialisation mensuelle comportement
4. 🚧 Corrections build TypeScript
5. ⏳ Tests système d'archives

**Semaine prochaine :**
1. Export données global
2. Documentation utilisateur
3. Amélioration UX mobile
4. Planification archivage automatique juillet

---

**Note :** Cette liste est mise à jour régulièrement selon les priorités et les besoins de l'école.
