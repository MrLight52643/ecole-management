# 🚀 Guide Complet - Configuration Redis Upstash

## 📋 Table des Matières
1. [Création du compte Upstash](#1-création-du-compte-upstash)
2. [Création de la base Redis](#2-création-de-la-base-redis)
3. [Récupération des credentials](#3-récupération-des-credentials)
4. [Configuration locale (développement)](#4-configuration-locale-développement)
5. [Tests en local](#5-tests-en-local)
6. [Configuration production](#6-configuration-production)
7. [Validation finale](#7-validation-finale)
8. [Monitoring](#8-monitoring)
9. [Troubleshooting](#9-troubleshooting)

---

## 1. Création du Compte Upstash

### Étape 1.1 : Accéder au site
1. Ouvrir https://console.upstash.com
2. Cliquer sur **"Sign Up"** (en haut à droite)

### Étape 1.2 : Choisir la méthode de connexion
**Options disponibles** :
- GitHub (recommandé - plus rapide)
- Google
- Email

**Recommandation** : Utiliser GitHub ou Google pour connexion rapide

### Étape 1.3 : Autoriser l'accès
1. Cliquer sur "Continue with GitHub" (ou Google)
2. Autoriser Upstash à accéder à votre compte
3. Vous serez redirigé vers le dashboard Upstash

### Étape 1.4 : Vérifier l'email (si nécessaire)
Si vous utilisez l'inscription par email :
1. Vérifier votre boîte mail
2. Cliquer sur le lien de confirmation
3. Connexion au dashboard

✅ **Résultat** : Vous êtes maintenant sur le dashboard Upstash

---

## 2. Création de la Base Redis

### Étape 2.1 : Accéder à la création
1. Sur le dashboard, cliquer sur **"Create Database"** (bouton vert)
2. Ou dans le menu latéral : **Redis** → **"+ Create Database"**

### Étape 2.2 : Configurer la base

#### Configuration recommandée :

**1. Name (Nom)**
```
mosquee-omar-ratelimit
```
> Nom descriptif pour identifier la base facilement

**2. Type**
- ✅ **Regional** (RECOMMANDÉ)
- ❌ Global (plus cher, pas nécessaire pour notre cas)

**3. Region (Région)**
Choisir selon votre hébergeur :

| Hébergeur | Région Recommandée |
|-----------|-------------------|
| Vercel (EU) | **eu-west-1** (Irlande) |
| Vercel (US) | **us-east-1** (Virginie) |
| Netlify (EU) | **eu-west-1** (Irlande) |
| Fly.io (EU) | **eu-west-1** (Irlande) |
| Autre | La plus proche géographiquement |

**4. Plan**
- ✅ **Free** (sélectionné par défaut)
- Limite : 10 000 commandes/jour
- Largement suffisant pour notre usage

**5. Eviction (Stratégie d'expulsion)**
- ✅ **noeviction** (par défaut)
- Parfait pour rate limiting (on veut garder les données temporaires)

### Étape 2.3 : Créer la base
1. Vérifier la configuration :
   - Name: `mosquee-omar-ratelimit`
   - Type: `Regional`
   - Region: `eu-west-1` (ou votre choix)
   - Plan: `Free`
2. Cliquer sur **"Create"**

### Étape 2.4 : Attendre la création
- Temps : ~10-30 secondes
- Statut : "Creating..." puis "Active"

✅ **Résultat** : Base Redis créée et active

---

## 3. Récupération des Credentials

### Étape 3.1 : Accéder aux détails
1. Cliquer sur votre base `mosquee-omar-ratelimit`
2. Vous êtes sur la page "Details"

### Étape 3.2 : Trouver les credentials

#### Option A : Via l'onglet "REST API" (RECOMMANDÉ)
1. Cliquer sur l'onglet **"REST API"** (en haut)
2. Vous verrez :

```bash
UPSTASH_REDIS_REST_URL=https://YOUR-INSTANCE.upstash.io
UPSTASH_REDIS_REST_TOKEN=AXX...votre_token_ici...
```

#### Option B : Via l'onglet "Details"
1. Rester sur l'onglet "Details"
2. Scroller jusqu'à "Endpoint"
3. Copier **REST URL** et **REST Token**

### Étape 3.3 : Copier les credentials

**IMPORTANT** : Garder ces informations **SECRÈTES**

```env
# Format des credentials
UPSTASH_REDIS_REST_URL=https://amazing-penguin-12345.upstash.io
UPSTASH_REDIS_REST_TOKEN=AXXa1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0==
```

### Étape 3.4 : Vérification
✅ L'URL commence par `https://` et finit par `.upstash.io`
✅ Le token commence par `AX` et est très long (~70+ caractères)

---

## 4. Configuration Locale (Développement)

### Étape 4.1 : Ouvrir le fichier .env.local

```bash
# Depuis la racine du projet
code .env.local
# ou
nano .env.local
# ou ouvrir avec votre éditeur préféré
```

### Étape 4.2 : Ajouter les credentials

**COLLER À LA FIN du fichier .env.local** :

```env
# Redis Configuration (PRODUCTION - Upstash)
# Optionnel en développement (utilise cache mémoire si absent)
# Créer une base gratuite sur: https://console.upstash.com
UPSTASH_REDIS_REST_URL=https://YOUR-INSTANCE.upstash.io
UPSTASH_REDIS_REST_TOKEN=AXX...votre_token...
```

**Remplacer** :
- `https://YOUR-INSTANCE.upstash.io` → Votre URL copiée
- `AXX...votre_token...` → Votre token copié

### Étape 4.3 : Exemple complet .env.local

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://mxhvcgxzjrophndsklmb.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# Application Configuration
NEXT_PUBLIC_APP_URL=http://localhost:3004

# Email Configuration - Resend
RESEND_API_KEY=re_26uSR5LA_P5oXeRXs45RCUGMsCwKDAqr3
RESEND_FROM_EMAIL=onboarding@resend.dev
RESEND_FROM_NAME=Mosquée-Omar

# Redis Configuration (Upstash)
UPSTASH_REDIS_REST_URL=https://amazing-penguin-12345.upstash.io
UPSTASH_REDIS_REST_TOKEN=AXXa1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0==
```

### Étape 4.4 : Sauvegarder
- **Ctrl + S** (ou Cmd + S sur Mac)
- Vérifier que le fichier est sauvegardé

✅ **Résultat** : Configuration locale prête

---

## 5. Tests en Local

### Étape 5.1 : Redémarrer le serveur de dev

```bash
# Arrêter le serveur actuel (Ctrl + C)
# Puis relancer
npm run dev
```

### Étape 5.2 : Vérifier les logs

Dans la console, vous devriez voir au démarrage :
```
✓ Ready in 2.5s
○ Local:        http://localhost:3004
```

**PAS de message d'erreur** du type :
- ❌ "Redis connection failed"
- ❌ "UPSTASH_REDIS_REST_URL is not defined"

### Étape 5.3 : Tester le rate limiting

#### Test 1 : Page Login accessible
1. Ouvrir http://localhost:3004/login
2. Page doit charger normalement

#### Test 2 : Tenter 6 connexions échouées

**Console de test** :
```bash
# Dans un nouveau terminal
# Test rate limiting login avec curl

# Tentative 1-5 (doivent passer)
for i in {1..5}; do
  echo "Tentative $i"
  curl -X POST http://localhost:3004/api/auth/login \
    -H "Content-Type: application/json" \
    -d '{"email":"fake@test.com","password":"wrong"}' \
    -w "\nStatus: %{http_code}\n\n"
  sleep 1
done

# Tentative 6 (doit être bloquée - HTTP 429)
echo "Tentative 6 (doit bloquer)"
curl -X POST http://localhost:3004/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"fake@test.com","password":"wrong"}' \
  -w "\nStatus: %{http_code}\n\n"
```

**Résultat attendu** :
```
Tentative 1
Status: 401

Tentative 2
Status: 401

...

Tentative 6 (doit bloquer)
Status: 429
{"error":"Trop de tentatives de connexion. Veuillez réessayer dans 15 minutes."}
```

✅ **Si Status 429 sur tentative 6** → Rate limiting fonctionne !

### Étape 5.4 : Vérifier dans Upstash Dashboard

1. Retourner sur https://console.upstash.com
2. Cliquer sur votre base `mosquee-omar-ratelimit`
3. Onglet **"Data Browser"**
4. Vous devriez voir une clé :
   ```
   ratelimit:login:127.0.0.1
   ```
5. Cliquer dessus → Voir le compteur et l'expiration

✅ **Résultat** : Redis stocke bien les données !

---

## 6. Configuration Production

### Cas A : Vercel

#### Étape 6.1 : Accéder aux settings
1. Dashboard Vercel → Votre projet
2. **Settings** → **Environment Variables**

#### Étape 6.2 : Ajouter les variables
Cliquer sur **"Add New"** pour chaque variable :

**Variable 1 : UPSTASH_REDIS_REST_URL**
```
Name: UPSTASH_REDIS_REST_URL
Value: https://your-instance.upstash.io
Environments: ✓ Production ✓ Preview ✓ Development
```

**Variable 2 : UPSTASH_REDIS_REST_TOKEN**
```
Name: UPSTASH_REDIS_REST_TOKEN
Value: AXX...votre_token...
Environments: ✓ Production ✓ Preview ✓ Development
```

#### Étape 6.3 : Sauvegarder
Cliquer sur **"Save"**

#### Étape 6.4 : Redéployer
1. Aller dans **"Deployments"**
2. Cliquer sur le dernier déploiement
3. **"⋯"** → **"Redeploy"**
4. Attendre le déploiement (~2 min)

---

### Cas B : Netlify

#### Étape 6.1 : Accéder aux settings
1. Dashboard Netlify → Votre site
2. **Site settings** → **Environment variables**

#### Étape 6.2 : Ajouter les variables
Cliquer sur **"Add a variable"** :

```
Key: UPSTASH_REDIS_REST_URL
Value: https://your-instance.upstash.io
Scopes: All scopes
```

```
Key: UPSTASH_REDIS_REST_TOKEN
Value: AXX...votre_token...
Scopes: All scopes
```

#### Étape 6.3 : Redéployer
1. **Deploys** → **Trigger deploy**
2. Attendre (~2 min)

---

### Cas C : Fly.io

```bash
# Depuis votre terminal
fly secrets set UPSTASH_REDIS_REST_URL="https://your-instance.upstash.io"
fly secrets set UPSTASH_REDIS_REST_TOKEN="AXX...votre_token..."

# Redéployer
fly deploy
```

---

## 7. Validation Finale

### Étape 7.1 : Tester en production

1. Ouvrir votre site en production : `https://votre-domaine.com/login`
2. Tenter 6 connexions échouées
3. La 6ème doit afficher :
   ```
   Trop de tentatives de connexion.
   Veuillez réessayer dans 15 minutes.
   ```

### Étape 7.2 : Vérifier les logs Upstash

1. Dashboard Upstash → Votre base
2. Onglet **"Logs"**
3. Vous devriez voir les commandes :
   ```
   GET ratelimit:login:IP-ADDRESS
   SET ratelimit:login:IP-ADDRESS
   INCR ratelimit:login:IP-ADDRESS
   ```

### Étape 7.3 : Vérifier les métriques

1. Onglet **"Metrics"**
2. Graphique montrant :
   - Nombre de commandes
   - Latence
   - Bande passante

✅ **Résultat** : Rate limiting fonctionne en production !

---

## 8. Monitoring

### 8.1 Dashboard Upstash

**Vérifications quotidiennes** :
1. **Commands/day** : Doit rester < 10 000 (limite gratuite)
2. **Latency** : Doit être < 50ms
3. **Errors** : Doit être 0

### 8.2 Alertes (Optionnel)

1. Dashboard Upstash → Settings → **Alerts**
2. Configurer alerte email si :
   - Commands > 8 000/jour (80% de la limite)
   - Erreurs détectées

### 8.3 Data Browser

**Vérifier les clés** :
```bash
# Types de clés attendues
ratelimit:login:IP-ADDRESS        # Rate limit login
ratelimit:inscription:IP-ADDRESS   # Rate limit inscription
```

**Expiration** : Doivent expirer automatiquement après 15 min (login) ou 1h (inscription)

---

## 9. Troubleshooting

### Problème 1 : "Redis connection failed"

**Cause** : Credentials incorrects

**Solution** :
1. Vérifier les variables d'environnement
2. Copier à nouveau depuis Upstash dashboard
3. Vérifier aucun espace avant/après
4. Redémarrer serveur dev

```bash
# Vérifier les variables
echo $UPSTASH_REDIS_REST_URL
echo $UPSTASH_REDIS_REST_TOKEN
```

---

### Problème 2 : Rate limiting ne fonctionne pas

**Cause** : Redis non configuré → Utilise cache mémoire

**Solution** :
1. Vérifier console au démarrage :
   ```
   Redis non configuré, utilisation du cache mémoire
   ```
2. Si vous voyez ce message → Redis pas connecté
3. Vérifier variables d'environnement

---

### Problème 3 : "Too many requests" en développement

**Cause** : Limite atteinte pendant les tests

**Solution** :
```bash
# Option 1 : Attendre 15 minutes

# Option 2 : Changer d'IP
# Utiliser mode navigation privée ou VPN

# Option 3 : Nettoyer Redis manuellement
# Dashboard Upstash → Data Browser → Supprimer la clé
```

---

### Problème 4 : Dépassement limite gratuite (10k commandes/jour)

**Symptômes** :
- Email d'alerte Upstash
- Rate limiting arrête de fonctionner

**Solutions** :
1. **Court terme** : Passer au plan payant ($0.20 / 100k commandes)
2. **Moyen terme** : Optimiser les limites de rate :
   ```typescript
   // Réduire les limites si trop sollicité
   LOGIN: {
     maxRequests: 3,  // Au lieu de 5
     windowMs: 30 * 60 * 1000,  // 30 min au lieu de 15
   }
   ```

---

### Problème 5 : Latence élevée (>100ms)

**Cause** : Région Redis loin de l'hébergeur

**Solution** :
1. Créer nouvelle base Redis dans région plus proche
2. Migrer les credentials
3. L'ancienne base peut être supprimée

---

## 📊 Résumé des Commandes Utiles

```bash
# Tester Redis localement
npm run dev

# Vérifier variables d'environnement
env | grep UPSTASH

# Test rate limiting manuel
curl -X POST http://localhost:3004/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@test.com","password":"wrong"}'

# Build production
npm run build

# Démarrer en prod local
npm run start
```

---

## ✅ Checklist Finale

### Configuration
- [ ] Compte Upstash créé
- [ ] Base Redis `mosquee-omar-ratelimit` créée
- [ ] Credentials copiés
- [ ] .env.local mis à jour
- [ ] Variables production configurées (Vercel/Netlify/Fly)

### Tests
- [ ] Serveur dev démarre sans erreur
- [ ] Rate limiting fonctionne en local (test 6 tentatives)
- [ ] Clés visibles dans Upstash Data Browser
- [ ] Rate limiting fonctionne en production
- [ ] Métriques Upstash montrent de l'activité

### Monitoring
- [ ] Dashboard Upstash accessible
- [ ] Alertes configurées (optionnel)
- [ ] Logs vérifiés

---

**Configuration terminée ! Rate limiting Redis Upstash opérationnel 🎉**

---

**Guide créé par** : James (Full Stack Developer)
**Date** : 2025-12-15
**Support** : Consulter https://docs.upstash.com/redis
