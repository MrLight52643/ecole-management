#!/bin/bash
set -e

# ==============================================
# Script de mise a jour - Ecole Management
# ==============================================

VERT='\033[0;32m'
JAUNE='\033[1;33m'
ROUGE='\033[0;31m'
CYAN='\033[0;36m'
NC='\033[0m'

APP_DIR="/opt/ecole-management/ecole-management"

echo -e "${CYAN}========================================${NC}"
echo -e "${CYAN}  Mise a jour Ecole Management${NC}"
echo -e "${CYAN}========================================${NC}"
echo ""

# Verifier que le repertoire existe
if [ ! -d "$APP_DIR/.git" ]; then
  echo -e "${ROUGE}Erreur : Depot git non trouve dans ${APP_DIR}${NC}"
  exit 1
fi

cd "$APP_DIR"

# ==============================================
# 1. Recuperer les dernieres modifications
# ==============================================
echo -e "${JAUNE}[1/5] Recuperation du code...${NC}"
ANCIEN_COMMIT=$(git rev-parse --short HEAD)
git pull origin main
NOUVEAU_COMMIT=$(git rev-parse --short HEAD)

if [ "$ANCIEN_COMMIT" = "$NOUVEAU_COMMIT" ]; then
  echo -e "${JAUNE}Aucune modification detectee (${ANCIEN_COMMIT}).${NC}"
  read -rp "Continuer quand meme ? (o/N) : " CONTINUER
  if [ "$CONTINUER" != "o" ] && [ "$CONTINUER" != "O" ]; then
    echo -e "${VERT}Mise a jour annulee.${NC}"
    exit 0
  fi
else
  echo -e "${VERT}Code mis a jour : ${ANCIEN_COMMIT} -> ${NOUVEAU_COMMIT}${NC}"
fi

# ==============================================
# 2. Rebuild Docker
# ==============================================
echo -e "${JAUNE}[2/5] Reconstruction de l'image Docker...${NC}"
docker compose build

# ==============================================
# 3. Executer les migrations
# ==============================================
echo -e "${JAUNE}[3/5] Execution des migrations...${NC}"

# Lire DB_PASSWORD depuis .env
DB_PASSWORD=$(grep '^DB_PASSWORD=' "$APP_DIR/.env" | cut -d= -f2-)

docker compose up -d postgres
# Attendre PostgreSQL
RETRIES=20
until docker compose exec postgres pg_isready -U ecole_user -d ecole_management -q 2>/dev/null || [ $RETRIES -eq 0 ]; do
  RETRIES=$((RETRIES - 1))
  sleep 2
done

if [ $RETRIES -eq 0 ]; then
  echo -e "${ROUGE}Erreur : PostgreSQL n'est pas pret.${NC}"
  exit 1
fi

# Executer les migrations via le conteneur migrate
docker compose run --rm migrate 2>/dev/null || {
  echo -e "${JAUNE}Service migrate non disponible, execution directe...${NC}"
  export DATABASE_URL="postgresql://ecole_user:${DB_PASSWORD}@localhost:5432/ecole_management"
  bash "$APP_DIR/migrations/migrate.sh"
}

# ==============================================
# 4. Redemarrer les services
# ==============================================
echo -e "${JAUNE}[4/5] Redemarrage des services...${NC}"
docker compose up -d

# ==============================================
# 5. Verification du healthcheck
# ==============================================
echo -e "${JAUNE}[5/5] Verification du healthcheck...${NC}"

RETRIES=15
HEALTHY=false
while [ $RETRIES -gt 0 ]; do
  STATUS=$(docker inspect --format='{{.State.Health.Status}}' ecole-app 2>/dev/null || echo "unknown")
  if [ "$STATUS" = "healthy" ]; then
    HEALTHY=true
    break
  fi
  RETRIES=$((RETRIES - 1))
  sleep 4
done

echo ""
if [ "$HEALTHY" = true ]; then
  echo -e "${CYAN}========================================${NC}"
  echo -e "${CYAN}  Mise a jour terminee !${NC}"
  echo -e "${CYAN}========================================${NC}"
  echo -e "  Version : ${VERT}${NOUVEAU_COMMIT}${NC}"
  echo -e "  Statut  : ${VERT}healthy${NC}"
else
  echo -e "${ROUGE}========================================${NC}"
  echo -e "${ROUGE}  ATTENTION : l'application ne repond pas${NC}"
  echo -e "${ROUGE}========================================${NC}"
  echo -e "  Verifiez les logs : docker compose logs -f app"
fi
echo ""
