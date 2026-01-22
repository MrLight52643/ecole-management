# Guide de Déploiement - Ecole Management

Guide complet pour déployer l'application sur un VPS Hetzner avec Docker.

## 📋 Table des matières

1. [Prérequis](#prérequis)
2. [Achat et configuration du VPS Hetzner](#1-achat-et-configuration-du-vps-hetzner)
3. [Configuration du domaine](#2-configuration-du-domaine)
4. [Installation de Docker sur le VPS](#3-installation-de-docker-sur-le-vps)
5. [Installation et configuration de Nginx](#4-installation-et-configuration-de-nginx)
6. [Déploiement de l'application](#5-déploiement-de-lapplication)
7. [Configuration SSL avec Let's Encrypt](#6-configuration-ssl-avec-lets-encrypt)
8. [Configuration GitHub Actions](#7-configuration-github-actions)
9. [Migration de la base de données](#8-migration-de-la-base-de-données-optionnel)
10. [Configuration du cron job](#9-configuration-du-cron-job)
11. [Commandes utiles](#10-commandes-utiles)
12. [Dépannage](#11-dépannage)

---

## Prérequis

- Un compte GitHub avec votre code source
- Un nom de domaine (ex: mosquee-omar.fr)
- Une carte bancaire pour Hetzner
- Accès SSH à votre machine locale

---

## 1. Achat et configuration du VPS Hetzner

### 1.1 Créer un compte Hetzner

1. Allez sur https://www.hetzner.com/cloud
2. Cliquez sur "Sign up"
3. Remplissez vos informations

### 1.2 Commander un serveur

1. Dans le panneau Cloud, cliquez sur "New Project"
2. Nommez-le "ecole-management"
3. Cliquez sur "Add Server"
4. **Configuration recommandée:**
   - Location: Nuremberg, Germany (ou Falkenstein)
   - Image: Ubuntu 24.04
   - Type: **CPX21** (4 vCPU, 8 GB RAM, 80 GB NVMe)
   - Prix: **7.45€/mois**
   - Networking: IPv4 + IPv6
   - SSH Key: Ajoutez votre clé publique SSH (voir ci-dessous)

### 1.3 Générer une clé SSH (si vous n'en avez pas)

Sur votre machine locale:

```bash
# Générer une nouvelle clé SSH
ssh-keygen -t ed25519 -C "votre@email.com"

# Afficher la clé publique
cat ~/.ssh/id_ed25519.pub
```

Copiez cette clé et ajoutez-la dans Hetzner lors de la création du serveur.

### 1.4 Premier accès au serveur

```bash
# Remplacez <IP_VPS> par l'IP affichée dans Hetzner
ssh root@<IP_VPS>
```

---

## 2. Configuration du domaine

### 2.1 Configurer les DNS

Dans votre registrar de domaine (OVH, Gandi, etc.), ajoutez ces enregistrements DNS:

```
Type    Nom                 Valeur
A       @                   <IP_VPS>
A       www                 <IP_VPS>
AAAA    @                   <IPv6_VPS>
AAAA    www                 <IPv6_VPS>
```

**Temps de propagation:** 5 minutes à 24 heures

### 2.2 Vérifier la propagation DNS

```bash
# Sur votre machine locale
nslookup votre-domaine.com
dig votre-domaine.com
```

---

## 3. Installation de Docker sur le VPS

Connectez-vous au VPS et exécutez:

```bash
# Mise à jour système
apt update && apt upgrade -y

# Installation Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh

# Installation Docker Compose
apt install -y docker-compose-plugin

# Vérification
docker --version
docker compose version

# Démarrage automatique de Docker
systemctl enable docker
systemctl start docker
```

---

## 4. Installation et configuration de Nginx

### 4.1 Installation

```bash
apt install -y nginx certbot python3-certbot-nginx
```

### 4.2 Configuration

```bash
# Créer la configuration
nano /etc/nginx/sites-available/ecole-management
```

Copiez le contenu du fichier `deployment/nginx.conf` de ce dépôt, puis:

**IMPORTANT:** Remplacez toutes les occurrences de `votre-domaine.com` par votre vrai domaine.

```bash
# Activer le site
ln -s /etc/nginx/sites-available/ecole-management /etc/nginx/sites-enabled/

# Supprimer la config par défaut
rm /etc/nginx/sites-enabled/default

# Tester la configuration
nginx -t

# Recharger Nginx
systemctl reload nginx
```

---

## 5. Déploiement de l'application

### 5.1 Créer la structure

```bash
# Créer le répertoire
mkdir -p /opt/ecole-management
cd /opt/ecole-management

# Créer le dossier backups
mkdir -p backups
```

### 5.2 Cloner le dépôt

```bash
# Remplacez par votre URL de dépôt
git clone https://github.com/votre-user/ecole-management.git .
```

### 5.3 Configurer les variables d'environnement

```bash
# Copier l'exemple
cp .env.example .env

# Éditer le fichier
nano .env
```

**Variables à remplir obligatoirement:**

```bash
# Base de données - générer un mot de passe fort
DB_PASSWORD=$(openssl rand -base64 32)

# Supabase (copiez depuis votre dashboard Supabase)
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbG...
SUPABASE_SERVICE_ROLE_KEY=eyJhbG...

# Email Brevo (https://app.brevo.com/settings/keys/api)
BREVO_API_KEY=xkeysib-xxx
BREVO_FROM_EMAIL=noreply@votre-domaine.com
BREVO_FROM_NAME=Mosquée Omar

# Push Notifications (générer avec: npx web-push generate-vapid-keys)
NEXT_PUBLIC_VAPID_PUBLIC_KEY=BKxx...
VAPID_PRIVATE_KEY=xxx...
VAPID_SUBJECT=mailto:admin@votre-domaine.com

# App
NEXT_PUBLIC_APP_URL=https://votre-domaine.com
```

**Pour générer les clés VAPID:**

```bash
npx web-push generate-vapid-keys
```

### 5.4 Lancer les conteneurs

```bash
# Lancer tous les services
docker compose up -d

# Vérifier les logs
docker compose logs -f app
```

**Attendez que le build se termine (5-10 minutes la première fois).**

### 5.5 Vérifier le fonctionnement

```bash
# Vérifier les conteneurs
docker compose ps

# Tester le health check
curl http://localhost:3004/api/health
```

Vous devriez voir: `{"status":"ok",...}`

---

## 6. Configuration SSL avec Let's Encrypt

### 6.1 Temporaire: Commenter les lignes SSL dans Nginx

Avant d'obtenir le certificat, modifiez `/etc/nginx/sites-available/ecole-management`:

```bash
nano /etc/nginx/sites-available/ecole-management
```

Commentez ces lignes (ajoutez # devant):

```nginx
# ssl_certificate /etc/letsencrypt/live/votre-domaine.com/fullchain.pem;
# ssl_certificate_key /etc/letsencrypt/live/votre-domaine.com/privkey.pem;
# ssl_trusted_certificate /etc/letsencrypt/live/votre-domaine.com/chain.pem;
```

```bash
# Recharger Nginx
systemctl reload nginx
```

### 6.2 Obtenir le certificat SSL

```bash
# Remplacez votre@email.com et votre-domaine.com
certbot --nginx -d votre-domaine.com -d www.votre-domaine.com \
  --email votre@email.com \
  --agree-tos \
  --no-redirect

# Certbot va automatiquement décommenter les lignes SSL
```

### 6.3 Remettre la configuration complète

```bash
# Éditez à nouveau la config
nano /etc/nginx/sites-available/ecole-management
```

Décommentez les 3 lignes SSL (retirez les #), puis:

```bash
# Tester la configuration
nginx -t

# Recharger Nginx
systemctl reload nginx
```

### 6.4 Tester le renouvellement automatique

```bash
certbot renew --dry-run
```

Le renouvellement est automatique (cron job créé par Certbot).

### 6.5 Tester HTTPS

Ouvrez votre navigateur: `https://votre-domaine.com`

---

## 7. Configuration GitHub Actions

### 7.1 Activer GitHub Container Registry

1. Allez sur votre dépôt GitHub
2. Settings → Actions → General
3. Workflow permissions → Read and write permissions
4. Cochez "Allow GitHub Actions to create and approve pull requests"
5. Save

### 7.2 Générer une clé SSH pour GitHub Actions

Sur le VPS:

```bash
# Générer une nouvelle clé dédiée
ssh-keygen -t ed25519 -C "github-actions" -f ~/.ssh/github-actions

# Ajouter la clé publique aux authorized_keys
cat ~/.ssh/github-actions.pub >> ~/.ssh/authorized_keys

# Afficher la clé PRIVÉE (à copier)
cat ~/.ssh/github-actions
```

**IMPORTANT:** Copiez toute la clé privée (de `-----BEGIN` à `-----END`).

### 7.3 Ajouter les secrets GitHub

1. Allez sur votre dépôt → Settings → Secrets and variables → Actions
2. Cliquez sur "New repository secret"
3. Ajoutez ces secrets:

| Nom | Valeur |
|-----|--------|
| `VPS_HOST` | Adresse IP de votre VPS |
| `VPS_USER` | `root` |
| `VPS_SSH_KEY` | Clé privée copiée ci-dessus |
| `NEXT_PUBLIC_SUPABASE_URL` | Votre URL Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Votre clé anon Supabase |
| `NEXT_PUBLIC_APP_URL` | `https://votre-domaine.com` |

### 7.4 Tester le déploiement automatique

```bash
# Sur votre machine locale
git add .
git commit -m "test: deploy pipeline"
git push origin main
```

1. Allez sur GitHub → Actions
2. Suivez le workflow "Deploy to Hetzner VPS"
3. Si tout est vert ✅, c'est réussi!

---

## 8. Migration de la base de données (optionnel)

Si vous voulez migrer de Supabase vers PostgreSQL local:

### 8.1 Export depuis Supabase

```bash
# Sur votre machine locale
npx supabase login
npx supabase db dump -f backup.sql
```

### 8.2 Upload sur le VPS

```bash
scp backup.sql root@<IP_VPS>:/opt/ecole-management/backups/
```

### 8.3 Import dans PostgreSQL

```bash
# Sur le VPS
cd /opt/ecole-management
docker compose exec -T postgres psql -U ecole_user -d ecole_management < backups/backup.sql
```

### 8.4 Mettre à jour .env

```bash
nano .env
```

Modifiez `DATABASE_URL`:

```bash
DATABASE_URL=postgresql://ecole_user:${DB_PASSWORD}@postgres:5432/ecole_management
```

```bash
# Redémarrer l'app
docker compose restart app
```

---

## 9. Configuration du cron job

Pour les notifications quotidiennes:

```bash
# Éditer le crontab
crontab -e
```

Ajoutez cette ligne (notifications à 8h):

```cron
0 8 * * * curl -X GET http://localhost:3004/api/notifications/inscriptions-en-attente
```

Vérifier:

```bash
# Lister les crons
crontab -l

# Vérifier les logs du cron
grep CRON /var/log/syslog
```

---

## 10. Commandes utiles

### Docker

```bash
# Voir les logs
docker compose logs -f app

# Redémarrer un service
docker compose restart app

# Rebuild complet
docker compose up -d --build

# État des conteneurs
docker compose ps

# Utiliser psql
docker compose exec postgres psql -U ecole_user -d ecole_management

# Stats des ressources
docker stats
```

### Nginx

```bash
# Tester la config
nginx -t

# Recharger
systemctl reload nginx

# Redémarrer
systemctl restart nginx

# Voir les logs
tail -f /var/log/nginx/ecole-error.log
tail -f /var/log/nginx/ecole-access.log
```

### Base de données

```bash
# Backup manuel
docker compose exec postgres pg_dump -U ecole_user ecole_management > backup_$(date +%Y%m%d).sql

# Restaurer un backup
docker compose exec -T postgres psql -U ecole_user -d ecole_management < backup_20260121.sql

# Voir les backups automatiques
ls -lh backups/
```

### SSL

```bash
# Renouveler manuellement
certbot renew

# Vérifier les certificats
certbot certificates

# Tester le renouvellement
certbot renew --dry-run
```

---

## 11. Dépannage

### L'application ne démarre pas

```bash
# Voir les logs détaillés
docker compose logs app

# Vérifier les variables d'environnement
docker compose exec app env | grep NEXT_PUBLIC

# Reconstruire l'image
docker compose up -d --build
```

### Erreur 502 Bad Gateway

```bash
# Vérifier que l'app tourne
curl http://localhost:3004/api/health

# Vérifier Nginx
nginx -t
systemctl status nginx

# Redémarrer Nginx
systemctl restart nginx
```

### Problème de mémoire

```bash
# Vérifier l'utilisation RAM
free -h

# Si insuffisant, redémarrer les services
docker compose restart
```

### Base de données inaccessible

```bash
# Vérifier que PostgreSQL tourne
docker compose ps postgres

# Voir les logs
docker compose logs postgres

# Se connecter manuellement
docker compose exec postgres psql -U ecole_user -d ecole_management
```

### SSL ne fonctionne pas

```bash
# Vérifier les certificats
certbot certificates

# Vérifier la config Nginx
cat /etc/nginx/sites-available/ecole-management | grep ssl

# Forcer le renouvellement
certbot renew --force-renewal
```

---

## 🎉 Félicitations!

Votre application est maintenant déployée sur votre VPS Hetzner.

### Prochaines étapes recommandées:

1. **Monitoring:**
   - Installer Uptime Kuma pour surveiller l'uptime
   - Configurer des alertes email

2. **Backups:**
   - Configurer une sauvegarde externe (Backblaze B2, AWS S3)
   - Tester la restauration des backups

3. **Sécurité:**
   - Configurer un firewall UFW
   - Installer Fail2Ban pour bloquer les tentatives de brute force
   - Désactiver l'accès SSH par mot de passe

4. **Performance:**
   - Activer la compression Brotli dans Nginx
   - Configurer un CDN (Cloudflare gratuit)

---

## 📞 Support

En cas de problème:
1. Vérifiez les logs: `docker compose logs -f`
2. Consultez la section Dépannage ci-dessus
3. Ouvrez une issue sur GitHub

---

**Coût total:** 7.45€/mois (VPS Hetzner CPX21)

**Alternative économique:** CPX11 (2 vCPU, 4GB RAM) à 4.15€/mois si moins de 400 utilisateurs
