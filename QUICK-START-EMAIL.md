# 🚀 Quick Start - Configuration Email Rendez-vous

## ⚡ Configuration Rapide (5 minutes)

### Étape 1 : Obtenir un mot de passe d'application Gmail

1. Aller sur https://myaccount.google.com/apppasswords
2. Se connecter avec votre compte Gmail
3. Créer un nouveau mot de passe d'application
4. **Copier le mot de passe** (16 caractères, format : `xxxx xxxx xxxx xxxx`)

### Étape 2 : Modifier le fichier `.env.local`

Ouvrir le fichier `.env.local` à la racine du projet et modifier ces lignes :

```bash
# Remplacer ces valeurs par vos propres identifiants :
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=votre-email@gmail.com                    # ← Votre email Gmail
SMTP_PASSWORD=xxxx xxxx xxxx xxxx                  # ← Mot de passe d'application (16 caractères)
SMTP_FROM_EMAIL=votre-email@gmail.com              # ← Même email
SMTP_FROM_NAME=École Coranique                     # ← Nom affiché dans l'email
```

### Étape 3 : Redémarrer le serveur

```bash
# Arrêter le serveur (Ctrl+C)
# Puis relancer :
npm run dev
```

### Étape 4 : Tester

**Option A - Test automatique (recommandé)**
```bash
npx tsx scripts/test-email.ts
```
Vous recevrez un email de test sur votre adresse Gmail.

**Option B - Test manuel**
1. Aller sur http://localhost:3004/admin/inscriptions
2. Cliquer sur le menu (⋮) d'une inscription
3. Choisir "Fixer un RDV"
4. Remplir la date/heure
5. Cliquer sur "Fixer le RDV"
6. ✅ Vérifier l'email reçu

---

## ✅ C'est tout !

L'email sera maintenant envoyé automatiquement à chaque fois que vous fixez un rendez-vous.

---

## 🆘 Problèmes courants

### "Authentication failed"
✅ Utilisez un **mot de passe d'application** Gmail, pas votre mot de passe normal

### "Configuration SMTP manquante"
✅ Vérifiez que vous avez bien modifié `.env.local` et redémarré le serveur

### Email non reçu
✅ Vérifiez le dossier **spam/courrier indésirable**
✅ Vérifiez que l'inscription a un `email_tuteur` renseigné

---

## 📚 Documentation complète

Pour plus de détails : `docs/CONFIGURATION-EMAIL.md`
