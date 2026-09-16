import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getPlanningSemaine, getRecapHebdo } from '@/lib/actions/professeur';

const JOURS_COURTS: Record<string, string> = {
  lundi: 'Lun',
  mardi: 'Mar',
  mercredi: 'Mer',
  jeudi: 'Jeu',
  vendredi: 'Ven',
  samedi: 'Sam',
  dimanche: 'Dim',
};

const JOURS_ORDRE = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

export async function CetteSemaine() {
  const [planningResult, recapResult] = await Promise.all([
    getPlanningSemaine(),
    getRecapHebdo(),
  ]);

  const planning = (planningResult.data || []).filter((jour) => jour.classes.length > 0);
  const recap = recapResult.data;

  if (planning.length === 0 && !recap) return null;

  const jourIndex = new Date().getDay();
  const aujourdhui = JOURS_ORDRE[jourIndex === 0 ? 6 : jourIndex - 1];

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-lg">Cette semaine</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Planning condensé */}
        {planning.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {planning.map((jour) =>
              jour.classes.map((classe) => {
                const estAujourdhui = jour.jour === aujourdhui;
                const contenu = (
                  <>
                    <span className="font-semibold">{JOURS_COURTS[jour.jour] ?? jour.jourNom}</span>
                    <span className="text-gray-500">·</span>
                    <span className="truncate">{classe.nom}</span>
                    {classe.horaire_debut && (
                      <span className="text-gray-500">{classe.horaire_debut}</span>
                    )}
                  </>
                );

                const classes = `flex items-center gap-1.5 text-sm rounded-lg border px-2.5 py-1.5 ${
                  estAujourdhui
                    ? 'border-green-300 bg-green-50 dark:bg-green-900/20 dark:border-green-900'
                    : 'border-border'
                }`;

                return estAujourdhui ? (
                  <Link
                    key={`${jour.jour}-${classe.id}`}
                    href={`/prof/appel/${classe.id}`}
                    className={`${classes} hover:bg-green-100 dark:hover:bg-green-900/40`}
                  >
                    {contenu}
                  </Link>
                ) : (
                  <div key={`${jour.jour}-${classe.id}`} className={classes}>
                    {contenu}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Chiffres de la semaine */}
        {recap && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm border-t border-border pt-3">
            <span className="text-gray-600 dark:text-gray-400">
              {recap.total_eleves_vus} élève{recap.total_eleves_vus > 1 ? 's' : ''} vu
              {recap.total_eleves_vus > 1 ? 's' : ''}
            </span>
            <span className="text-green-600">{recap.presents} présents</span>
            <span className="text-red-600">{recap.absents} absents</span>
            <span className="text-orange-600">{recap.retards} retards</span>
            <Badge
              variant="outline"
              className={
                recap.taux_presence >= 90
                  ? 'bg-green-50 text-green-700 dark:bg-green-900/20'
                  : recap.taux_presence >= 75
                    ? 'bg-yellow-50 text-yellow-700 dark:bg-yellow-900/20'
                    : 'bg-red-50 text-red-700 dark:bg-red-900/20'
              }
            >
              {recap.taux_presence}% de présence
            </Badge>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
