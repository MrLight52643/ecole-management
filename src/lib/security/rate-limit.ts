/**
 * Rate Limiter persistant via PostgreSQL (table rate_limits)
 * Utilisable uniquement côté serveur Node (Server Actions, Route Handlers)
 */

import { headers } from "next/headers";
import { queryOne, execute } from "@/lib/db";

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

// Création lazy de la table (idempotente), une seule fois par process
let tableReady: Promise<unknown> | null = null;

function ensureTable(): Promise<unknown> {
  if (!tableReady) {
    tableReady = execute(
      `CREATE TABLE IF NOT EXISTS rate_limits (
        identifier TEXT PRIMARY KEY,
        count INTEGER NOT NULL,
        reset_time TIMESTAMPTZ NOT NULL
      )`
    ).catch((error) => {
      tableReady = null;
      throw error;
    });
  }
  return tableReady;
}

/**
 * Vérifie si une requête dépasse la limite (compteur atomique en base)
 * Fail-open : en cas d'erreur DB, ne bloque pas la requête
 * @param identifier - Identifiant unique (ex: "login:1.2.3.4")
 * @param config - Configuration du rate limit
 * @returns true si la limite est dépassée
 */
export async function isRateLimited(
  identifier: string,
  config: RateLimitConfig
): Promise<boolean> {
  try {
    await ensureTable();

    const row = await queryOne<{ count: number }>(
      `INSERT INTO rate_limits (identifier, count, reset_time)
       VALUES ($1, 1, now() + make_interval(secs => $2))
       ON CONFLICT (identifier) DO UPDATE SET
         count = CASE WHEN rate_limits.reset_time <= now() THEN 1 ELSE rate_limits.count + 1 END,
         reset_time = CASE WHEN rate_limits.reset_time <= now() THEN now() + make_interval(secs => $2) ELSE rate_limits.reset_time END
       RETURNING count`,
      [identifier, config.windowMs / 1000]
    );

    // Nettoyage opportuniste des fenêtres expirées depuis plus de 24h
    if (Math.random() < 0.01) {
      execute(
        `DELETE FROM rate_limits WHERE reset_time < now() - interval '1 day'`
      ).catch(() => {});
    }

    return (row?.count ?? 0) > config.maxRequests;
  } catch (error) {
    console.error("Erreur rate limit (fail-open):", error);
    return false;
  }
}

/**
 * Réinitialise le compteur pour un identifier (ex: après login réussi)
 * @param identifier - Identifiant unique
 */
export async function resetRateLimit(identifier: string): Promise<void> {
  try {
    await execute(`DELETE FROM rate_limits WHERE identifier = $1`, [
      identifier,
    ]);
  } catch (error) {
    console.error("Erreur reset rate limit:", error);
  }
}

/**
 * Obtient l'IP du client depuis les headers (Server Actions)
 * @returns IP du client
 */
export async function getClientIpFromHeaders(): Promise<string> {
  const h = await headers();

  const forwarded = h.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }

  const cfConnectingIp = h.get("cf-connecting-ip");
  if (cfConnectingIp) {
    return cfConnectingIp;
  }

  const realIp = h.get("x-real-ip");
  if (realIp) {
    return realIp;
  }

  return "unknown";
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
