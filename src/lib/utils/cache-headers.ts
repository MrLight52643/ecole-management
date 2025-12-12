/**
 * Utilitaires pour les headers de cache HTTP
 */

/**
 * Headers de cache pour les données qui changent rarement
 * Ex: listes de référence, paramètres système
 */
export const CACHE_LONG = {
  'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
};

/**
 * Headers de cache pour les données qui changent moyennement
 * Ex: listes d'élèves, professeurs, classes
 */
export const CACHE_MEDIUM = {
  'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
};

/**
 * Headers de cache pour les données temps réel
 * Ex: dashboard, stats en temps réel
 */
export const CACHE_SHORT = {
  'Cache-Control': 'public, s-maxage=20, stale-while-revalidate=40',
};

/**
 * Pas de cache (données sensibles ou mutations)
 * Ex: authentification, création/modification de données
 */
export const NO_CACHE = {
  'Cache-Control': 'private, no-cache, no-store, must-revalidate',
  'Pragma': 'no-cache',
  'Expires': '0',
};

/**
 * Ajoute les headers de cache à une Response
 */
export function withCacheHeaders(
  response: Response,
  cacheType: 'long' | 'medium' | 'short' | 'none' = 'medium'
): Response {
  const headers = new Headers(response.headers);

  const cacheHeaders = {
    long: CACHE_LONG,
    medium: CACHE_MEDIUM,
    short: CACHE_SHORT,
    none: NO_CACHE,
  }[cacheType];

  Object.entries(cacheHeaders).forEach(([key, value]) => {
    headers.set(key, value);
  });

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
