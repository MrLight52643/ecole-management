'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export type PeriodeHistorique = '30j' | 'annee' | 'tout';

export const PERIODE_LABELS: Record<PeriodeHistorique, string> = {
  '30j': '30 derniers jours',
  annee: 'Année scolaire en cours',
  tout: 'Tout l\'historique',
};

export function PeriodeSelector({ value }: { value: PeriodeHistorique }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const handleChange = (periode: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (periode === '30j') {
      params.delete('periode');
    } else {
      params.set('periode', periode);
    }
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  return (
    <Select value={value} onValueChange={handleChange}>
      <SelectTrigger className="w-[200px]">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {(Object.keys(PERIODE_LABELS) as PeriodeHistorique[]).map((p) => (
          <SelectItem key={p} value={p}>
            {PERIODE_LABELS[p]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
