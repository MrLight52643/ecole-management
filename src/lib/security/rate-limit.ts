/**
 * Rate Limiter simple avec cache mémoire
 * Pour une production distribuée, considérer Redis/Upstash
 */

type RateLimitEntry = {
  count: number;
  resetTime: number;
};

// Cache en mémoire des tentatives
const limitCache = new Map<string, RateLimitEntry>();

// Nettoyage automatique du cache toutes les heures
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of limitCache.entries()) {
    if (now > entry.resetTime) {
      limitCache.delete(key);
    }
  }
}, 60 * 60 * 1000); // 1 heure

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
 * @param identifier - Identifiant unique (IP, user_id, etc.)
 * @param config - Configuration du rate limit
 * @returns true si la limite est dépassée
 */
export async function isRateLimited(
  identifier: string,
  config: RateLimitConfig
): Promise<boolean> {
  // 🚨 RATE LIMITING TEMPORAIREMENT DÉSACTIVÉ POUR TESTS RLS 🚨
  return false;

  /* CODE ORIGINAL (RÉACTIVER APRÈS TESTS)
  const now = Date.now();
  const entry = limitCache.get(identifier);

  if (!entry || now > entry.resetTime) {
    // Nouvelle fenêtre ou première requête
    limitCache.set(identifier, {
      count: 1,
      resetTime: now + config.windowMs,
    });
    return false;
  }

  // Incrémenter le compteur
  entry.count++;
  limitCache.set(identifier, entry);

  // Vérifier si la limite est dépassée
  return entry.count > config.maxRequests;
  */
}

/**
 * Récupère les informations de rate limit pour un identifier
 * @param identifier - Identifiant unique
 * @returns Informations de rate limit ou null
 */
export async function getRateLimitInfo(identifier: string): Promise<{
  remaining: number;
  resetTime: number;
  total: number;
} | null> {
  const entry = limitCache.get(identifier);
  if (!entry) return null;

  return {
    remaining: Math.max(0, RATE_LIMITS.API_GENERAL.maxRequests - entry.count),
    resetTime: entry.resetTime,
    total: RATE_LIMITS.API_GENERAL.maxRequests,
  };
}

/**
 * Réinitialise le compteur pour un identifier
 * @param identifier - Identifiant unique
 */
export async function resetRateLimit(identifier: string): Promise<void> {
  limitCache.delete(identifier);
}

/**
 * Obtient l'IP du client depuis la requête
 * @param request - NextRequest
 * @returns IP du client
 */
export function getClientIp(request: Request): string {
  // Vercel et autres hébergeurs utilisent x-forwarded-for
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }

  // Cloudflare
  const cfConnectingIp = request.headers.get("cf-connecting-ip");
  if (cfConnectingIp) {
    return cfConnectingIp;
  }

  // x-real-ip
  const realIp = request.headers.get("x-real-ip");
  if (realIp) {
    return realIp;
  }

  // Fallback
  return "unknown";
}
