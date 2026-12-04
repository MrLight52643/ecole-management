import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Badge } from '@/components/ui/badge';
import type { RecitationPoeme } from '@/lib/actions/poemes';

export default function HistoriquePoeme({ recitations }: { recitations: RecitationPoeme[] }) {
  if (recitations.length === 0) {
    return <p className="text-sm text-gray-500">Aucun passage pour l&apos;instant.</p>;
  }

  return (
    <ul className="divide-y">
      {recitations.map((r) => (
        <li key={r.id} className="py-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="text-gray-500 w-24">
            {format(new Date(`${r.date_recitation}T00:00:00`), 'd MMM yyyy', { locale: fr })}
          </span>
          <span className="font-medium">
            Vers {r.vers_debut}
            {r.vers_fin !== r.vers_debut && ` à ${r.vers_fin}`}
          </span>
          {r.resultat === 'recite' ? (
            <Badge className="bg-green-100 text-green-700 border-green-200 hover:bg-green-100">Récité</Badge>
          ) : (
            <Badge className="bg-red-100 text-red-700 border-red-200 hover:bg-red-100">À refaire</Badge>
          )}
          {r.remarque && <span className="w-full text-gray-600 italic">{r.remarque}</span>}
        </li>
      ))}
    </ul>
  );
}
