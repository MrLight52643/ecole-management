'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, User, ChevronDown, ChevronUp } from 'lucide-react';
import Link from 'next/link';

type EleveARisque = {
  eleve_id: string;
  prenom: string;
  nom: string;
  classe_nom: string;
  absences_mois: number;
  absences_non_justifiees: number;
  taux_presence: number;
};

const NB_VISIBLES = 5;

export default function ElevesRisqueList({ eleves }: { eleves: EleveARisque[] }) {
  const [ouvert, setOuvert] = useState(false);
  const [toutAfficher, setToutAfficher] = useState(false);

  const elevesAffiches = toutAfficher ? eleves : eleves.slice(0, NB_VISIBLES);
  const restants = eleves.length - NB_VISIBLES;

  return (
    <Card className="border-orange-200 bg-orange-50/50">
      <CardHeader className="pb-2">
        <button
          type="button"
          onClick={() => setOuvert(!ouvert)}
          className="flex w-full items-center justify-between text-left"
        >
          <CardTitle className="text-lg flex items-center gap-2 text-orange-800">
            <AlertTriangle className="h-5 w-5" />
            Élèves à surveiller ({eleves.length})
          </CardTitle>
          {ouvert ? (
            <ChevronUp className="h-5 w-5 text-orange-700" />
          ) : (
            <ChevronDown className="h-5 w-5 text-orange-700" />
          )}
        </button>
      </CardHeader>

      {ouvert && (
        <CardContent>
          <div className="space-y-2">
            {elevesAffiches.map((eleve) => (
              <Link
                key={eleve.eleve_id}
                href={`/prof/eleves/${eleve.eleve_id}`}
                className="block"
              >
                <div className="flex items-center justify-between p-3 rounded-lg bg-card hover:bg-orange-100 dark:hover:bg-orange-950 transition-colors border border-orange-100 dark:border-orange-900">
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

          {restants > 0 && (
            <button
              type="button"
              onClick={() => setToutAfficher(!toutAfficher)}
              className="w-full text-xs text-center text-orange-600 hover:text-orange-800 mt-3"
            >
              {toutAfficher ? 'Réduire' : `Voir les ${restants} autres élèves à surveiller`}
            </button>
          )}
        </CardContent>
      )}
    </Card>
  );
}
