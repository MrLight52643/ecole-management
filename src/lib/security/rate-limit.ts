/**
 * Rate Limiter avec Redis (production) et fallback mémoire (développement)
 */

import { Redis } from '@upstash/redis';

type RateLimitEntry = {
  count: number;
  resetTime: number;
};

// Cache en mémoire pour fallback (développement)
const memoryCache = new Map<string, RateLimitEntry>();

// Client Redis (configuré uniquement si variables d'env présentes)
let redisClient: Redis | null = null;

try {
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    redisClient = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    });
  }
} catch (error) {
  console.warn('Redis non configuré, utilisation du cache mémoire:', error);
}

// Nettoyage automatique du cache mémoire toutes les heures
if (!redisClient) {
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of memoryCache.entries()) {
      if (now > entry.resetTime) {
        memoryCache.delete(key);
      }
    }
  }, 60 * 60 * 1000);
}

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
 * Vérifie si une requête dépasse la limite (version Redis)
 */
async function isRateLimitedRedis(
  identifier: string,
  config: RateLimitConfig
): Promise<boolean> {
  if (!redisClient) {
    throw new Error('Redis client not initialized');
  }

  const key = `ratelimit:${identifier}`;
  const now = Date.now();

  try {
    // Utiliser pipeline pour atomicité
    const pipeline = redisClient.pipeline();
    pipeline.get(key);
    pipeline.incr(key);
    const results = await pipeline.exec();

    const currentData = results[0] as { count: number; resetTime: number } | null;
    const newCount = results[1] as number;

    if (!currentData) {
      // Première requête, définir l'expiration
      const resetTime = now + config.windowMs;
      await redisClient.set(key, { count: newCount, resetTime }, {
        px: config.windowMs, // Expiration en millisecondes
      });
      return false;
    }

    // Vérifier si la fenêtre a expiré
    if (now > currentData.resetTime) {
      // Nouvelle fenêtre
      const resetTime = now + config.windowMs;
      await redisClient.set(key, { count: 1, resetTime }, {
        px: config.windowMs,
      });
      return false;
    }

    // Mettre à jour le compteur
    await redisClient.set(key, { count: newCount, resetTime: currentData.resetTime }, {
      pxat: currentData.resetTime, // Expirer au même moment que la fenêtre
    });

    return newCount > config.maxRequests;
  } catch (error) {
    console.error('Erreur Redis rate limit:', error);
    // En cas d'erreur Redis, on laisse passer (fail-open)
    return false;
  }
}

/**
 * Vérifie si une requête dépasse la limite (version mémoire)
 */
function isRateLimitedMemory(
  identifier: string,
  config: RateLimitConfig
): boolean {
  const now = Date.now();
  const entry = memoryCache.get(identifier);

  if (!entry || now > entry.resetTime) {
    // Nouvelle fenêtre ou première requête
    memoryCache.set(identifier, {
      count: 1,
      resetTime: now + config.windowMs,
    });
    return false;
  }

  // Incrémenter le compteur
  entry.count++;
  memoryCache.set(identifier, entry);

  // Vérifier si la limite est dépassée
  return entry.count > config.maxRequests;
}

/**
 * Vérifie si une requête dépasse la limite
 * Utilise Redis en production, mémoire en développement
 */
export async function isRateLimited(
  identifier: string,
  config: RateLimitConfig
): Promise<boolean> {
  if (redisClient) {
    return isRateLimitedRedis(identifier, config);
  }
  return isRateLimitedMemory(identifier, config);
}

/**
 * Récupère les informations de rate limit pour un identifier
 */
export async function getRateLimitInfo(identifier: string): Promise<{
  remaining: number;
  resetTime: number;
  total: number;
} | null> {
  if (redisClient) {
    try {
      const key = `ratelimit:${identifier}`;
      const data = await redisClient.get<{ count: number; resetTime: number }>(key);
      if (!data) return null;

      return {
        remaining: Math.max(0, RATE_LIMITS.API_GENERAL.maxRequests - data.count),
        resetTime: data.resetTime,
        total: RATE_LIMITS.API_GENERAL.maxRequests,
      };
    } catch (error) {
      console.error('Erreur récupération rate limit info:', error);
      return null;
    }
  }

  // Version mémoire
  const entry = memoryCache.get(identifier);
  if (!entry) return null;

  return {
    remaining: Math.max(0, RATE_LIMITS.API_GENERAL.maxRequests - entry.count),
    resetTime: entry.resetTime,
    total: RATE_LIMITS.API_GENERAL.maxRequests,
  };
}

/**
 * Réinitialise le compteur pour un identifier
 */
export async function resetRateLimit(identifier: string): Promise<void> {
  if (redisClient) {
    try {
      await redisClient.del(`ratelimit:${identifier}`);
    } catch (error) {
      console.error('Erreur reset rate limit:', error);
    }
  } else {
    memoryCache.delete(identifier);
  }
}

/**
 * Obtient l'IP du client depuis la requête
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

/**
 * Vérifie si Redis est configuré et actif
 */
export function isRedisEnabled(): boolean {
  return redisClient !== null;
}
