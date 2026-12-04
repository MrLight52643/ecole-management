'use client';

import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { DevoirRecitationAvecDetails } from '@/lib/actions/recitations';
import { BookOpen, CalendarClock, User } from 'lucide-react';

interface DevoirsRecitationParentListProps {
  devoirs: DevoirRecitationAvecDetails[];
  enfants: any[];
}

export function DevoirsRecitationParentList({
  devoirs,
  enfants,
}: DevoirsRecitationParentListProps) {
  if (devoirs.length === 0) {
    return null;
  }

  const aujourdhui = format(new Date(), 'yyyy-MM-dd');

  const ligne = (devoir: DevoirRecitationAvecDetails) => {
    const enRetard = devoir.statut === 'a_faire' && devoir.date_prevue < aujourdhui;

    return (
      <div
        key={devoir.id}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3 border rounded-lg"
      >
        <div>
          <p className="text-sm text-gray-700">
            {devoir.sourate_debut_nom}
            {devoir.sourate_fin_numero !== devoir.sourate_debut_numero && ` → ${devoir.sourate_fin_nom}`}
            {' '}(v.{devoir.verset_debut}-{devoir.verset_fin})
          </p>
          {devoir.consignes && <p className="text-xs text-gray-500">{devoir.consignes}</p>}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {devoir.type_seance === 'revision' && (
            <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 text-xs">Révision</Badge>
          )}
          <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
            <CalendarClock className="h-3 w-3 mr-1" />
            {format(new Date(devoir.date_prevue), 'dd/MM/yyyy', { locale: fr })}
          </Badge>
          {enRetard && (
            <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
              En retard
            </Badge>
          )}
          {devoir.statut === 'fait' && (
            <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
              Récité
            </Badge>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {enfants.map((enfant) => {
        const devoirsEnfant = devoirs.filter((d) => d.eleve_id === enfant.id);
        const aPreparer = devoirsEnfant.filter((d) => d.statut === 'a_faire');
        const recites = devoirsEnfant.filter((d) => d.statut === 'fait');

        return (
          <Card key={enfant.id}>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <User className="h-5 w-5" />
                {enfant.prenom} {enfant.nom}
                {enfant.classe?.nom && (
                  <Badge variant="secondary" className="ml-1">
                    {enfant.classe.nom}
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {devoirsEnfant.length === 0 ? (
                <p className="text-sm text-gray-500">Aucun devoir de récitation</p>
              ) : (
                <>
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-gray-700 flex items-center gap-2">
                      <BookOpen className="h-4 w-4" />
                      À préparer ({aPreparer.length})
                    </p>
                    {aPreparer.length === 0 ? (
                      <p className="text-sm text-gray-500">Aucun devoir en attente</p>
                    ) : (
                      aPreparer.map(ligne)
                    )}
                  </div>

                  {recites.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-sm font-medium text-gray-700">
                        Récités ({recites.length})
                      </p>
                      {recites.map(ligne)}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
