import Image from 'next/image';
import { getProxiedImageUrl } from '@/lib/utils/image';
import { cn } from '@/lib/utils';

type ElevePhotoProps = {
  photoUrl: string | null | undefined;
  alt: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  priority?: boolean;
  className?: string;
};

const sizeClasses = {
  sm: 'h-12 w-12',
  md: 'h-24 w-24',
  lg: 'h-40 w-40',
  xl: 'h-64 w-64',
};

const sizes = {
  sm: '48px',
  md: '96px',
  lg: '160px',
  xl: '256px',
};

/**
 * Composant optimisé pour afficher les photos d'élèves
 * - Lazy loading par défaut (sauf si priority=true)
 * - Sizes appropriées pour responsive
 * - Formats modernes (WebP, AVIF) automatiques
 * - Placeholder pour photos manquantes
 */
export function ElevePhoto({
  photoUrl,
  alt,
  size = 'md',
  priority = false,
  className,
}: ElevePhotoProps) {
  return (
    <div className={cn('relative overflow-hidden rounded-full border-2 border-gray-200', sizeClasses[size], className)}>
      <Image
        src={getProxiedImageUrl(photoUrl)}
        alt={alt}
        fill
        sizes={sizes[size]}
        className="object-cover"
        priority={priority}
        loading={priority ? undefined : 'lazy'}
      />
    </div>
  );
}
