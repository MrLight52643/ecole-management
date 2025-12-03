'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { UserCheck, Clock, AlertCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

type EnfantPrisEnCharge = {
  eleve_id: string;
  eleve_nom: string;
  eleve_prenom: string;
  statut_prise_en_charge: string;
  date_debut?: string;
};

type Props = {
  enfants: EnfantPrisEnCharge[];
};

export function EnfantsPrisEnChargeList({ enfants }: Props) {
  if (enfants.length === 0) {
    return null;
  }

  const getStatutBadge = (statut: string) => {
    switch (statut) {
      case 'en_attente':
        return (
          <Badge variant="outline" className="border-orange-300 bg-orange-50 text-orange-700">
            <Clock className="mr-1 h-3 w-3" />
            En attente de réponse
          </Badge>
        );
      case 'accepte':
        return (
          <Badge variant="outline" className="border-green-300 bg-green-50 text-green-700">
            <UserCheck className="mr-1 h-3 w-3" />
            Pris en charge
          </Badge>
        );
      default:
        return <Badge variant="outline">{statut}</Badge>;
    }
  };

  return (
    <div className="space-y-4">
      <Alert className="border-blue-200 bg-blue-50">
        <AlertCircle className="h-4 w-4 text-blue-600" />
        <AlertDescription className="text-blue-800">
          Les informations du parent prenant en charge votre enfant sont confidentielles.
          Pour toute question, contactez l&apos;administration.
        </AlertDescription>
      </Alert>

      <div className="grid gap-4 md:grid-cols-2">
        {enfants.map((enfant) => (
          <Card key={enfant.eleve_id}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="text-lg">
                    {enfant.eleve_prenom} {enfant.eleve_nom}
                  </CardTitle>
                  <CardDescription>Votre enfant</CardDescription>
                </div>
                {getStatutBadge(enfant.statut_prise_en_charge)}
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {enfant.statut_prise_en_charge === 'en_attente' && (
                <div className="rounded-lg bg-orange-50 p-3">
                  <p className="text-sm text-orange-800">
                    Une demande de prise en charge a été envoyée à un parent volontaire.
                    Vous serez notifié dès qu&apos;il aura répondu.
                  </p>
                </div>
              )}

              {enfant.statut_prise_en_charge === 'accepte' && (
                <div className="rounded-lg bg-green-50 p-3">
                  <p className="text-sm font-medium text-green-800">
                    Votre enfant est actuellement pris en charge par un autre parent
                  </p>
                  {enfant.date_debut && (
                    <p className="mt-1 text-xs text-green-700">
                      Depuis le {format(new Date(enfant.date_debut), 'dd MMMM yyyy', { locale: fr })}
                    </p>
                  )}
                </div>
              )}

              <div className="text-sm text-gray-600">
                Pour toute question concernant cette prise en charge, veuillez contacter
                l&apos;administration de l&apos;école.
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
