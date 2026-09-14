'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { BlocDepliable } from '@/components/presences/bloc-depliable';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

type AbsenceDetail = {
  id: string;
  eleve_id: string;
  date: string;
  eleve: { prenom: string; nom: string } | null;
  classe: { nom: string } | null;
};

interface AbsencesParEnfantProps {
  absences: AbsenceDetail[];
}

export default function AbsencesParEnfant({ absences }: AbsencesParEnfantProps) {
  if (absences.length === 0) {
    return null;
  }

  const groupes = Object.values(
    absences.reduce((acc, absence) => {
      if (!acc[absence.eleve_id]) {
        acc[absence.eleve_id] = {
          eleveId: absence.eleve_id,
          eleve: absence.eleve,
          classe: absence.classe,
          absences: [],
        };
      }
      acc[absence.eleve_id].absences.push(absence);
      return acc;
    }, {} as Record<string, { eleveId: string; eleve: AbsenceDetail['eleve']; classe: AbsenceDetail['classe']; absences: AbsenceDetail[] }>)
  ).sort((a, b) =>
    `${a.eleve?.prenom || ''} ${a.eleve?.nom || ''}`.localeCompare(
      `${b.eleve?.prenom || ''} ${b.eleve?.nom || ''}`,
      'fr'
    )
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Absences non justifiées par enfant</CardTitle>
        <CardDescription>Dépliez un enfant pour voir les dates concernées</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {groupes.map((groupe) => (
          <BlocDepliable
            key={groupe.eleveId}
            titre={`${groupe.eleve?.prenom || ''} ${groupe.eleve?.nom || ''}`.trim()}
            sousTitre={groupe.classe?.nom || undefined}
            defaultOpen={groupes.length === 1}
            badges={
              <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200">
                {groupe.absences.length} absence{groupe.absences.length > 1 ? 's' : ''}
              </Badge>
            }
          >
            {groupe.absences.map((absence) => (
              <div key={absence.id} className="flex items-center justify-between gap-3 p-4">
                <span className="text-sm font-medium">
                  {format(new Date(absence.date), 'EEEE dd MMMM yyyy', { locale: fr })}
                </span>
                {absence.classe?.nom && (
                  <span className="text-sm text-muted-foreground">{absence.classe.nom}</span>
                )}
              </div>
            ))}
          </BlocDepliable>
        ))}
      </CardContent>
    </Card>
  );
}
