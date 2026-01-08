/**
 * Rate Limiter compatible Edge Runtime
 *
 * ⚠️ LIMITATIONS :
 * - Edge Runtime n'a pas de mémoire persistante entre requêtes
 * - Map en mémoire ne fonctionne PAS (chaque requête est isolée)
 * - setInterval n'existe PAS dans Edge Runtime
 *
 * 📌 SOLUTIONS POUR LA PRODUCTION :
 * 1. Vercel KV (Key-Value Store) - Gratuit jusqu'à 256MB
 * 2. Upstash Redis - Edge-native, payant
 * 3. Cloudflare KV - Si hébergé sur Cloudflare
 *
 * Pour l'instant : Rate limiting désactivé (return false)
 */

export type RateLimitConfig = {
  /**
   * Nombre maximum de requêtes autorisées
   */
  maxRequests: number;
  /**
   * Fenêtre de temps en millisecondes
   */
  windowMs: number;
};

/**
 * Configurations par défaut pour différents endpoints
 */
export const RATE_LIMITS = {
  // Login: 5 tentatives par 15 minutes
  LOGIN: {
    maxRequests: 5,
    windowMs: 15 * 60 * 1000,
  },
  // Inscription: 3 soumissions par heure
  INSCRIPTION: {
    maxRequests: 3,
    windowMs: 60 * 60 * 1000,
  },
  // Reset password: 3 tentatives par heure
  PASSWORD_RESET: {
    maxRequests: 3,
    windowMs: 60 * 60 * 1000,
  },
  // API générale: 100 requêtes par minute
  API_GENERAL: {
    maxRequests: 100,
    windowMs: 60 * 1000,
  },
} as const;

/**
 * Vérifie si une requête dépasse la limite
 *
 * ⚠️ DÉSACTIVÉ dans cette version Edge-compatible
 *
 * Pour activer le rate limiting en production :
 * 1. Installer Vercel KV : npm install @vercel/kv
 * 2. Configurer les variables d'environnement (KV_URL, KV_REST_API_*)
 * 3. Implémenter la logique avec kv.get() / kv.set()
 *
 * @param identifier - Identifiant unique (IP, user_id, etc.)
 * @param config - Configuration du rate limit
 * @returns true si la limite est dépassée
 */
export async function isRateLimited(
  identifier: string,
  config: RateLimitConfig
): Promise<boolean> {
  // 🚨 RATE LIMITING TEMPORAIREMENT DÉSACTIVÉ 🚨
  // Compatible Edge Runtime mais nécessite un store externe (Vercel KV, Upstash, etc.)
  return false;

  /*
  // ✅ EXEMPLE D'IMPLÉMENTATION AVEC VERCEL KV (décommenter après configuration)

  import { kv } from '@vercel/kv';

  const now = Date.now();
  const key = `rate_limit:${identifier}`;

  // Récupérer les données depuis Vercel KV
  const entry = await kv.get<{ count: number; resetTime: number }>(key);

  if (!entry || now > entry.resetTime) {
    // Nouvelle fenêtre ou première requête
    await kv.set(key, {
      count: 1,
      resetTime: now + config.windowMs,
    }, {
      px: config.windowMs, // Expiration automatique
    });
    return false;
  }

  // Incrémenter le compteur
  const newCount = entry.count + 1;
  await kv.set(key, {
    count: newCount,
    resetTime: entry.resetTime,
  }, {
    pxat: entry.resetTime, // Expire au même moment que la fenêtre d'origine
  });

  // Vérifier si la limite est dépassée
  return newCount > config.maxRequests;
  */
}

/**
 * Obtient l'IP du client depuis la requête
 *
 * ✅ Compatible Edge Runtime
 *
 * @param request - NextRequest ou Request
 * @returns IP du client
 */
export function getClientIp(request: Request): string {
  // Vercel et autres hébergeurs utilisent x-forwarded-for
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }

  // Cloudflare
  const cfConnectingIp = request.headers.get('cf-connecting-ip');
  if (cfConnectingIp) {
    return cfConnectingIp;
  }

  // x-real-ip
  const realIp = request.headers.get('x-real-ip');
  if (realIp) {
    return realIp;
  }

  // Fallback
  return 'unknown';
}
