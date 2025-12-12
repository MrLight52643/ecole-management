/**
 * Convertit une URL Supabase Storage en URL proxy locale
 * pour contourner le blocage des IP privées de Next.js
 */
export function getProxiedImageUrl(supabaseUrl: string | null | undefined): string {
  if (!supabaseUrl) return '/placeholder-avatar.png';

  // Si c'est déjà une URL proxy locale, la retourner telle quelle
  if (supabaseUrl.startsWith('/api/image/')) return supabaseUrl;

  // Extraire le chemin après /storage/v1/object/public/
  const match = supabaseUrl.match(/\/storage\/v1\/object\/public\/(.+)$/);
  if (match) {
    return `/api/image/${match[1]}`;
  }

  // Fallback: retourner l'URL originale
  return supabaseUrl;
}
