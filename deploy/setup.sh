#!/bin/bash
set -e

# ==============================================
# Script d'installation - Ecole Management
# Pour VPS Ubuntu/Debian vierge
# ==============================================

VERT='\033[0;32m'
JAUNE='\033[1;33m'
ROUGE='\033[0;31m'
CYAN='\033[0;36m'
NC='\033[0m'

INSTALL_DIR="/opt/ecole-management"

echo -e "${CYAN}========================================${NC}"
echo -e "${CYAN}  Installation Ecole Management${NC}"
echo -e "${CYAN}========================================${NC}"
echo ""

# ==============================================
# 1. Verifier/installer Docker et Docker Compose
# ==============================================
echo -e "${JAUNE}[1/10] Verification de Docker...${NC}"

if ! command -v docker &> /dev/null; then
  echo -e "${JAUNE}Docker non trouve. Installation...${NC}"
  apt-get update -qq
  apt-get install -y -qq ca-certificates curl gnupg
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  chmod a+r /etc/apt/keyrings/docker.gpg

  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | tee /etc/apt/sources.list.d/docker.list > /dev/null
  apt-get update -qq
  apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  echo -e "${VERT}Docker installe.${NC}"
else
  echo -e "${VERT}Docker deja installe : $(docker --version)${NC}"
fi

if ! docker compose version &> /dev/null; then
  echo -e "${ROUGE}Erreur : Docker Compose plugin non disponible.${NC}"
  exit 1
fi
echo -e "${VERT}Docker Compose : $(docker compose version --short)${NC}"

# ==============================================
# 2. Creer le repertoire d'installation
# ==============================================
echo -e "${JAUNE}[2/10] Preparation du repertoire ${INSTALL_DIR}...${NC}"
mkdir -p "$INSTALL_DIR"

# ==============================================
# 3. Cloner le repo
# ==============================================
echo -e "${JAUNE}[3/10] Clonage du depot git...${NC}"

if [ -d "$INSTALL_DIR/ecole-management/.git" ]; then
  echo -e "${VERT}Depot deja clone dans ${INSTALL_DIR}/ecole-management${NC}"
else
  REPO_URL="${1:-}"
  if [ -z "$REPO_URL" ]; then
    read -rp "URL du depot git (ex: git@github.com:user/ecole-management.git) : " REPO_URL
  fi
  if [ -z "$REPO_URL" ]; then
    echo -e "${ROUGE}Erreur : URL du depot requise.${NC}"
    exit 1
  fi
  git clone "$REPO_URL" "$INSTALL_DIR/ecole-management"
fi

APP_DIR="$INSTALL_DIR/ecole-management"
cd "$APP_DIR"

# ==============================================
# 4. Copier le template de configuration
# ==============================================
echo -e "${JAUNE}[4/10] Configuration de l'environnement...${NC}"

if [ -f "$APP_DIR/.env" ]; then
  echo -e "${JAUNE}Un fichier .env existe deja. On le conserve.${NC}"
  echo -e "${JAUNE}Supprimez-le et relancez ce script pour reconfigurer.${NC}"
else
  cp "$APP_DIR/deploy/config.template" "$APP_DIR/.env"
  echo -e "${VERT}Fichier .env cree depuis le template.${NC}"
fi

# ==============================================
# 5. Generer les secrets automatiques
# ==============================================
echo -e "${JAUNE}[5/10] Generation des secrets...${NC}"

DB_PASSWORD=$(openssl rand -base64 32 | tr -d '=+/' | head -c 40)
NEXTAUTH_SECRET=$(openssl rand -base64 32)
OPERATOR_ROUTE_SECRET=$(openssl rand -hex 32)

sed -i "s|^DB_PASSWORD=.*|DB_PASSWORD=${DB_PASSWORD}|" "$APP_DIR/.env"
sed -i "s|^NEXTAUTH_SECRET=.*|NEXTAUTH_SECRET=${NEXTAUTH_SECRET}|" "$APP_DIR/.env"
sed -i "s|^OPERATOR_ROUTE_SECRET=.*|OPERATOR_ROUTE_SECRET=${OPERATOR_ROUTE_SECRET}|" "$APP_DIR/.env"

echo -e "${VERT}Secrets generes automatiquement.${NC}"

# ==============================================
# 6. Demander les valeurs specifiques au client
# ==============================================
echo -e "${JAUNE}[6/10] Configuration specifique a l'etablissement...${NC}"
echo ""

read -rp "Nom de l'etablissement (ex: Mosquee Al-Firdaws) : " NOM_ETABLISSEMENT
read -rp "Domaine de l'application (ex: madrassa.exemple.com) : " DOMAINE
read -rp "Email de contact SMTP (ex: contact@exemple.com) : " SMTP_EMAIL
read -rsp "Mot de passe SMTP : " SMTP_PASSWORD
echo ""
read -rp "Hote SMTP (defaut: smtp.hostinger.com) : " SMTP_HOST_INPUT
SMTP_HOST="${SMTP_HOST_INPUT:-smtp.hostinger.com}"
read -rp "Port SMTP (defaut: 587) : " SMTP_PORT_INPUT
SMTP_PORT="${SMTP_PORT_INPUT:-587}"
read -rp "SMTP securise (true/false, defaut: false) : " SMTP_SECURE_INPUT
SMTP_SECURE="${SMTP_SECURE_INPUT:-false}"

read -rp "Email operateur : " OPERATOR_EMAIL
read -rsp "Mot de passe administrateur (SUPER_PASSWORD) : " SUPER_PASSWORD
echo ""
read -rsp "Mot de passe operateur : " OPERATOR_PASSWORD
echo ""

# Appliquer les valeurs dans .env
sed -i "s|^NEXT_PUBLIC_APP_URL=.*|NEXT_PUBLIC_APP_URL=https://${DOMAINE}|" "$APP_DIR/.env"
sed -i "s|^NEXTAUTH_URL=.*|NEXTAUTH_URL=https://${DOMAINE}|" "$APP_DIR/.env"
sed -i "s|^SMTP_HOST=.*|SMTP_HOST=${SMTP_HOST}|" "$APP_DIR/.env"
sed -i "s|^SMTP_PORT=.*|SMTP_PORT=${SMTP_PORT}|" "$APP_DIR/.env"
sed -i "s|^SMTP_SECURE=.*|SMTP_SECURE=${SMTP_SECURE}|" "$APP_DIR/.env"
sed -i "s|^SMTP_USER=.*|SMTP_USER=${SMTP_EMAIL}|" "$APP_DIR/.env"
sed -i "s|^SMTP_PASSWORD=.*|SMTP_PASSWORD=${SMTP_PASSWORD}|" "$APP_DIR/.env"
sed -i "s|^SMTP_FROM_EMAIL=.*|SMTP_FROM_EMAIL=${SMTP_EMAIL}|" "$APP_DIR/.env"
sed -i "s|^SMTP_FROM_NAME=.*|SMTP_FROM_NAME=${NOM_ETABLISSEMENT}|" "$APP_DIR/.env"
sed -i "s|^SUPER_PASSWORD=.*|SUPER_PASSWORD=${SUPER_PASSWORD}|" "$APP_DIR/.env"
sed -i "s|^OPERATOR_EMAIL=.*|OPERATOR_EMAIL=${OPERATOR_EMAIL}|" "$APP_DIR/.env"
sed -i "s|^VAPID_SUBJECT=.*|VAPID_SUBJECT=mailto:${OPERATOR_EMAIL}|" "$APP_DIR/.env"

echo -e "${VERT}Configuration appliquee.${NC}"

# ==============================================
# 7. Generer les cles VAPID
# ==============================================
echo -e "${JAUNE}[7/10] Generation des cles VAPID...${NC}"

VAPID_OUTPUT=$(npx web-push generate-vapid-keys 2>/dev/null)
VAPID_PUBLIC=$(echo "$VAPID_OUTPUT" | grep 'Public Key' | awk '{print $NF}')
VAPID_PRIVATE=$(echo "$VAPID_OUTPUT" | grep 'Private Key' | awk '{print $NF}')

if [ -n "$VAPID_PUBLIC" ] && [ -n "$VAPID_PRIVATE" ]; then
  sed -i "s|^NEXT_PUBLIC_VAPID_PUBLIC_KEY=.*|NEXT_PUBLIC_VAPID_PUBLIC_KEY=${VAPID_PUBLIC}|" "$APP_DIR/.env"
  sed -i "s|^VAPID_PRIVATE_KEY=.*|VAPID_PRIVATE_KEY=${VAPID_PRIVATE}|" "$APP_DIR/.env"
  echo -e "${VERT}Cles VAPID generees.${NC}"
else
  echo -e "${ROUGE}Erreur lors de la generation des cles VAPID.${NC}"
  echo -e "${JAUNE}Generez-les manuellement : npx web-push generate-vapid-keys${NC}"
fi

# ==============================================
# 8. Hasher le mot de passe operateur
# ==============================================
echo -e "${JAUNE}[8/10] Hashage du mot de passe operateur...${NC}"

if command -v htpasswd &> /dev/null; then
  OPERATOR_HASH=$(htpasswd -nbBC 10 "" "$OPERATOR_PASSWORD" | cut -d: -f2)
elif command -v python3 &> /dev/null; then
  OPERATOR_HASH=$(python3 -c "import bcrypt; print(bcrypt.hashpw('${OPERATOR_PASSWORD}'.encode(), bcrypt.gensalt(10)).decode())" 2>/dev/null || true)
fi

if [ -n "$OPERATOR_HASH" ]; then
  # Echapper les caracteres speciaux pour sed
  ESCAPED_HASH=$(printf '%s\n' "$OPERATOR_HASH" | sed 's/[&/\]/\\&/g')
  sed -i "s|^OPERATOR_PASSWORD_HASH=.*|OPERATOR_PASSWORD_HASH=${ESCAPED_HASH}|" "$APP_DIR/.env"
  echo -e "${VERT}Mot de passe operateur hashe.${NC}"
else
  echo -e "${ROUGE}Impossible de hasher le mot de passe.${NC}"
  echo -e "${JAUNE}Installez apache2-utils (apt install apache2-utils) puis :${NC}"
  echo -e "${JAUNE}  htpasswd -nbBC 10 '' 'votre_mdp' | cut -d: -f2${NC}"
fi

# ==============================================
# 9. Lancer Docker Compose
# ==============================================
echo -e "${JAUNE}[9/10] Lancement des conteneurs Docker...${NC}"

docker compose build
docker compose up -d

echo -e "${VERT}Conteneurs demarres.${NC}"

# Attendre que PostgreSQL soit pret
echo -e "${JAUNE}Attente de PostgreSQL...${NC}"
RETRIES=30
until docker compose exec postgres pg_isready -U ecole_user -d ecole_management -q 2>/dev/null || [ $RETRIES -eq 0 ]; do
  RETRIES=$((RETRIES - 1))
  sleep 2
done

if [ $RETRIES -eq 0 ]; then
  echo -e "${ROUGE}Erreur : PostgreSQL n'a pas demarre a temps.${NC}"
  exit 1
fi
echo -e "${VERT}PostgreSQL pret.${NC}"

# ==============================================
# 10. Executer les migrations
# ==============================================
echo -e "${JAUNE}[10/10] Execution des migrations...${NC}"

# Executer via le conteneur migrate ou directement
if docker compose ps --format json | grep -q migrate; then
  echo -e "${JAUNE}Migration executee via le service Docker 'migrate'.${NC}"
else
  docker compose exec postgres bash -c "
    export DATABASE_URL='postgresql://ecole_user:${DB_PASSWORD}@localhost:5432/ecole_management'
    apt-get update -qq && apt-get install -y -qq postgresql-client > /dev/null 2>&1 || true
  "
  # Executer migrate.sh dans le conteneur postgres
  docker compose exec -e DATABASE_URL="postgresql://ecole_user:${DB_PASSWORD}@localhost:5432/ecole_management" postgres bash < "$APP_DIR/migrations/migrate.sh" || {
    echo -e "${JAUNE}Migration via conteneur echouee, tentative locale...${NC}"
    DATABASE_URL="postgresql://ecole_user:${DB_PASSWORD}@localhost:5432/ecole_management" bash "$APP_DIR/migrations/migrate.sh"
  }
fi

echo -e "${VERT}Migrations terminees.${NC}"

# ==============================================
# Resume
# ==============================================
echo ""
echo -e "${CYAN}========================================${NC}"
echo -e "${CYAN}  Installation terminee !${NC}"
echo -e "${CYAN}========================================${NC}"
echo ""
echo -e "  Etablissement : ${VERT}${NOM_ETABLISSEMENT}${NC}"
echo -e "  URL           : ${VERT}https://${DOMAINE}${NC}"
echo -e "  Port local    : ${VERT}3004${NC}"
echo -e "  Operateur     : ${VERT}/op/${OPERATOR_ROUTE_SECRET:0:8}.../${NC}"
echo ""
echo -e "${JAUNE}Pensez a configurer votre reverse proxy (nginx/caddy) pour${NC}"
echo -e "${JAUNE}rediriger https://${DOMAINE} vers localhost:3004${NC}"
echo ""
