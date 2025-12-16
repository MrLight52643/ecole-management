# 🔧 Correction Rate Limiting

## ❌ Problème Identifié

Le rate limiting était dans le **middleware** mais ne fonctionnait pas car :
- Le formulaire de login utilise une **Server Action** (fonction côté serveur)
- Les Server Actions utilisent des routes internes Next.js (`/_next/...`)
- Le middleware ne peut PAS intercepter ces routes internes

**Résultat** : Une seule tentative comptabilisée au lieu de 6

---

## ✅ Solution Appliquée

Le rate limiting a été déplacé **directement dans la fonction login()**.

**Fichier modifié** : `src/lib/auth/actions.ts`

**Changements** :
1. ✅ Import de `isRateLimited` et `RATE_LIMITS`
2. ✅ Fonction `getClientIpFromHeaders()` pour récupérer l'IP
3. ✅ Vérification rate limit AVANT d'appeler Supabase
4. ✅ Message d'erreur si limite dépassée

---

## 🧪 Comment Tester Maintenant

### Étape 1 : Redémarrer le serveur

**IMPORTANT** : Arrêter et relancer pour charger les changements

```bash
# Dans ton terminal où tourne npm run dev
# Appuyer sur Ctrl + C pour arrêter

# Puis relancer
npm run dev
```

### Étape 2 : Ouvrir la page de login

```
http://localhost:3004/login
```

### Étape 3 : Faire 6 tentatives de connexion échouées

**Ce que tu dois faire** :
1. Remplir le formulaire avec un **faux** email + **faux** mot de passe
2. Cliquer "Se connecter"
3. Voir "Identifiants incorrects"
4. **Recommencer 5 fois** (total 6 tentatives)

**Exemple** :
```
Email : test@test.com
Mot de passe : faux123
→ Cliquer "Se connecter"
→ Voir "Identifiants incorrects"
→ RECOMMENCER
```

### Étape 4 : Résultat attendu

**Tentatives 1-5** :
```
❌ "Identifiants incorrects" (ou "Invalid credentials")
```

**Tentative 6** :
```
🚫 "Trop de tentatives de connexion.
    Veuillez réessayer dans 15 minutes."
```

✅ **Si tu vois ce message à la tentative 6 → Rate limiting FONCTIONNE !**

---

## 🔍 Vérifier dans les Logs

Dans ton terminal où tourne `npm run dev`, tu devrais voir :

**Tentatives 1-5** :
```
🚦 [RATE LIMIT] Checking rate limit for IP: 127.0.0.1
✅ [RATE LIMIT] Check passed
❌ [SERVER LOGIN] Supabase error: Invalid login credentials
```

**Tentative 6** :
```
🚦 [RATE LIMIT] Checking rate limit for IP: 127.0.0.1
⛔ [RATE LIMIT] Too many login attempts from: 127.0.0.1
```

---

## 🗄️ Vérifier dans Upstash Redis

1. Ouvrir https://console.upstash.com
2. Cliquer sur ta base `mosquee-omar-ratelimit`
3. Onglet **"Data Browser"**
4. Tu devrais voir une clé :
   ```
   ratelimit:login:127.0.0.1
   ```
5. Cliquer dessus → Voir :
   ```json
   {
     "count": 6,
     "resetTime": 1734294567890
   }
   ```

✅ Si `count: 6` → Redis compte bien toutes les tentatives !

---

## 🔄 Comment Retester Après

Si tu veux tester à nouveau, tu as 3 options :

### Option 1 : Attendre 15 minutes
Le rate limit se réinitialise automatiquement

### Option 2 : Nettoyer Redis manuellement
1. Upstash Dashboard → Data Browser
2. Trouver la clé `ratelimit:login:127.0.0.1`
3. Cliquer sur l'icône 🗑️ (poubelle)
4. Confirmer la suppression

### Option 3 : Changer d'IP (Navigation Privée)
1. Fermer le navigateur
2. Ouvrir en mode navigation privée
3. Aller sur http://localhost:3004/login
4. Retester

---

## 📊 Logs Détaillés

Pour voir tous les logs de rate limiting :

```bash
# Dans le terminal où tourne npm run dev
# Filtrer les logs rate limit
# (Faire plusieurs tentatives de connexion pendant)
```

Tu verras :
```
🚦 [RATE LIMIT] Checking rate limit for IP: 127.0.0.1
✅ [RATE LIMIT] Check passed
🔐 [SERVER LOGIN] START - Email: test@test.com
...

🚦 [RATE LIMIT] Checking rate limit for IP: 127.0.0.1
✅ [RATE LIMIT] Check passed
...

🚦 [RATE LIMIT] Checking rate limit for IP: 127.0.0.1
⛔ [RATE LIMIT] Too many login attempts from: 127.0.0.1
```

---

## ✅ Checklist Validation

- [ ] Serveur redémarré (`npm run dev`)
- [ ] Page login accessible
- [ ] 6 tentatives de connexion faites
- [ ] Tentative 6 bloquée avec le bon message
- [ ] Logs montrent rate limit check
- [ ] Clé visible dans Upstash Data Browser
- [ ] Count = 6 dans Redis

---

## 🎯 Différence Avant/Après

### Avant (CASSÉ)
```
❌ Middleware vérifie route POST /login
❌ Server Actions utilisent /_next/...
❌ Middleware jamais appelé
❌ Compteur ne s'incrémente jamais
```

### Après (CORRIGÉ)
```
✅ Rate limit dans la function login()
✅ Vérifie à chaque appel de Server Action
✅ Compteur s'incrémente correctement
✅ Blocage après 5 tentatives
```

---

## 🚀 Production

En production, le rate limiting fonctionnera de la même manière :
- Compteurs partagés via Redis Upstash
- Protection sur toutes les instances serveur
- Aucune configuration supplémentaire nécessaire

---

**Correctif appliqué par** : James (Full Stack Developer)
**Date** : 2025-12-15
**Fichier modifié** : `src/lib/auth/actions.ts`
