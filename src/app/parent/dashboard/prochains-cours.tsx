import { getProchainsCours } from '@/lib/actions/parent';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Clock, CalendarDays, Users, CalendarPlus } from 'lucide-react';

export default async function ProchainsCours() {
  const result = await getProchainsCours();

  if (!result.success || !result.data || result.data.length === 0) {
    return null;
  }

  const cours = result.data;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-lg flex items-center gap-2">
          <CalendarDays className="h-5 w-5 text-indigo-600" />
          Prochains cours
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {cours.map((c, idx) => (
          <div
            key={idx}
            className={`flex items-center gap-3 p-3 rounded-lg border ${
              c.estAujourdhui
                ? 'bg-indigo-50 border-indigo-200'
                : c.estDemain
                ? 'bg-blue-50 border-blue-200'
                : 'bg-gray-50 border-gray-200'
            }`}
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium text-sm">{c.classe_nom}</span>
                {c.estAujourdhui && (
                  <Badge className="bg-indigo-600 text-xs">Aujourd'hui</Badge>
                )}
                {c.estDemain && (
                  <Badge variant="outline" className="text-blue-600 border-blue-300 text-xs">
                    Demain
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-3 mt-1 text-xs text-gray-600">
                <span className="flex items-center gap-1">
                  <CalendarDays className="h-3 w-3" />
                  {c.jour}
                </span>
                {c.horaire_debut && (
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {c.horaire_debut}
                    {c.horaire_fin && ` - ${c.horaire_fin}`}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 mt-1 text-xs text-gray-500">
                <Users className="h-3 w-3" />
                {c.enfants.map(e => e.prenom).join(', ')}
              </div>
            </div>
          </div>
        ))}

        {/* Le planning entre dans l'agenda du telephone : plus besoin de revenir le lire */}
        <a
          href="/api/calendrier/cours"
          download="cours.ics"
          className="flex items-center justify-center gap-2 pt-1 text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400"
        >
          <CalendarPlus className="h-4 w-4" />
          Ajouter à mon calendrier
        </a>
      </CardContent>
    </Card>
  );
}
