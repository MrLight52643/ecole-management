# Configuration de Déploiement - Résumé

## ✅ Fichiers créés et modifiés

### Fichiers Docker (racine du projet)

1. **`Dockerfile`** - Image Docker optimisée en 3 stages
   - Build standalone de Next.js
   - Image finale légère (Alpine Linux)
   - Healthcheck intégré

2. **`docker-compose.yml`** - Orchestration des conteneurs
   - Next.js App (port 3004)
   - PostgreSQL 16
   - Redis Cache
   - Service de backup automatique

3. **`.dockerignore`** - Optimisation du build
   - Exclusion de node_modules, .next, etc.
   - Réduction de la taille du contexte Docker

### Configuration Next.js

4. **`next.config.ts`** (modifié)
   - ✅ Ajout de `output: 'standalone'` pour Docker
   - Build optimisé pour production

### Variables d'environnement

5. **`.env.example`** (mis à jour)
   - ✅ Ajout de `DB_PASSWORD` pour PostgreSQL
   - ✅ Ajout des variables Docker
   - ✅ Correction RESEND → BREVO
   - Documentation améliorée

### CI/CD GitHub Actions

6. **`.github/workflows/deploy.yml`**
   - Build automatique de l'image Docker
   - Push vers GitHub Container Registry
   - Déploiement SSH sur le VPS
   - Health check après déploiement

### API Health Check

7. **`src/app/api/health/route.ts`**
   - Endpoint de santé pour monitoring
   - Utilisé par Docker et Nginx
   - Retourne status, uptime, version

### Documentation de déploiement

8. **`deployment/DEPLOYMENT_GUIDE.md`**
   - Guide complet étape par étape
   - Configuration Hetzner VPS
   - Installation Docker, Nginx, SSL
   - Migration base de données
   - Dépannage

9. **`deployment/README.md`**
   - Résumé rapide
   - Commandes utiles
   - Architecture

10. **`deployment/nginx.conf`**
    - Configuration Nginx complète
    - SSL/TLS moderne
    - Rate limiting
    - Cache optimisé
    - Headers de sécurité

### Scripts utiles

11. **`deployment/generate-vapid-keys.sh`**
    - Génération des clés VAPID
    - Pour les notifications push

12. **`deployment/deploy-local.sh`**
    - Test de déploiement local
    - Vérification avant production

### Backups

13. **`backups/.gitignore`**
    - Ignore les fichiers de backup
    - Garde le dossier dans Git

14. **`backups/.gitkeep`**
    - Maintient le dossier dans Git

### Git

15. **`.gitignore`** (mis à jour)
    - Ajout des exclusions Docker
    - Protection des fichiers sensibles

---

## 🎯 Prochaines étapes

### 1. Test local (recommandé)

```bash
# Générer les clés VAPID
./deployment/generate-vapid-keys.sh

# Copier et remplir .env
cp .env.example .env
nano .env

# Tester le déploiement local
./deployment/deploy-local.sh
```

### 2. Commiter les changements

```bash
git add .
git commit -m "feat: add Docker deployment configuration

- Add Dockerfile with multi-stage build
- Add docker-compose.yml with PostgreSQL and Redis
- Add GitHub Actions CI/CD workflow
- Add Nginx configuration
- Add health check endpoint
- Add comprehensive deployment guide
- Update next.config.ts for standalone mode
- Update .env.example with Docker variables"

git push origin main
```

### 3. Déploiement production

Suivez le guide: [deployment/DEPLOYMENT_GUIDE.md](./deployment/DEPLOYMENT_GUIDE.md)

**Checklist:**
- [ ] Acheter VPS Hetzner CPX21 (7.45€/mois)
- [ ] Configurer DNS du domaine
- [ ] Installer Docker sur le VPS
- [ ] Installer et configurer Nginx
- [ ] Cloner le dépôt sur le VPS
- [ ] Créer le fichier .env avec les vraies valeurs
- [ ] Lancer `docker compose up -d`
- [ ] Configurer SSL avec Certbot
- [ ] Configurer les secrets GitHub Actions
- [ ] Tester le déploiement automatique

---

## 📊 Architecture finale

```
┌─────────────────────────────────────────┐
│          Internet (HTTPS)               │
└──────────────┬──────────────────────────┘
               │
         ┌─────▼─────┐
         │   Nginx   │  (SSL, Rate Limiting, Cache)
         └─────┬─────┘
               │
    ┌──────────▼──────────────┐
    │   Docker Network        │
    │  ┌──────────────────┐   │
    │  │  Next.js App     │   │  Port 3004
    │  │  (2 replicas)    │   │
    │  └────────┬─────────┘   │
    │           │             │
    │  ┌────────▼─────────┐   │
    │  │  PostgreSQL 16   │   │
    │  └──────────────────┘   │
    │           │             │
    │  ┌────────▼─────────┐   │
    │  │  Redis Cache     │   │
    │  └──────────────────┘   │
    │           │             │
    │  ┌────────▼─────────┐   │
    │  │ Backup Service   │   │  (quotidien)
    │  └──────────────────┘   │
    └─────────────────────────┘
```

---

## 💰 Coût total

**VPS Hetzner CPX21:** 7.45€/mois (89.40€/an)
- 4 vCPU
- 8 GB RAM
- 80 GB NVMe SSD
- 20 TB bande passante
- Datacenter Allemagne (RGPD)

**Alternative économique:**
- CPX11 (2 vCPU, 4GB) à 4.15€/mois si < 400 utilisateurs

**Services gratuits:**
- GitHub Container Registry: Gratuit
- Let's Encrypt SSL: Gratuit
- GitHub Actions: 2000 min/mois gratuit

---

## 🔐 Secrets GitHub Actions à configurer

Dans votre dépôt GitHub → Settings → Secrets → Actions:

| Nom | Description | Exemple |
|-----|-------------|---------|
| `VPS_HOST` | IP du VPS Hetzner | `123.45.67.89` |
| `VPS_USER` | Utilisateur SSH | `root` |
| `VPS_SSH_KEY` | Clé privée SSH | `-----BEGIN OPENSSH...` |
| `NEXT_PUBLIC_SUPABASE_URL` | URL Supabase | `https://xxx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clé anon Supabase | `eyJhbGc...` |
| `NEXT_PUBLIC_APP_URL` | URL de l'app | `https://votre-domaine.com` |

---

## 🛠️ Commandes rapides

```bash
# Test local
./deployment/deploy-local.sh

# Générer clés VAPID
./deployment/generate-vapid-keys.sh

# Sur le VPS - voir les logs
docker compose logs -f app

# Sur le VPS - redémarrer
docker compose restart app

# Sur le VPS - backup manuel
docker compose exec postgres pg_dump -U ecole_user ecole_management > backup.sql
```

---

## 📞 Support

- **Documentation complète:** [deployment/DEPLOYMENT_GUIDE.md](./deployment/DEPLOYMENT_GUIDE.md)
- **Dépannage:** Section 11 du guide de déploiement
- **Issues GitHub:** Pour signaler des problèmes

---

## 🎉 Fonctionnalités

✅ **Déploiement automatique** via GitHub Actions
✅ **SSL/TLS** automatique avec Let's Encrypt
✅ **Backups quotidiens** de PostgreSQL
✅ **Health checks** pour monitoring
✅ **Rate limiting** anti-abus
✅ **Cache optimisé** pour les performances
✅ **Isolation** via Docker
✅ **Scalabilité** horizontale prête

---

Créé le: 2026-01-22
Version: 1.0.0
