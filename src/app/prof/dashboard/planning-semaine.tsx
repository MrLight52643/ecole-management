import { getPlanningSemaine } from '@/lib/actions/professeur';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar, Clock } from 'lucide-react';
import Link from 'next/link';

const joursOrdre = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

export async function PlanningSemaine() {
  const result = await getPlanningSemaine();

  if (!result.success || !result.data || result.data.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Calendar className="h-5 w-5 text-blue-600" />
            Planning de la semaine
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-center text-gray-500 py-4">Aucun cours programmé</p>
        </CardContent>
      </Card>
    );
  }

  const planning = result.data;
  const aujourdhuiIndex = new Date().getDay();
  const aujourdhuiNom = joursOrdre[aujourdhuiIndex === 0 ? 6 : aujourdhuiIndex - 1];

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-lg flex items-center gap-2">
          <Calendar className="h-5 w-5 text-blue-600" />
          Planning de la semaine
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {planning.map((jour) => {
            const estAujourdhui = jour.jour === aujourdhuiNom;

            return (
              <div
                key={jour.jour}
                className={`rounded-lg p-3 ${
                  estAujourdhui
                    ? 'bg-blue-50 border-2 border-blue-200'
                    : 'bg-gray-50 border border-gray-100'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span
                    className={`font-medium text-sm ${
                      estAujourdhui ? 'text-blue-700' : 'text-gray-700'
                    }`}
                  >
                    {jour.jourNom}
                  </span>
                  {estAujourdhui && (
                    <Badge className="bg-blue-600 text-xs">Aujourd'hui</Badge>
                  )}
                </div>
                <div className="space-y-2">
                  {jour.classes.map((classe) => (
                    <div
                      key={classe.id}
                      className="flex items-center justify-between bg-white rounded p-2 shadow-sm"
                    >
                      <span className="text-sm font-medium">{classe.nom}</span>
                      {classe.horaire_debut && (
                        <span className="flex items-center gap-1 text-xs text-gray-500">
                          <Clock className="h-3 w-3" />
                          {classe.horaire_debut}
                          {classe.horaire_fin && ` - ${classe.horaire_fin}`}
                        </span>
                      )}
                      {estAujourdhui && (
                        <Link href={`/prof/appel/${classe.id}`}>
                          <Button size="sm" variant="outline" className="h-7 text-xs">
                            Appel
                          </Button>
                        </Link>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
