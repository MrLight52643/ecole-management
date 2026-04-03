#!/bin/bash
set -e

# ==============================================
# Script de migration PostgreSQL
# Execute les fichiers SQL dans migrations/ par ordre alphabetique
# Ne re-execute pas les migrations deja appliquees
# ==============================================

# Couleurs pour les messages
VERT='\033[0;32m'
JAUNE='\033[1;33m'
ROUGE='\033[0;31m'
NC='\033[0m'

# Determiner le repertoire des migrations
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Connexion a PostgreSQL via DATABASE_URL ou variables individuelles
if [ -z "$DATABASE_URL" ]; then
  # Construire DATABASE_URL a partir des variables Docker
  DB_HOST="${DB_HOST:-postgres}"
  DB_PORT="${DB_PORT:-5432}"
  DB_USER="${DB_USER:-ecole_user}"
  DB_NAME="${DB_NAME:-ecole_management}"
  DB_PASSWORD="${DB_PASSWORD:-}"

  if [ -z "$DB_PASSWORD" ]; then
    echo -e "${ROUGE}Erreur : DATABASE_URL ou DB_PASSWORD doit etre defini${NC}"
    exit 1
  fi

  DATABASE_URL="postgresql://${DB_USER}:${DB_PASSWORD}@${DB_HOST}:${DB_PORT}/${DB_NAME}"
fi

echo -e "${JAUNE}Connexion a la base de donnees...${NC}"

# Creer la table de suivi des migrations si elle n'existe pas
psql "$DATABASE_URL" -q <<'SQL'
CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ DEFAULT now()
);
SQL

echo -e "${VERT}Table schema_migrations prete.${NC}"

# Compteur
NB_APPLIQUEES=0

# Parcourir les fichiers SQL par ordre alphabetique
for fichier in "$SCRIPT_DIR"/*.sql; do
  [ -f "$fichier" ] || continue

  VERSION=$(basename "$fichier")

  # Verifier si la migration a deja ete appliquee
  DEJA_APPLIQUEE=$(psql "$DATABASE_URL" -tAq -c "SELECT COUNT(*) FROM schema_migrations WHERE version = '$VERSION';")

  if [ "$DEJA_APPLIQUEE" -gt 0 ]; then
    echo -e "  ${JAUNE}[SKIP]${NC} $VERSION (deja appliquee)"
    continue
  fi

  echo -e "  ${VERT}[EXEC]${NC} $VERSION ..."

  # Executer la migration dans une transaction
  psql "$DATABASE_URL" -q --single-transaction -f "$fichier"

  # Enregistrer la migration
  psql "$DATABASE_URL" -q -c "INSERT INTO schema_migrations (version) VALUES ('$VERSION');"

  echo -e "  ${VERT}[OK]${NC}   $VERSION appliquee avec succes"
  NB_APPLIQUEES=$((NB_APPLIQUEES + 1))
done

echo ""
if [ "$NB_APPLIQUEES" -eq 0 ]; then
  echo -e "${VERT}Aucune nouvelle migration a appliquer.${NC}"
else
  echo -e "${VERT}${NB_APPLIQUEES} migration(s) appliquee(s) avec succes.${NC}"
fi
