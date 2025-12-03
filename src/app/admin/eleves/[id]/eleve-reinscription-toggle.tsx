'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, XCircle, Calendar } from 'lucide-react';
import { marquerReinscription } from '@/lib/actions/cycle-scolaire';
import { isPeriodeReinscription } from '@/lib/utils/cycle-scolaire-helpers';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

type Props = {
  eleveId: string;
  reinscritAnneeSuivante: boolean;
  statutEleve: 'actif' | 'ancien_eleve';
};

export function EleveReinscriptionToggle({ eleveId, reinscritAnneeSuivante, statutEleve }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [checked, setChecked] = useState(reinscritAnneeSuivante);

  const periodeReinscription = isPeriodeReinscription();

  // Ne pas afficher pour les anciens élèves
  if (statutEleve === 'ancien_eleve') {
    return null;
  }

  const handleToggle = async (newValue: boolean) => {
    setLoading(true);
    setChecked(newValue);

    try {
      const result = await marquerReinscription(eleveId, newValue);
      if (result.success) {
        toast.success(
          newValue
            ? 'Élève marqué comme réinscrit pour l\'année suivante'
            : 'Réinscription annulée'
        );
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur lors de la mise à jour');
        setChecked(!newValue);
      }
    } catch (error) {
      toast.error('Erreur lors de la mise à jour');
      setChecked(!newValue);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg">Réinscription année suivante</CardTitle>
            <CardDescription>
              Indiquez si l&apos;élève se réinscrit pour l&apos;année scolaire suivante
            </CardDescription>
          </div>
          {checked ? (
            <Badge variant="outline" className="border-green-300 bg-green-50 text-green-700">
              <CheckCircle className="mr-1 h-3 w-3" />
              Réinscrit
            </Badge>
          ) : (
            <Badge variant="outline" className="border-orange-300 bg-orange-50 text-orange-700">
              <XCircle className="mr-1 h-3 w-3" />
              Non réinscrit
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="reinscription" className="text-base">
              Réinscrit pour l&apos;année suivante
            </Label>
            <p className="text-sm text-gray-600">
              {periodeReinscription
                ? 'Période de réinscription active (mars-août)'
                : 'Hors période de réinscription'}
            </p>
          </div>
          <Switch
            id="reinscription"
            checked={checked}
            onCheckedChange={handleToggle}
            disabled={loading || !periodeReinscription}
          />
        </div>

        {!periodeReinscription && (
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-3">
            <div className="flex items-start gap-2">
              <Calendar className="mt-0.5 h-4 w-4 text-blue-600" />
              <div className="text-sm text-blue-800">
                <p className="font-medium">Période de réinscription</p>
                <p className="mt-1">
                  Les réinscriptions sont activées de mars à août chaque année. En dehors de cette
                  période, ce paramètre ne peut pas être modifié.
                </p>
              </div>
            </div>
          </div>
        )}

        {periodeReinscription && !checked && (
          <div className="rounded-lg border border-orange-200 bg-orange-50 p-3">
            <div className="flex items-start gap-2">
              <XCircle className="mt-0.5 h-4 w-4 text-orange-600" />
              <div className="text-sm text-orange-800">
                <p className="font-medium">Non réinscrit</p>
                <p className="mt-1">
                  Si cet élève n&apos;est pas marqué comme réinscrit avant fin août, il sera
                  automatiquement archivé en tant qu&apos;ancien élève début septembre.
                </p>
              </div>
            </div>
          </div>
        )}

        {periodeReinscription && checked && (
          <div className="rounded-lg border border-green-200 bg-green-50 p-3">
            <div className="flex items-start gap-2">
              <CheckCircle className="mt-0.5 h-4 w-4 text-green-600" />
              <div className="text-sm text-green-800">
                <p className="font-medium">Réinscrit confirmé</p>
                <p className="mt-1">
                  Cet élève restera actif pour l&apos;année scolaire suivante.
                </p>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
