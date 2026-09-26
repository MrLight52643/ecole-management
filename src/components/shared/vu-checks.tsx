import { CheckCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Accuse de lecture facon WhatsApp : gris = pas encore vu, bleu = vu par un parent.
 * Rien n'est affiche si aucune notification n'a ete tracee (vu === null/undefined).
 */
export function VuChecks({ vu, detail, className }: { vu: boolean | null | undefined; detail?: string; className?: string }) {
  if (vu === null || vu === undefined) return null;

  const libelle = vu ? 'Vu par le parent' : 'Pas encore vu par le parent';

  return (
    <span
      className={cn('inline-flex items-center gap-1 text-xs', vu ? 'text-sky-500' : 'text-gray-400', className)}
      title={libelle}
      aria-label={libelle}
    >
      <CheckCheck className="h-4 w-4" />
      {detail}
    </span>
  );
}
