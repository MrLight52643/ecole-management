#!/bin/bash

# Script de test pour vérifier la configuration Redis Upstash

echo "🧪 Test Configuration Redis Upstash"
echo "===================================="
echo ""

# Couleurs
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Vérification 1 : Variables d'environnement
echo "📋 Étape 1 : Vérification des variables d'environnement"
echo "--------------------------------------------------------"

if [ -f .env.local ]; then
    echo -e "${GREEN}✓${NC} Fichier .env.local trouvé"

    if grep -q "UPSTASH_REDIS_REST_URL" .env.local; then
        URL=$(grep "UPSTASH_REDIS_REST_URL" .env.local | cut -d '=' -f2)
        if [ ! -z "$URL" ] && [[ "$URL" == https://*.upstash.io ]]; then
            echo -e "${GREEN}✓${NC} UPSTASH_REDIS_REST_URL configuré : $URL"
        else
            echo -e "${RED}✗${NC} UPSTASH_REDIS_REST_URL invalide ou vide"
            echo -e "${YELLOW}→${NC} Doit commencer par https:// et finir par .upstash.io"
            exit 1
        fi
    else
        echo -e "${RED}✗${NC} UPSTASH_REDIS_REST_URL manquant dans .env.local"
        exit 1
    fi

    if grep -q "UPSTASH_REDIS_REST_TOKEN" .env.local; then
        TOKEN=$(grep "UPSTASH_REDIS_REST_TOKEN" .env.local | cut -d '=' -f2)
        if [ ! -z "$TOKEN" ] && [[ "$TOKEN" == AX* ]]; then
            TOKEN_LEN=${#TOKEN}
            echo -e "${GREEN}✓${NC} UPSTASH_REDIS_REST_TOKEN configuré (${TOKEN_LEN} caractères)"
        else
            echo -e "${RED}✗${NC} UPSTASH_REDIS_REST_TOKEN invalide ou vide"
            echo -e "${YELLOW}→${NC} Doit commencer par AX et être long (~70+ caractères)"
            exit 1
        fi
    else
        echo -e "${RED}✗${NC} UPSTASH_REDIS_REST_TOKEN manquant dans .env.local"
        exit 1
    fi
else
    echo -e "${RED}✗${NC} Fichier .env.local introuvable"
    exit 1
fi

echo ""

# Vérification 2 : Connexion Redis
echo "🔌 Étape 2 : Test de connexion Redis"
echo "-------------------------------------"

# Charger les variables
export $(grep -v '^#' .env.local | xargs)

# Test basique avec curl
RESPONSE=$(curl -s -w "%{http_code}" -o /tmp/redis-test.json \
    -X POST "$UPSTASH_REDIS_REST_URL/ping" \
    -H "Authorization: Bearer $UPSTASH_REDIS_REST_TOKEN")

HTTP_CODE="${RESPONSE: -3}"

if [ "$HTTP_CODE" == "200" ]; then
    RESULT=$(cat /tmp/redis-test.json | grep -o '"result":"PONG"')
    if [ ! -z "$RESULT" ]; then
        echo -e "${GREEN}✓${NC} Connexion Redis réussie (PONG reçu)"
    else
        echo -e "${YELLOW}⚠${NC} Connexion établie mais réponse inattendue"
        cat /tmp/redis-test.json
    fi
else
    echo -e "${RED}✗${NC} Échec connexion Redis (HTTP $HTTP_CODE)"
    cat /tmp/redis-test.json
    exit 1
fi

rm -f /tmp/redis-test.json

echo ""

# Vérification 3 : Test SET/GET
echo "💾 Étape 3 : Test SET/GET"
echo "-------------------------"

# SET test key
SET_RESPONSE=$(curl -s -w "%{http_code}" -o /tmp/redis-set.json \
    -X POST "$UPSTASH_REDIS_REST_URL/set/test-key/test-value" \
    -H "Authorization: Bearer $UPSTASH_REDIS_REST_TOKEN")

SET_HTTP_CODE="${SET_RESPONSE: -3}"

if [ "$SET_HTTP_CODE" == "200" ]; then
    echo -e "${GREEN}✓${NC} SET test-key=test-value"
else
    echo -e "${RED}✗${NC} Échec SET (HTTP $SET_HTTP_CODE)"
    cat /tmp/redis-set.json
    exit 1
fi

# GET test key
GET_RESPONSE=$(curl -s -w "%{http_code}" -o /tmp/redis-get.json \
    -X GET "$UPSTASH_REDIS_REST_URL/get/test-key" \
    -H "Authorization: Bearer $UPSTASH_REDIS_REST_TOKEN")

GET_HTTP_CODE="${GET_RESPONSE: -3}"

if [ "$GET_HTTP_CODE" == "200" ]; then
    VALUE=$(cat /tmp/redis-get.json | grep -o '"result":"test-value"')
    if [ ! -z "$VALUE" ]; then
        echo -e "${GREEN}✓${NC} GET test-key = test-value"
    else
        echo -e "${RED}✗${NC} Valeur récupérée incorrecte"
        cat /tmp/redis-get.json
        exit 1
    fi
else
    echo -e "${RED}✗${NC} Échec GET (HTTP $GET_HTTP_CODE)"
    cat /tmp/redis-get.json
    exit 1
fi

# Cleanup
curl -s -X POST "$UPSTASH_REDIS_REST_URL/del/test-key" \
    -H "Authorization: Bearer $UPSTASH_REDIS_REST_TOKEN" > /dev/null

rm -f /tmp/redis-set.json /tmp/redis-get.json

echo ""

# Vérification 4 : Dépendances Node.js
echo "📦 Étape 4 : Vérification package @upstash/redis"
echo "------------------------------------------------"

if grep -q '"@upstash/redis"' package.json; then
    echo -e "${GREEN}✓${NC} Package @upstash/redis présent dans package.json"

    if [ -d "node_modules/@upstash/redis" ]; then
        echo -e "${GREEN}✓${NC} Package @upstash/redis installé"
    else
        echo -e "${YELLOW}⚠${NC} Package non installé, exécuter : npm install"
    fi
else
    echo -e "${RED}✗${NC} Package @upstash/redis manquant"
    echo -e "${YELLOW}→${NC} Exécuter : npm install @upstash/redis"
    exit 1
fi

echo ""

# Vérification 5 : Fichiers de code
echo "📝 Étape 5 : Vérification des fichiers de code"
echo "----------------------------------------------"

if [ -f "src/lib/security/rate-limit.ts" ]; then
    echo -e "${GREEN}✓${NC} Fichier rate-limit.ts trouvé"

    if grep -q "import { Redis } from '@upstash/redis'" src/lib/security/rate-limit.ts; then
        echo -e "${GREEN}✓${NC} Import Redis correct"
    else
        echo -e "${RED}✗${NC} Import Redis manquant ou incorrect"
        exit 1
    fi

    if grep -q "UPSTASH_REDIS_REST_URL" src/lib/security/rate-limit.ts; then
        echo -e "${GREEN}✓${NC} Variables d'environnement utilisées"
    else
        echo -e "${RED}✗${NC} Configuration Redis manquante"
        exit 1
    fi
else
    echo -e "${RED}✗${NC} Fichier rate-limit.ts introuvable"
    exit 1
fi

if [ -f "src/lib/supabase/middleware.ts" ]; then
    echo -e "${GREEN}✓${NC} Fichier middleware.ts trouvé"

    if grep -q "isRateLimited" src/lib/supabase/middleware.ts; then
        echo -e "${GREEN}✓${NC} Rate limiting intégré dans middleware"
    else
        echo -e "${YELLOW}⚠${NC} Rate limiting non utilisé dans middleware"
    fi
else
    echo -e "${RED}✗${NC} Fichier middleware.ts introuvable"
    exit 1
fi

echo ""

# Résumé
echo "═══════════════════════════════════════════"
echo -e "${GREEN}✅ TOUS LES TESTS PASSÉS !${NC}"
echo "═══════════════════════════════════════════"
echo ""
echo "📋 Prochaines étapes :"
echo "  1. Démarrer le serveur : npm run dev"
echo "  2. Tester rate limiting : voir GUIDE-REDIS-UPSTASH.md section 5.3"
echo "  3. Déployer en production avec les mêmes variables d'env"
echo ""
echo "📚 Documentation :"
echo "  • Guide complet : GUIDE-REDIS-UPSTASH.md"
echo "  • Sécurité : SECURITY.md"
echo "  • Dashboard Upstash : https://console.upstash.com"
echo ""
