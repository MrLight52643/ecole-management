'use client';

import { useState } from 'react';
import { History } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { ActiviteEleve, TypeActivite } from '@/lib/actions/historique-eleve';
import { formatDate } from '@/lib/utils/dates';
import { formaterNoteSur20 } from '@/lib/utils/note-sur-20';

const TYPES: Record<TypeActivite, { label: string; classe: string }> = {
  recitation: { label: 'Récitation', classe: 'bg-blue-50 text-blue-700 border-blue-200' },
  revision: { label: 'Révision', classe: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  poeme: { label: 'Poème', classe: 'bg-purple-50 text-purple-700 border-purple-200' },
  evaluation: { label: 'Évaluation', classe: 'bg-teal-50 text-teal-700 border-teal-200' },
  comportement: { label: 'Comportement', classe: 'bg-orange-50 text-orange-700 border-orange-200' },
  punition: { label: 'Punition', classe: 'bg-red-50 text-red-700 border-red-200' },
  justification: { label: 'Justificatif', classe: 'bg-gray-50 text-gray-700 border-gray-200' },
  absence_prevue: { label: 'Absence annoncée', classe: 'bg-gray-50 text-gray-700 border-gray-200' },
};

const RESULTATS: Record<string, string> = {
  a_refaire: 'À refaire',
  assez_bien: 'Assez bien',
  bien: 'Bien',
  tres_bien: 'Très bien',
  excellent: 'Excellent',
  recite: 'Récité',
  en_attente: 'En attente',
  valide: 'Validé',
  refuse: 'Refusé',
  effectuee: 'Effectuée',
};

const PAR_PAGE = 30;

export default function HistoriqueActiviteEleve({ activites }: { activites: ActiviteEleve[] }) {
  const [filtre, setFiltre] = useState<TypeActivite | 'tous'>('tous');
  const [nombre, setNombre] = useState(PAR_PAGE);

  const typesPresents = (Object.keys(TYPES) as TypeActivite[]).filter((t) =>
    activites.some((a) => a.type === t)
  );
  const filtrees = filtre === 'tous' ? activites : activites.filter((a) => a.type === filtre);
  const visibles = filtrees.slice(0, nombre);

  const choisir = (t: TypeActivite | 'tous') => {
    setFiltre(t);
    setNombre(PAR_PAGE);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History className="h-5 w-5" />
          Historique de l&apos;élève
        </CardTitle>
        <CardDescription>Récitations, évaluations, comportement et absences, du plus récent au plus ancien</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {activites.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune activité enregistrée</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant={filtre === 'tous' ? 'default' : 'outline'} onClick={() => choisir('tous')}>
                Tout ({activites.length})
              </Button>
              {typesPresents.map((t) => (
                <Button key={t} size="sm" variant={filtre === t ? 'default' : 'outline'} onClick={() => choisir(t)}>
                  {TYPES[t].label} ({activites.filter((a) => a.type === t).length})
                </Button>
              ))}
            </div>

            <div className="divide-y">
              {visibles.map((a) => (
                <div key={`${a.type}-${a.id}`} className="flex items-start justify-between gap-3 py-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className={TYPES[a.type].classe}>
                        {TYPES[a.type].label}
                      </Badge>
                      <span className="text-sm font-medium">{a.titre}</span>
                    </div>
                    {a.detail && <p className="text-sm text-muted-foreground whitespace-pre-wrap">{a.detail}</p>}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs text-muted-foreground">{formatDate(a.date)}</p>
                    {a.resultat && <p className="text-sm">{RESULTATS[a.resultat] ?? a.resultat}</p>}
                    {a.note_sur_20 != null && (
                      <p className="text-sm font-semibold">{formaterNoteSur20(a.note_sur_20)}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {filtrees.length > nombre && (
              <Button variant="outline" size="sm" className="w-full" onClick={() => setNombre((n) => n + PAR_PAGE)}>
                Afficher plus ({filtrees.length - nombre} restantes)
              </Button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
