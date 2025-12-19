/**
 * Retourne l'URL de l'image Supabase Storage
 * Les buckets sont publics, pas besoin de proxy
 */
export function getProxiedImageUrl(supabaseUrl: string | null | undefined): string {
  if (!supabaseUrl) return '/placeholder-avatar.png';

  // Retourner directement l'URL Supabase (les buckets sont publics)
  return supabaseUrl;
}
