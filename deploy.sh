#!/bin/bash

# Script de déploiement rapide
# Usage: ./deploy.sh "message de commit"

set -e

MESSAGE="${1:-Update}"

echo "📦 Commit et push..."
git add -A
git commit -m "$MESSAGE"
git push

echo "🚀 Déploiement sur le VPS..."
ssh root@46.225.2.79 "cd /opt/ecole-management/ecole-management && git pull && docker compose build && docker compose up -d"

echo "📲 Diffusion de la mise à jour aux appareils..."
ssh root@46.225.2.79 'cd /opt/ecole-management/ecole-management && sleep 15 && SECRET=$(grep -m1 "^PWA_UPDATE_SECRET=" .env | cut -d= -f2-) && URL=$(grep -m1 "^NEXT_PUBLIC_APP_URL=" .env | cut -d= -f2-) && curl -fsS -X POST "$URL/api/pwa/maj" -H "x-maj-secret: $SECRET"' || echo "⚠️ Diffusion de la mise à jour échouée (les appareils se mettront à jour à l'ouverture)"

echo "✅ Déploiement terminé !"
