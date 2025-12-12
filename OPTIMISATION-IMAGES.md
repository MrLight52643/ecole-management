# Optimisation des Images

## Images Statiques (public/)

### État actuel
- `logo.png` : **1.9 MB** ⚠️
- `favicon.png` : **2.2 MB** ⚠️

### Optimisation Recommandée

#### Option 1: Convertir manuellement en WebP
Utiliser un outil en ligne comme [Squoosh](https://squoosh.app/) :
1. Uploader `logo.png` et `favicon.png`
2. Choisir format WebP
3. Qualité: 85%
4. Télécharger et remplacer

**Gain attendu : ~70-80% de réduction**

#### Option 2: Utiliser sharp localement (Windows)
```bash
# Installer sharp-cli
npm install -g sharp-cli

# Convertir
npx sharp -i public/logo.png -o public/logo.webp --webp-quality 85
npx sharp -i public/favicon.png -o public/favicon.webp --webp-quality 85
```

#### Option 3: Compresser PNG
Utiliser [TinyPNG](https://tinypng.com/) pour réduire la taille des PNG existants sans perte de qualité visible.

## Images Dynamiques (Supabase Storage)

### Configuration Actuelle ✅
- Formats modernes activés (AVIF, WebP) dans `next.config.ts`
- Lazy loading sur toutes les photos d'élèves
- Sizes optimisées pour responsive
- Cache CDN Vercel automatique

### Composant Optimisé
Utiliser `<ElevePhoto>` pour afficher les photos :
```tsx
import { ElevePhoto } from '@/components/eleve-photo';

<ElevePhoto
  photoUrl={eleve.photo_url}
  alt={`Photo de ${eleve.prenom}`}
  size="md" // sm, md, lg, xl
  priority={false} // true pour images above the fold
/>
```

## Vérification Performance

### Lighthouse
1. Ouvrir DevTools Chrome
2. Onglet Lighthouse
3. Cocher "Performance"
4. "Generate report"

**Cible : Score > 90**

### Metrics à surveiller
- **LCP** (Largest Contentful Paint) : < 2.5s
- **CLS** (Cumulative Layout Shift) : < 0.1
- **FID** (First Input Delay) : < 100ms

## CDN Vercel

Tous les assets statiques (`public/*`) sont automatiquement servis via le CDN Vercel :
- Cache global edge
- Compression Brotli/Gzip
- Headers optimisés (1 an de cache)

### Headers Actifs
- `Cache-Control: public, max-age=31536000, immutable`
- Compression automatique
- HTTP/2 Push
