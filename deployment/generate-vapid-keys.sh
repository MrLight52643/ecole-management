#!/bin/bash

# Script pour générer les clés VAPID pour les notifications push
# Usage: ./deployment/generate-vapid-keys.sh

echo "🔑 Génération des clés VAPID pour les notifications push..."
echo ""

# Vérifier si npx est disponible
if ! command -v npx &> /dev/null; then
    echo "❌ Erreur: npx n'est pas installé"
    echo "   Installez Node.js depuis https://nodejs.org"
    exit 1
fi

# Générer les clés
echo "Génération en cours..."
npx web-push generate-vapid-keys

echo ""
echo "✅ Clés générées avec succès!"
echo ""
echo "📋 Ajoutez ces valeurs dans votre fichier .env:"
echo ""
echo "NEXT_PUBLIC_VAPID_PUBLIC_KEY=<la clé publique ci-dessus>"
echo "VAPID_PRIVATE_KEY=<la clé privée ci-dessus>"
echo "VAPID_SUBJECT=mailto:admin@votre-domaine.com"
echo ""
