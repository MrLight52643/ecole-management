#!/bin/sh
set -e

# ==============================================
# Script de migration PostgreSQL
# Execute les fichiers SQL dans migrations/ par ordre alphabetique
# Ne re-execute pas les migrations deja appliquees
# Compatible sh (Alpine) et bash
# ==============================================

# Determiner le repertoire des migrations
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

# Connexion a PostgreSQL via DATABASE_URL ou variables individuelles
if [ -z "$DATABASE_URL" ]; then
  DB_HOST="${DB_HOST:-postgres}"
  DB_PORT="${DB_PORT:-5432}"
  DB_USER="${DB_USER:-ecole_user}"
  DB_NAME="${DB_NAME:-ecole_management}"
  DB_PASSWORD="${DB_PASSWORD:-}"

  if [ -z "$DB_PASSWORD" ]; then
    echo "ERREUR : DATABASE_URL ou DB_PASSWORD doit etre defini"
    exit 1
  fi

  DATABASE_URL="postgresql://${DB_USER}:${DB_PASSWORD}@${DB_HOST}:${DB_PORT}/${DB_NAME}"
fi

echo "Connexion a la base de donnees..."

# Creer la table de suivi des migrations si elle n'existe pas
psql "$DATABASE_URL" -q <<'SQL'
CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ DEFAULT now()
);
SQL

echo "Table schema_migrations prete."

# Compteur
NB_APPLIQUEES=0

# Parcourir les fichiers SQL par ordre alphabetique
for fichier in "$SCRIPT_DIR"/*.sql; do
  [ -f "$fichier" ] || continue

  VERSION=$(basename "$fichier")

  # Verifier si la migration a deja ete appliquee
  DEJA_APPLIQUEE=$(psql "$DATABASE_URL" -tAq -c "SELECT COUNT(*) FROM schema_migrations WHERE version = '$VERSION';")

  if [ "$DEJA_APPLIQUEE" -gt 0 ]; then
    echo "  [SKIP] $VERSION (deja appliquee)"
    continue
  fi

  echo "  [EXEC] $VERSION ..."

  # Executer la migration
  # ON_ERROR_STOP=0 pour la migration initiale (tolere les objets existants)
  psql "$DATABASE_URL" -q -f "$fichier"

  # Enregistrer la migration
  psql "$DATABASE_URL" -q -c "INSERT INTO schema_migrations (version) VALUES ('$VERSION');"

  echo "  [OK]   $VERSION appliquee avec succes"
  NB_APPLIQUEES=$((NB_APPLIQUEES + 1))
done

echo ""
if [ "$NB_APPLIQUEES" -eq 0 ]; then
  echo "Aucune nouvelle migration a appliquer."
else
  echo "${NB_APPLIQUEES} migration(s) appliquee(s) avec succes."
fi
