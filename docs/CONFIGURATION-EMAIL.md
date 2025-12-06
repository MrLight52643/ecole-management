# 📧 Configuration Email - Envoi Automatique

**Date:** 6 décembre 2025
**Fonctionnalité:** Envoi automatique d'emails lors de la fixation de rendez-vous d'inscription

---

## 🎯 Fonctionnalité Implémentée

Lorsqu'un administrateur fixe ou modifie un rendez-vous d'inscription depuis l'interface `/admin/inscriptions`, un **email automatique** est envoyé au tuteur pour l'informer de la date et heure du rendez-vous.

### Déclencheurs
- ✅ Clic sur "Fixer un RDV" depuis le menu d'actions d'une inscription
- ✅ Modification d'un rendez-vous existant (re-fixation)

### Contenu de l'email
- 📋 Informations sur l'élève (prénom, nom)
- 📅 Date et heure du rendez-vous (formatée en français)
- 📝 Notes optionnelles ajoutées par l'admin
- 📑 Formule d'inscription
- ℹ️ Liste des documents à apporter

---

## ⚙️ Configuration SMTP

### Prérequis
L'envoi d'emails nécessite un compte SMTP. Voici les options recommandées :

#### Option 1 : Gmail (Recommandé)
1. **Créer un mot de passe d'application** :
   - Aller sur https://myaccount.google.com/apppasswords
   - Créer un nouveau mot de passe d'application
   - Copier le mot de passe généré (16 caractères)

2. **Configuration `.env.local`** :
   ```bash
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=votre-email@gmail.com
   SMTP_PASSWORD=xxxx xxxx xxxx xxxx  # Mot de passe d'application (16 caractères)
   SMTP_FROM_EMAIL=votre-email@gmail.com
   SMTP_FROM_NAME=École Coranique
   ```

#### Option 2 : Outlook/Hotmail
```bash
SMTP_HOST=smtp.office365.com
SMTP_PORT=587
SMTP_USER=votre-email@outlook.com
SMTP_PASSWORD=votre-mot-de-passe
SMTP_FROM_EMAIL=votre-email@outlook.com
SMTP_FROM_NAME=École Coranique
```

#### Option 3 : Serveur SMTP personnalisé
```bash
SMTP_HOST=smtp.votre-serveur.com
SMTP_PORT=587  # ou 465 pour SSL
SMTP_USER=votre-utilisateur
SMTP_PASSWORD=votre-mot-de-passe
SMTP_FROM_EMAIL=noreply@votre-domaine.com
SMTP_FROM_NAME=École Coranique
```

---

## 📝 Étapes d'Installation

### 1. Installer les dépendances
Les packages nécessaires ont déjà été installés :
```bash
npm install nodemailer
npm install --save-dev @types/nodemailer
```

### 2. Configurer les variables d'environnement
Modifier le fichier `.env.local` à la racine du projet :

```bash
# Email Configuration (SMTP - Nodemailer)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=votre-email@gmail.com
SMTP_PASSWORD=votre-mot-de-passe-application
SMTP_FROM_EMAIL=votre-email@gmail.com
SMTP_FROM_NAME=École Coranique
```

⚠️ **Important** : Remplacez les valeurs par vos propres identifiants SMTP.

### 3. Redémarrer le serveur de développement
```bash
npm run dev
```

---

## 🧪 Test de la Fonctionnalité

### Test complet
1. Aller sur `/admin/inscriptions`
2. Sélectionner une inscription avec un email tuteur valide
3. Cliquer sur le menu actions (⋮) puis "Fixer un RDV"
4. Renseigner la date/heure et les notes (optionnel)
5. Cliquer sur "Fixer le RDV"
6. Vérifier :
   - ✅ Toast de confirmation "Rendez-vous fixé et email envoyé avec succès !"
   - ✅ Email reçu dans la boîte du tuteur

### En cas d'erreur
Si l'email n'est pas envoyé, un toast d'avertissement s'affiche :
- 🟡 "Rendez-vous fixé mais erreur email : [détails de l'erreur]"
- Le rendez-vous est quand même enregistré
- Vérifier les logs de la console pour plus de détails

---

## 🗂️ Fichiers Créés/Modifiés

### Nouveaux fichiers
```
src/lib/email/
├── mailer.ts                           # Utilitaire Nodemailer (sendEmail, verifySmtpConnection)
└── templates/
    └── rendez-vous.ts                  # Template HTML email rendez-vous

src/lib/actions/
└── emails.ts                           # Action serveur sendRendezVousEmail
```

### Fichiers modifiés
```
.env.local                              # Variables SMTP ajoutées
src/app/admin/inscriptions/
└── inscription-actions.tsx             # Intégration envoi email dans handleFixerRdv
```

---

## 🔧 Fonctions Disponibles

### `sendEmail(options)` - `src/lib/email/mailer.ts`
Fonction utilitaire générique pour envoyer un email.

**Paramètres** :
```typescript
{
  to: string;        // Email destinataire
  subject: string;   // Sujet de l'email
  html: string;      // Contenu HTML
  text?: string;     // Contenu texte brut (optionnel)
}
```

**Retour** :
```typescript
{ success: true, messageId: string } | { success: false, error: string }
```

### `sendRendezVousEmail(params)` - `src/lib/actions/emails.ts`
Action serveur spécifique pour envoyer un email de rendez-vous.

**Paramètres** :
```typescript
{
  inscription: Tables<'inscriptions'>;
  dateRendezVous: string;  // ISO string
  notes?: string;
}
```

### `verifySmtpConnection()` - `src/lib/email/mailer.ts`
Vérifie la connexion SMTP (utile pour debug).

---

## 🐛 Résolution de Problèmes

### Erreur : "Configuration SMTP manquante"
✅ **Solution** : Vérifier que toutes les variables SMTP sont définies dans `.env.local`

### Erreur : "Authentication failed"
✅ **Solution (Gmail)** : Utiliser un mot de passe d'application au lieu du mot de passe du compte
✅ **Solution (Outlook)** : Activer "Autoriser les applications moins sécurisées"

### Erreur : "Connection timeout"
✅ **Solution** : Vérifier le pare-feu ou le port SMTP (587 ou 465)

### Email non reçu mais pas d'erreur
✅ **Vérifier** : Dossier spam/courrier indésirable
✅ **Vérifier** : Que `email_tuteur` est bien renseigné dans l'inscription

### Email manquant pour un tuteur
⚠️ **Comportement** : Si `email_tuteur` est `null`, l'email n'est pas envoyé
✅ **Message** : "Aucun email renseigné pour le tuteur. Email non envoyé."
✅ **Impact** : Le rendez-vous est quand même enregistré

---

## 📊 Logs et Monitoring

### Logs dans la console
```bash
# Succès
✅ Email envoyé avec succès: <message-id>
✅ Email de RDV envoyé à tuteur@email.com pour Prénom Nom

# Avertissement
⚠️ Email tuteur manquant pour l'inscription: <id>

# Erreur
❌ Erreur lors de l'envoi de l'email: <détails>
❌ Configuration SMTP manquante dans .env.local
```

---

## 🚀 Améliorations Futures

### Phase suivante (optionnel)
- [ ] Ajouter envoi email lors de validation/refus d'inscription
- [ ] Templates emails pour autres notifications (absences, justifications)
- [ ] Historique des emails envoyés (table `emails_log`)
- [ ] Service email professionnel (SendGrid, Resend) pour meilleure délivrabilité
- [ ] Pièces jointes (PDF récapitulatif, règlement intérieur)
- [ ] Preview de l'email avant envoi
- [ ] Envoi en masse (notifications groupées)

---

## 📞 Support

### En cas de problème
1. Vérifier les logs de la console Next.js
2. Tester la connexion SMTP avec `verifySmtpConnection()`
3. Vérifier que le fichier `.env.local` est correctement configuré
4. S'assurer que le serveur est redémarré après modification du `.env.local`

---

**Dernière mise à jour** : 6 décembre 2025
**Auteur** : James (Dev Agent)
**Version** : 1.0.0
