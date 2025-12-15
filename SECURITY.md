# 🔐 Documentation de Sécurité - Mosquée Omar

## ✅ Mesures de Sécurité Implémentées

### 1. Authentification et Autorisation

#### Middleware avec Contrôle des Rôles
- **Fichier** : `src/lib/supabase/middleware.ts`
- **Protection** : Vérification obligatoire des rôles pour accéder aux interfaces
  - `/admin/*` → Rôle `admin` requis
  - `/prof/*` → Rôle `professeur` requis
  - `/parent/*` → Rôle `parent` requis
- **Redirection** : Utilisateurs non autorisés redirigés vers `/login`

#### Routes Publiques
- `/` - Page d'accueil
- `/login` - Connexion
- `/inscription` - Formulaire d'inscription public

### 2. Rate Limiting

#### Configuration par Endpoint
- **Fichier** : `src/lib/security/rate-limit.ts`
- **Backend** : Upstash Redis (production) avec fallback cache mémoire (développement)

| Endpoint | Limite | Fenêtre | Description |
|----------|--------|---------|-------------|
| Login | 5 requêtes | 15 min | Protection contre bruteforce |
| Inscription | 3 requêtes | 1 heure | Prévention spam |
| Reset Password | 3 requêtes | 1 heure | Sécurité email |
| API Générale | 100 requêtes | 1 min | Protection DDoS |

#### Architecture
- **Production (avec Redis)** : Fonctionne sur plusieurs instances serveur
  - Compteurs partagés entre toutes les instances
  - Expiration automatique dans Redis
  - Fail-open en cas d'erreur Redis
- **Développement (sans Redis)** : Cache en mémoire local
  - Parfait pour le développement local
  - Nettoyage automatique toutes les heures

#### Détection IP
- Priorité : `x-forwarded-for` (Vercel)
- Fallback : `cf-connecting-ip` (Cloudflare)
- Fallback : `x-real-ip`

### 3. Sécurité des Données

#### Variables d'Environnement
✅ **Fichier `.env.local` NON committé dans Git**
- Vérification effectuée : aucun historique de commit
- `.gitignore` configure correctement

#### Clés Sensibles
```env
# NE JAMAIS COMMITTER CES CLÉS
SUPABASE_SERVICE_ROLE_KEY=...
RESEND_API_KEY=...
```

### 4. Headers de Sécurité (next.config.ts)

```javascript
✅ Strict-Transport-Security (HSTS)
✅ X-Content-Type-Options: nosniff
✅ X-Frame-Options: SAMEORIGIN
✅ X-DNS-Prefetch-Control
✅ CSP pour SVG (sandbox mode)
```

### 5. Base de Données

#### Row Level Security (RLS)
- ✅ Activé sur toutes les tables Supabase
- ✅ Isolation multi-organisation
- ✅ Politiques par rôle (admin/professeur/parent)

#### Validation des Données
- ✅ Schémas Zod côté client ET serveur
- ✅ TypeScript strict mode
- ✅ Validation des entrées utilisateur

---

## ⚠️ Recommandations pour la Production

### 1. Variables d'Environnement

#### Production
Configurer dans le dashboard de votre hébergeur :
- Vercel : Settings → Environment Variables
- Fly.io : `fly secrets set KEY=value`

#### Jamais en Clair
```bash
# ❌ MAUVAIS
git add .env.local

# ✅ BON
# Les clés doivent UNIQUEMENT être dans :
# - Le dashboard de l'hébergeur
# - Un gestionnaire de secrets (Vault, AWS Secrets Manager)
```

### 2. Configurer Redis (OBLIGATOIRE en Production)

#### Créer une base Upstash Redis
1. Aller sur https://console.upstash.com
2. Créer un compte (plan gratuit : 10 000 commandes/jour)
3. Créer une base Redis :
   - Choisir la région la plus proche de votre hébergeur
   - Type : Regional (plus rapide)
4. Copier REST URL et Token
5. Ajouter dans les variables d'environnement de production :
   ```env
   UPSTASH_REDIS_REST_URL=https://votre-instance.upstash.io
   UPSTASH_REDIS_REST_TOKEN=AXX...
   ```

#### Pourquoi Redis est OBLIGATOIRE en Production
- Sans Redis → Cache mémoire local → Ne fonctionne PAS sur plusieurs instances
- Avec Redis → Compteurs partagés → Protection effective contre bruteforce

### 3. Monitoring et Logs

#### Recommandations
- **Sentry** : Monitoring erreurs
- **LogRocket** : Session replay
- **Supabase Dashboard** : Logs base de données

#### Alertes à Configurer
- Tentatives de connexion échouées > 10/min
- Pics d'inscriptions anormaux
- Erreurs 500 sur API critiques

### 4. Backup et Récupération

#### Base de Données
```bash
# Backup Supabase automatique
# Dashboard → Settings → Backups
# Configurer : Daily backups + 7 jours de rétention minimum
```

#### Fichiers Uploadés
- Configurer backup automatique du storage Supabase
- Vérifier politique de rétention

### 5. SSL/TLS

#### Certificats
- ✅ Supabase : HTTPS automatique
- ✅ Vercel/Netlify : SSL gratuit (Let's Encrypt)
- ⚠️ Vérifier expiration certificat (alertes)

### 6. Sécurité du Code

#### Dépendances
```bash
# Audit régulier
npm audit
npm audit fix

# Mise à jour sécurité
npm update
```

#### CI/CD
Ajouter à GitHub Actions :
```yaml
- name: Security Audit
  run: npm audit --audit-level=moderate
```

### 7. Protection contre les Injections

#### Déjà Implémenté ✅
- Supabase prepared statements (anti-SQL injection)
- Validation Zod (anti-XSS)
- CSP headers (anti-script injection)

#### À Vérifier
- [ ] Validation upload fichiers (types, taille)
- [ ] Sanitization des champs texte riches (si ajoutés)

---

## 🚀 Checklist Déploiement Production

### Avant le Déploiement
- [ ] Vérifier aucun fichier `.env*` committé
- [ ] Configurer variables d'environnement sur l'hébergeur (Supabase, Resend)
- [ ] **OBLIGATOIRE** : Créer base Upstash Redis et configurer URL + Token
- [ ] Tester rate limiting en conditions réelles
- [ ] Activer backups Supabase automatiques
- [ ] Configurer domaine personnalisé + SSL
- [ ] Tester accès par rôles (admin/prof/parent)

### Après le Déploiement
- [ ] Vérifier headers de sécurité (securityheaders.com)
- [ ] Tester SSL (ssllabs.com)
- [ ] Configurer monitoring (Sentry, etc.)
- [ ] Documenter procédure de récupération
- [ ] Tester backup/restore

### Maintenance Continue
- [ ] Audit sécurité mensuel (`npm audit`)
- [ ] Revue logs hebdomadaire
- [ ] Mise à jour dépendances critiques
- [ ] Test de pénétration annuel (optionnel)

---

## 📞 Contacts Sécurité

### Signalement de Vulnérabilité
- Email : [VOTRE_EMAIL]
- Délai de réponse : 48h

### Ressources
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [Next.js Security](https://nextjs.org/docs/app/building-your-application/configuring/security)
- [Supabase Security](https://supabase.com/docs/guides/platform/security)

---

**Dernière mise à jour** : 2025-12-15
**Version** : 1.0.0
