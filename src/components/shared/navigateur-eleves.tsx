'use client';

import { useMemo } from 'react';
import { Combobox } from '@/components/ui/combobox';
import { cn } from '@/lib/utils';

export type EntreeEleve = {
  id: string;
  label: string;
};

interface NavigateurElevesProps {
  entrees: EntreeEleve[];
  onAvantSaut?: (id: string) => void;
  className?: string;
}

// En dessous de ce nombre d'eleves, la liste tient a l'ecran : l'outil encombrerait
const SEUIL_AFFICHAGE = 8;

// Premiere lettre du label, accents retires pour que "Élodie" tombe sous E
function initiale(label: string): string {
  const sansAccent = label.normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  return /^[a-zA-Z]/.test(sansAccent) ? sansAccent.charAt(0).toUpperCase() : '';
}

/**
 * Sauter directement a un eleve dans une longue liste, sans la parcourir.
 * L'appelant pose `data-eleve-id={id}` sur la ligne ou le bloc de chaque eleve.
 */
export function NavigateurEleves({ entrees, onAvantSaut, className }: NavigateurElevesProps) {
  // Une lettre par initiale presente, associee au premier eleve qui la porte
  const lettres = useMemo(() => {
    const premiers = new Map<string, string>();
    entrees.forEach((entree) => {
      const lettre = initiale(entree.label);
      if (lettre && !premiers.has(lettre)) {
        premiers.set(lettre, entree.id);
      }
    });
    return [...premiers.entries()].sort(([a], [b]) => a.localeCompare(b, 'fr'));
  }, [entrees]);

  const options = useMemo(
    () => entrees.map((entree) => ({ value: entree.id, label: entree.label })),
    [entrees]
  );

  if (entrees.length < SEUIL_AFFICHAGE) {
    return null;
  }

  const sauterVers = (id: string) => {
    onAvantSaut?.(id);

    // Laisser un eventuel depliage se peindre avant de mesurer la position
    requestAnimationFrame(() => {
      const cible = document.querySelector<HTMLElement>(`[data-eleve-id="${id}"]`);
      if (!cible) return;

      cible.scrollIntoView({ behavior: 'smooth', block: 'center' });

      // Surlignage en style inline : il passe devant les classes de fond
      // des lignes (hover, lignes depliees) quel que soit l'ordre du CSS
      cible.style.transition = 'background-color 0.4s';
      cible.style.backgroundColor = '#fef3c7';
      setTimeout(() => {
        cible.style.backgroundColor = '';
      }, 1200);
    });
  };

  return (
    <div className={cn('flex flex-col gap-2 sm:flex-row sm:items-center', className)}>
      <Combobox
        options={options}
        onValueChange={sauterVers}
        placeholder="Aller à l'élève..."
        searchPlaceholder="Nom de l'élève..."
        emptyText="Aucun élève"
        className="w-full sm:w-[240px]"
      />

      <div className="flex gap-1 overflow-x-auto pb-1 -mb-1">
        {lettres.map(([lettre, id]) => (
          <button
            key={lettre}
            type="button"
            onClick={() => sauterVers(id)}
            className="h-7 w-7 shrink-0 rounded text-xs font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            title={`Aller aux élèves en ${lettre}`}
          >
            {lettre}
          </button>
        ))}
      </div>
    </div>
  );
}
