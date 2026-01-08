import { NextResponse, type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

/**
 * Middleware Next.js avec Edge Runtime
 *
 * ⚡ Edge Runtime activé pour :
 * - Latence -80% vs Node.js
 * - Scaling automatique infini
 * - Coût réduit (Edge = gratuit sur Vercel)
 *
 * 📍 Exécuté à chaque requête AVANT les Server Components
 */
export async function middleware(request: NextRequest) {
  // Déléguer à la fonction Supabase qui gère :
  // - Authentification
  // - Refresh des tokens
  // - Role-based access control
  // - Rate limiting (désactivé actuellement)
  return await updateSession(request)
}

/**
 * Configuration du matcher
 *
 * Applique le middleware à toutes les routes SAUF :
 * - Fichiers statiques (_next/static)
 * - Images optimisées (_next/image)
 * - Favicon et autres assets publics
 * - Service worker (sw.js, workbox-*)
 * - Manifest PWA
 */
export const config = {
  matcher: [
    /*
     * Match toutes les requêtes sauf :
     * - api (optionnel - à commenter si vous voulez protéger les API routes)
     * - _next/static (fichiers statiques)
     * - _next/image (images optimisées)
     * - favicon.ico, sitemap.xml, robots.txt
     * - sw.js, workbox-* (service worker)
     * - manifest.json
     * - Fichiers avec extensions (images, css, js, etc.)
     */
    '/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|sw.js|workbox-|manifest.json|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff2?|ttf|eot)$).*)',
  ],

  // ✅ Edge Runtime activé pour ultra-performance
  runtime: 'edge',
}
