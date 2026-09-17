import type { NextConfig } from "next";

// ✅ Lazy load des plugins : chargés uniquement quand nécessaires
const isProd = process.env.NODE_ENV === 'production';
const isAnalyze = process.env.ANALYZE === 'true';

// PWA : chargé uniquement en production
const withPWA = isProd
  ? require('@ducanh2912/next-pwa').default({
      dest: 'public',
      disable: false,
      register: true,
      skipWaiting: true,
      clientsClaim: true,
      scope: '/',
      sw: 'sw.js',
      cacheOnFrontEndNav: false,
      aggressiveFrontEndNavCaching: false,
      reloadOnOnline: true,
      fallbacks: {
        document: '/offline',
      },
      // Worker personnalisé avec le push handler intégré
      customWorkerSrc: 'src/worker',
      workboxOptions: {
        runtimeCaching: [
          // Assets immuables (hash dans le nom de fichier) : cache agressif sans risque de péremption
          {
            urlPattern: /\/_next\/static\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'next-static',
              expiration: {
                maxEntries: 150,
                maxAgeSeconds: 30 * 24 * 60 * 60,
              },
            },
          },
          // Photos d'élèves jusqu'à 5 Mo pièce : maxEntries seul ne borne pas la taille totale
          // du cache (constaté à 282 Mo sur un poste), donc plafond bas + péremption courte
          {
            urlPattern: /\.(?:png|jpg|jpeg|gif|webp|svg|ico|woff|woff2|ttf)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'static-assets',
              expiration: {
                maxEntries: 60,
                maxAgeSeconds: 7 * 24 * 60 * 60,
              },
            },
          },
          // Navigations HTML : JAMAIS de cache. Un document périmé référence des IDs de
          // Server Action supprimés au redéploiement, ce qui casse le login (Chrome/Safari).
          // NetworkOnly déclenche quand même le fallback /offline si le réseau est absent.
          {
            urlPattern: ({ request }: { request: Request }) => request.mode === 'navigate',
            handler: 'NetworkOnly',
          },
        ],
      },
    })
  : (config: NextConfig) => config;

// Bundle Analyzer : chargé uniquement si ANALYZE=true
const withBundleAnalyzer = isAnalyze
  ? require('@next/bundle-analyzer')({ enabled: true })
  : (config: NextConfig) => config;

const nextConfig: NextConfig = {
  // ✅ Mode standalone pour Docker (génère un serveur autonome)
  output: 'standalone',

  // ✅ Turbopack activé en dev via --turbo flag (PWA utilise webpack en prod)
  // Pas besoin de config ici, on utilise le flag CLI

  // ✅ Fix hot reload sur WSL2 avec fichiers Windows (/mnt/c/...)
  webpack: (config, { dev }) => {
    if (dev) {
      config.watchOptions = {
        poll: 1000, // Vérifie les changements toutes les secondes
        aggregateTimeout: 300, // Délai avant rebuild
      };
    }

    // ✅ Memory optimizations for low-RAM environments (4GB WSL2)
    if (process.env.LIGHT_BUILD === 'true' && !dev) {
      // Disable parallel processing to reduce memory
      config.parallelism = 1;
      // Disable cache to save memory (trades speed for RAM)
      config.cache = false;
    }

    return config;
  },

  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'ui-avatars.com',
        port: '',
        pathname: '/api/**',
      },
    ],
    // ✅ Sécurité renforcée : SVG désactivés pour éviter les risques XSS
    dangerouslyAllowSVG: false,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    unoptimized: false,
    // ✅ Formats d'images modernes : AVIF + WebP (-50% de poids)
    formats: ['image/avif', 'image/webp'],
    // ✅ Optimisé : 4 breakpoints au lieu de 8 (-50% de variants)
    deviceSizes: [640, 828, 1200, 1920],
    // ✅ Optimisé : 3 tailles au lieu de 8 (-62% de variants)
    imageSizes: [32, 96, 256],
    // Cache minimum 60 secondes
    minimumCacheTTL: 60,
  },
  // Optimisations de performance
  experimental: {
    optimizePackageImports: [
      'lucide-react',
      // Importe par app-topbar, donc present dans tous les layouts
      '@phosphor-icons/react',
      '@radix-ui/react-icons',
      'recharts',
      'date-fns',
      'react-hook-form',
    ],
  },
  // Optimisation du bundle
  productionBrowserSourceMaps: false,
  // Compression
  compress: true,
  // Headers de cache optimisés
  async headers() {
    return [
      // Headers spécifiques pour le manifest PWA
      {
        source: '/manifest.json',
        headers: [
          {
            key: 'Content-Type',
            value: 'application/manifest+json',
          },
          {
            key: 'Cache-Control',
            value: 'public, max-age=0, must-revalidate',
          },
        ],
      },
      // Headers spécifiques pour le service worker
      {
        source: '/sw.js',
        headers: [
          {
            key: 'Content-Type',
            value: 'application/javascript; charset=utf-8',
          },
          {
            key: 'Cache-Control',
            value: 'public, max-age=0, must-revalidate',
          },
          {
            key: 'Service-Worker-Allowed',
            value: '/',
          },
        ],
      },
      // Headers globaux
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on'
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload'
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff'
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN'
          },
        ],
      },
    ];
  },
};

export default withPWA(withBundleAnalyzer(nextConfig));
