import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import type { HistoriqueJustification as Historique } from '@/lib/actions/justifications';

export function HistoriqueJustification({ historique }: { historique: Historique | null | undefined }) {
  if (!historique || historique.length === 0) return null;

  const dater = (date: string | null) =>
    date ? format(new Date(date), 'dd/MM/yyyy', { locale: fr }) : '';

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground">Échanges précédents</p>
      {historique.map((tour, index) => (
        <div key={index} className="space-y-1 border-l-2 border-muted pl-3">
          <p className="text-sm whitespace-pre-wrap break-words">
            <span className="text-xs text-muted-foreground">Parent {dater(tour.date_demande)} : </span>
            {tour.motif}
          </p>
          {tour.raison_refus && (
            <p className="text-sm whitespace-pre-wrap break-words text-red-700">
              <span className="text-xs text-muted-foreground">Refus {dater(tour.date_refus)} : </span>
              {tour.raison_refus}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
