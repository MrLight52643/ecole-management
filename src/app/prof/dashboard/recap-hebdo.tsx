import { getRecapHebdo } from '@/lib/actions/professeur';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { BarChart3, CheckCircle, XCircle, Clock, Users } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

export async function RecapHebdo() {
  const result = await getRecapHebdo();

  if (!result.success || !result.data) {
    return null;
  }

  const recap = result.data;
  const debutSemaine = format(new Date(recap.semaine.debut), 'd MMM', { locale: fr });
  const finSemaine = format(new Date(recap.semaine.fin), 'd MMM', { locale: fr });

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-purple-600" />
            Récap de la semaine
          </CardTitle>
          <Badge variant="outline" className="text-xs">
            {debutSemaine} - {finSemaine}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        {/* Stats globales */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          <div className="bg-blue-50 rounded-lg p-3 text-center">
            <Users className="h-5 w-5 mx-auto text-blue-600 mb-1" />
            <p className="text-lg font-bold text-blue-700">{recap.total_eleves_vus}</p>
            <p className="text-xs text-blue-600">Élèves vus</p>
          </div>
          <div className="bg-green-50 rounded-lg p-3 text-center">
            <CheckCircle className="h-5 w-5 mx-auto text-green-600 mb-1" />
            <p className="text-lg font-bold text-green-700">{recap.presents}</p>
            <p className="text-xs text-green-600">Présents</p>
          </div>
          <div className="bg-red-50 rounded-lg p-3 text-center">
            <XCircle className="h-5 w-5 mx-auto text-red-600 mb-1" />
            <p className="text-lg font-bold text-red-700">{recap.absents}</p>
            <p className="text-xs text-red-600">Absents</p>
          </div>
          <div className="bg-orange-50 rounded-lg p-3 text-center">
            <Clock className="h-5 w-5 mx-auto text-orange-600 mb-1" />
            <p className="text-lg font-bold text-orange-700">{recap.retards}</p>
            <p className="text-xs text-orange-600">Retards</p>
          </div>
        </div>

        {/* Taux de présence */}
        <div className="bg-gray-50 rounded-lg p-3 mb-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">Taux de présence</span>
            <span
              className={`text-lg font-bold ${
                recap.taux_presence >= 90
                  ? 'text-green-600'
                  : recap.taux_presence >= 75
                  ? 'text-yellow-600'
                  : 'text-red-600'
              }`}
            >
              {recap.taux_presence}%
            </span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
            <div
              className={`h-2 rounded-full ${
                recap.taux_presence >= 90
                  ? 'bg-green-500'
                  : recap.taux_presence >= 75
                  ? 'bg-yellow-500'
                  : 'bg-red-500'
              }`}
              style={{ width: `${recap.taux_presence}%` }}
            />
          </div>
        </div>

        {/* Stats par classe */}
        {recap.par_classe.length > 0 && (
          <div>
            <p className="text-xs font-medium text-gray-500 mb-2">Par classe</p>
            <div className="space-y-2">
              {recap.par_classe.map((c) => {
                const total = c.presents + c.absents + c.retards;
                const taux = total > 0 ? Math.round(((c.presents + c.retards) / total) * 100) : 0;

                return (
                  <div key={c.classe} className="flex items-center justify-between text-sm">
                    <span className="text-gray-700">{c.classe}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-green-600">{c.presents}P</span>
                      <span className="text-red-600">{c.absents}A</span>
                      <span className="text-orange-600">{c.retards}R</span>
                      <Badge
                        variant="outline"
                        className={
                          taux >= 90
                            ? 'bg-green-50 text-green-700'
                            : taux >= 75
                            ? 'bg-yellow-50 text-yellow-700'
                            : 'bg-red-50 text-red-700'
                        }
                      >
                        {taux}%
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
