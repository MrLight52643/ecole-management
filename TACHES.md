# Tâches à faire

## Envoi d'email automatique lors de la fixation d'un rendez-vous

### Contexte
Lorsqu'un admin fixe un rendez-vous pour une inscription (changement de statut vers "rdv_fixe"), un email automatique doit être envoyé au tuteur/parent pour confirmer le rendez-vous.

### Fonctionnalité à implémenter
- Détecter le changement de statut d'une inscription vers "rdv_fixe"
- Envoyer un email automatique au tuteur (email_tuteur)
- L'email doit contenir :
  - Confirmation du rendez-vous
  - Date et heure (si disponibles)
  - Informations de contact de l'école
  - Nom de l'élève concerné

### Implémentation technique
1. Ajouter une fonction d'envoi d'email (utiliser Supabase Edge Functions ou Resend/SendGrid)
2. Modifier l'action qui met à jour le statut de l'inscription
3. Déclencher l'envoi d'email après la mise à jour réussie du statut

### Fichiers concernés
- `/mnt/c/Users/oka26/ecole-management/src/lib/actions/inscriptions.ts` (action de mise à jour du statut)
- Potentiellement créer un nouveau fichier pour la gestion des emails

### Statut
⏳ **À faire**

---

## Filtrage des formules d'inscription selon le rôle admin

### Contexte
Dans le formulaire d'inscription (`creer-inscription-modal.tsx`), les admins doivent voir uniquement les formules correspondant à leur département.

### Règles de filtrage
- **Admin Coran** : Peut voir uniquement
  - Coran Homme
  - Coran Femme
  - Coran Enfant
  - ❌ Ne voit PAS "Arabe"

- **Admin Arabe** : Peut voir uniquement
  - Arabe
  - ❌ Ne voit PAS "Coran Homme", "Coran Femme", "Coran Enfant"

### Fichiers modifiés
- `/mnt/c/Users/oka26/ecole-management/src/lib/helpers/organisation.ts` - Ajout de `getCurrentUserOrganisationType()`
- `/mnt/c/Users/oka26/ecole-management/src/app/admin/inscriptions/creer-inscription-modal.tsx` - Filtrage des formules
- `/mnt/c/Users/oka26/ecole-management/src/app/admin/inscriptions/page.tsx` - Passage du type d'organisation

### Statut
✅ **Terminé** - Filtrage implémenté avec succès
