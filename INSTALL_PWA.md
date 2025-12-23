# 📱 Guide d'installation PWA - École Omar

## ✅ Configuration terminée

Votre application est maintenant une **PWA complète et installable**.

---

## 🚀 Déploiement sur Vercel

### 1. Build local (déjà fait)
```bash
npm run build --webpack
```

**Fichiers générés** :
- ✅ `/public/sw.js` (Service Worker principal)
- ✅ `/public/workbox-*.js` (Bibliothèque Workbox)
- ✅ `/public/manifest.json` (Manifeste PWA)
- ✅ `/public/icon-192x192.png` & `/public/icon-512x512.png`

### 2. Push sur Git
```bash
git add .
git commit -m "feat: PWA complète avec service worker"
git push origin main
```

### 3. Déploiement automatique Vercel
Vercel détecte automatiquement le push et déploie.

**⚠️ CRITIQUE** : Webpack est forcé dans `package.json` :
```json
"build": "next build --webpack"
```

---

## 📲 Test d'installation (Chrome Desktop/Android)

### Chrome Desktop (Windows/Mac/Linux)

1. **Accéder à l'URL production** : `https://votre-app.vercel.app`

2. **Vérifier Service Worker actif** :
   - Ouvrir DevTools (`F12`)
   - Onglet **Application** > **Service Workers**
   - Vérifier : `✅ Activated and is running`

3. **Installer l'application** :
   - Cliquer sur l'icône **⊕ Installer** dans la barre d'adresse (à droite)
   - OU `Menu ⋮` > `Installer École Omar...`
   - Cliquer sur **Installer**

4. **Vérification** :
   - L'app s'ouvre dans une **fenêtre standalone** (sans barre d'adresse Chrome)
   - Icône ajoutée au bureau/menu démarrer

### Chrome Android

1. **Accéder à l'URL production** sur mobile

2. **Installer l'application** :
   - Popup automatique : `Ajouter École Omar à l'écran d'accueil`
   - OU `Menu ⋮` > `Ajouter à l'écran d'accueil`

3. **Vérification** :
   - Icône ajoutée à l'écran d'accueil
   - L'app s'ouvre en **mode standalone** (plein écran, comme une app native)

---

## 🔍 Critères d'installabilité Chrome

✅ **HTTPS** (automatique sur Vercel)
✅ **manifest.json** avec :
  - `name`, `short_name`
  - `start_url: "/"`
  - `display: "standalone"`
  - Icônes 192x192 et 512x512

✅ **Service Worker** :
  - Enregistré et actif
  - Scope : `/`
  - Stratégies de cache configurées

✅ **Page offline** : `/offline`

---

## 🛠️ Debugging en production

### Vérifier le Service Worker
```
https://votre-app.vercel.app/sw.js
```
→ Doit retourner le fichier JS (pas 404)

### Lighthouse Audit
1. DevTools > **Lighthouse**
2. Cocher **Progressive Web App**
3. Cliquer **Analyze page load**
4. Score attendu : **95-100%**

### Manifest
```
https://votre-app.vercel.app/manifest.json
```
→ Doit afficher le JSON

---

## ⚡ Fonctionnalités PWA actives

### Stratégies de cache (Workbox)
- **Start URL** (`/`) : NetworkFirst
- **Pages** : NetworkFirst (cache 32 entrées, 24h)
- **Images** : StaleWhileRevalidate (cache 64 entrées, 30 jours)
- **JS/CSS** : StaleWhileRevalidate (cache 48/32 entrées, 24h)
- **Fonts** : CacheFirst (cache 4 entrées, 1 an)
- **API** : NetworkFirst avec timeout 10s

### Offline Fallback
Si réseau indisponible → redirection vers `/offline`

### Mise à jour automatique
- `skipWaiting: true` → SW se met à jour immédiatement
- Rechargement automatique de l'app après mise à jour

---

## 🎯 Checklist finale (à faire en prod)

### Sur Chrome Desktop
- [ ] Accéder à `https://votre-app.vercel.app`
- [ ] Ouvrir DevTools > Application > Service Workers
- [ ] Vérifier SW actif et scope `/`
- [ ] Vérifier manifest.json chargé
- [ ] Cliquer sur icône **Installer** dans barre d'adresse
- [ ] Confirmer ouverture en mode **standalone**

### Sur Chrome Android
- [ ] Accéder à l'URL sur mobile
- [ ] Attendre popup "Ajouter à l'écran d'accueil"
- [ ] Installer l'app
- [ ] Lancer depuis l'écran d'accueil
- [ ] Confirmer mode **standalone** (plein écran)

### Lighthouse
- [ ] Lancer audit PWA
- [ ] Score ≥ 95%
- [ ] "Installable" ✅

---

## ❗ Troubleshooting

### "Installer" n'apparaît pas
- Vérifier HTTPS (obligatoire, automatique sur Vercel)
- Vérifier SW actif : DevTools > Application > Service Workers
- Vérifier manifest.json accessible : `/manifest.json`
- Vider cache et recharger (`Ctrl+Shift+R`)

### SW ne se met pas à jour
- Aller dans DevTools > Application > Service Workers
- Cliquer **Update** ou **Unregister**
- Recharger la page

### L'app s'ouvre dans Chrome (pas standalone)
- Désinstaller et réinstaller l'app
- Vérifier `"display": "standalone"` dans manifest.json

---

## 🔧 Configuration technique

### next.config.ts
```typescript
const withPWA = require('@ducanh2912/next-pwa').default({
  dest: 'public',
  disable: process.env.NODE_ENV === 'development',
  register: true,           // Auto-register SW
  skipWaiting: true,        // Update immediately
  scope: '/',               // Full app coverage
  sw: 'sw.js',
  cacheOnFrontEndNav: true,
  reloadOnOnline: true,
  fallbacks: {
    document: '/offline'    // Offline page
  },
});
```

### package.json
```json
{
  "scripts": {
    "build": "next build --webpack"  // ⚠️ CRITIQUE pour PWA
  }
}
```

---

## 📊 Résultat attendu

Une fois installée, l'application :
- ✅ S'ouvre comme une **application native**
- ✅ Pas de barre d'adresse Chrome
- ✅ Icône dans le menu/bureau
- ✅ Fonctionne **offline** (page `/offline`)
- ✅ Met à jour le cache automatiquement
- ✅ Notifications possibles (à implémenter)

---

**L'app est prête pour l'installation sur tous les appareils !** 🎉
