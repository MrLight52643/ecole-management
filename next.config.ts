import type { NextConfig } from "next";
const withPWA = require('@ducanh2912/next-pwa').default({
  dest: 'public',
  disable: process.env.NODE_ENV === 'development',
  register: true,
  skipWaiting: true,
  clientsClaim: true, // ← Force prise de contrôle immédiate
  scope: '/',
  sw: 'sw.js',
  cacheOnFrontEndNav: true,
  aggressiveFrontEndNavCaching: true,
  reloadOnOnline: true,
  fallbacks: {
    document: '/offline',
  },
  // Stratégie de cache optimisée pour mises à jour
  workboxOptions: {
    // Importer le handler push personnalisé
    importScripts: ['/sw-push-handler.js'],
    runtimeCaching: [
      {
        urlPattern: /^https?.*/, // Toutes les requêtes HTTP(S)
        handler: 'NetworkFirst', // ← Réseau prioritaire
        options: {
          cacheName: 'offline-cache',
          networkTimeoutSeconds: 3,
          expiration: {
            maxEntries: 200,
            maxAgeSeconds: 7 * 24 * 60 * 60, // 7 jours
          },
        },
      },
    ],
  },
});
const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
});

const nextConfig: NextConfig = {
  // Force webpack (next-pwa ne supporte pas Turbopack)
  turbopack: {},
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'mxhvcgxzjrophndsklmb.supabase.co',
        port: '',
        pathname: '/storage/v1/object/public/**',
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
