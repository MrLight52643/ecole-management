/**
 * Retourne l'URL de l'image
 */
export function getProxiedImageUrl(imageUrl: string | null | undefined): string {
  if (!imageUrl) return '/placeholder-avatar.png';
  return imageUrl;
}
