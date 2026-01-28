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
ssh root@MosqueeOmar "cd /opt/ecole-management/ecole-management && git pull && docker compose build && docker compose up -d"

echo "✅ Déploiement terminé !"
