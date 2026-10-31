import { Target } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getCurrentUserOrganisationType } from '@/lib/helpers/organisation';
import { chargerProgressionPaliers } from '@/lib/helpers/progression-eleve';
import ProgressionPalierDialog from './progression-palier-dialog';

// À rendre seulement après avoir validé l'accès à l'élève
export default async function ProgressionPaliers({
  eleveId,
  modifiable = false,
  className,
}: {
  eleveId: string;
  modifiable?: boolean;
  className?: string;
}) {
  const orgType = await getCurrentUserOrganisationType();
  if (orgType === 'arabe') return null;

  const paliers = await chargerProgressionPaliers(eleveId);

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Target className="h-5 w-5" />
          Progression par palier
        </CardTitle>
        <CardDescription>Calculée à partir des récitations validées</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {paliers.map((palier) => (
          <div key={palier.numero} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 min-h-7">
              <p className="text-sm font-medium">
                Palier {palier.numero} : {palier.nom}
              </p>
              {modifiable && <ProgressionPalierDialog eleveId={eleveId} palier={palier} />}
            </div>
            <div className="flex items-center gap-3">
              <div
                role="progressbar"
                aria-valuenow={palier.pourcentage}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Palier ${palier.numero}`}
                className="h-3 flex-1 overflow-hidden rounded-full bg-muted"
              >
                <div
                  className={`h-full rounded-full transition-all ${palier.couleur}`}
                  style={{ width: `${palier.pourcentage}%` }}
                />
              </div>
              <span className="w-11 text-right text-sm font-semibold tabular-nums">
                {palier.pourcentage} %
              </span>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
