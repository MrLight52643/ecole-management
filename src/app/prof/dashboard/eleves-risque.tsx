import { getElevesARisque } from '@/lib/actions/professeur';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, User } from 'lucide-react';
import Link from 'next/link';

export async function ElevesRisque() {
  const result = await getElevesARisque();

  if (!result.success || !result.data || result.data.length === 0) {
    return null;
  }

  const eleves = result.data.slice(0, 5); // Limiter à 5

  return (
    <Card className="border-orange-200 bg-orange-50/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg flex items-center gap-2 text-orange-800">
          <AlertTriangle className="h-5 w-5" />
          Élèves à surveiller
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {eleves.map((eleve) => (
            <Link
              key={eleve.eleve_id}
              href={`/prof/eleves/${eleve.eleve_id}`}
              className="block"
            >
              <div className="flex items-center justify-between p-3 rounded-lg bg-white hover:bg-orange-100 transition-colors border border-orange-100">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-full bg-orange-100">
                    <User className="h-4 w-4 text-orange-600" />
                  </div>
                  <div>
                    <p className="font-medium text-sm">
                      {eleve.prenom} {eleve.nom}
                    </p>
                    <p className="text-xs text-gray-500">{eleve.classe_nom}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant="outline"
                    className={
                      eleve.taux_presence < 70
                        ? 'bg-red-100 text-red-700 border-red-200'
                        : 'bg-orange-100 text-orange-700 border-orange-200'
                    }
                  >
                    {eleve.taux_presence}%
                  </Badge>
                  <Badge variant="outline" className="bg-red-50 text-red-600 border-red-200">
                    {eleve.absences_non_justifiees} abs.
                  </Badge>
                </div>
              </div>
            </Link>
          ))}
        </div>
        {result.data.length > 5 && (
          <p className="text-xs text-center text-orange-600 mt-3">
            + {result.data.length - 5} autres élèves à surveiller
          </p>
        )}
      </CardContent>
    </Card>
  );
}
