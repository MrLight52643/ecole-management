# Déploiement Docker

Configuration complète pour déployer l'application sur un VPS Hetzner avec Docker.

## 📚 Documentation

Consultez le guide complet: [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md)

## 🚀 Quick Start

### Local (développement)

```bash
# Copier les variables d'environnement
cp .env.example .env

# Éditer et remplir les variables
nano .env

# Lancer les conteneurs
docker compose up -d

# Voir les logs
docker compose logs -f app
```

Accès: http://localhost:3004

### Production (VPS)

1. **Hetzner:** Louer un VPS CPX21 (7.45€/mois)
2. **DNS:** Pointer votre domaine vers l'IP du VPS
3. **VPS:** Suivre [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md)
4. **GitHub Actions:** Configurer les secrets
5. **Push:** Chaque push sur `main` déploie automatiquement

## 📁 Fichiers

- `DEPLOYMENT_GUIDE.md` - Guide complet étape par étape
- `nginx.conf` - Configuration Nginx de référence
- `docker-compose.yml` - Orchestration des conteneurs (à la racine)
- `Dockerfile` - Build de l'application (à la racine)

## 🛠️ Commandes utiles

```bash
# Redémarrer l'application
docker compose restart app

# Rebuild complet
docker compose up -d --build

# Voir les logs
docker compose logs -f app

# Backup base de données
docker compose exec postgres pg_dump -U ecole_user ecole_management > backup.sql

# Restaurer backup
docker compose exec -T postgres psql -U ecole_user -d ecole_management < backup.sql

# État des conteneurs
docker compose ps

# Utilisation ressources
docker stats
```

## 🔐 Sécurité

- SSL/TLS automatique via Let's Encrypt
- Rate limiting via Nginx
- Headers de sécurité (HSTS, CSP, etc.)
- Isolation des conteneurs Docker
- Backups automatiques quotidiens

## 💰 Coût

**VPS Hetzner CPX21:** 7.45€/mois
- 4 vCPU
- 8 GB RAM
- 80 GB NVMe SSD
- 20 TB trafic

**Alternative économique:** CPX11 à 4.15€/mois (2 vCPU, 4GB RAM) si < 400 utilisateurs

## 📊 Architecture

```
Internet → Nginx (SSL) → Docker Network
                            ├── Next.js App (port 3004)
                            ├── PostgreSQL 16
                            ├── Redis Cache
                            └── Backup Service
```

## 🔄 CI/CD

GitHub Actions automatise:
1. Build de l'image Docker
2. Push vers GitHub Container Registry
3. Déploiement SSH sur le VPS
4. Redémarrage de l'application
5. Health check

Déclenchement: Push sur `main` ou manuel via Actions

## 📞 Support

Voir le guide de dépannage dans [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md#11-dépannage)
