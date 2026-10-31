'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { definirSensClasse, definirSensEleve } from '@/lib/actions/progression-paliers';
import type { SensPalier1 } from '@/lib/helpers/paliers-coran';

const COMME_LA_CLASSE = 'classe';

export default function SensPalierSelect({
  cible,
  id,
  sens,
}: {
  cible: 'eleve' | 'classe';
  id: string;
  sens: SensPalier1 | null;
}) {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);

  const choisir = async (valeur: string) => {
    setEnCours(true);
    const result =
      cible === 'classe'
        ? await definirSensClasse(id, valeur as SensPalier1)
        : await definirSensEleve(id, valeur === COMME_LA_CLASSE ? null : (valeur as SensPalier1));
    setEnCours(false);

    if (!result.success) {
      toast.error(result.error || 'Impossible de modifier le sens');
      return;
    }

    toast.success('Sens du palier 1 enregistré');
    router.refresh();
  };

  return (
    <Select
      value={sens ?? (cible === 'eleve' ? COMME_LA_CLASSE : undefined)}
      onValueChange={choisir}
      disabled={enCours}
    >
      <SelectTrigger className="h-8 w-full sm:w-64" aria-label="Sens du palier 1">
        <SelectValue placeholder="Sens du palier 1 non défini" />
      </SelectTrigger>
      <SelectContent>
        {cible === 'eleve' && <SelectItem value={COMME_LA_CLASSE}>Comme sa classe</SelectItem>}
        <SelectItem value="descendant">An-Nas → An-Naba (114 → 78)</SelectItem>
        <SelectItem value="ascendant">An-Naba → An-Nas (78 → 114)</SelectItem>
      </SelectContent>
    </Select>
  );
}
