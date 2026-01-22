#!/bin/bash

# Script de test de déploiement local
# Usage: ./deployment/deploy-local.sh

set -e  # Arrêter si une commande échoue

echo "🚀 Test de déploiement local avec Docker"
echo "========================================"
echo ""

# Vérifier que Docker est installé
if ! command -v docker &> /dev/null; then
    echo "❌ Erreur: Docker n'est pas installé"
    echo "   Installez Docker depuis https://docker.com"
    exit 1
fi

# Vérifier que docker compose est disponible
if ! docker compose version &> /dev/null; then
    echo "❌ Erreur: Docker Compose n'est pas disponible"
    exit 1
fi

# Vérifier que .env existe
if [ ! -f .env ]; then
    echo "⚠️  Fichier .env manquant"
    echo "   Copie de .env.example vers .env..."
    cp .env.example .env
    echo ""
    echo "📝 IMPORTANT: Éditez le fichier .env avec vos vraies valeurs"
    echo "   puis relancez ce script."
    exit 1
fi

echo "✅ Prérequis OK"
echo ""

# Nettoyer les conteneurs existants
echo "🧹 Nettoyage des conteneurs existants..."
docker compose down -v 2>/dev/null || true
echo ""

# Build et lancement
echo "🏗️  Build de l'image Docker..."
docker compose build --no-cache
echo ""

echo "🚀 Lancement des conteneurs..."
docker compose up -d
echo ""

# Attendre que l'application démarre
echo "⏳ Attente du démarrage de l'application..."
sleep 10

# Vérifier le health check
echo "🏥 Vérification du health check..."
for i in {1..30}; do
    if curl -s http://localhost:3004/api/health > /dev/null 2>&1; then
        echo "✅ Application démarrée avec succès!"
        echo ""
        break
    fi

    if [ $i -eq 30 ]; then
        echo "❌ L'application n'a pas démarré dans les temps"
        echo ""
        echo "📋 Logs de l'application:"
        docker compose logs --tail=50 app
        exit 1
    fi

    echo "   Tentative $i/30..."
    sleep 2
done

# Afficher l'état
echo "📊 État des conteneurs:"
docker compose ps
echo ""

# Afficher les derniers logs
echo "📋 Derniers logs de l'application:"
docker compose logs --tail=20 app
echo ""

echo "✅ Déploiement local réussi!"
echo ""
echo "🌐 Accès:"
echo "   Application: http://localhost:3004"
echo "   Health check: http://localhost:3004/api/health"
echo ""
echo "📝 Commandes utiles:"
echo "   Voir les logs:        docker compose logs -f app"
echo "   Arrêter:             docker compose down"
echo "   Redémarrer:          docker compose restart app"
echo "   Reconstruire:        docker compose up -d --build"
echo ""
