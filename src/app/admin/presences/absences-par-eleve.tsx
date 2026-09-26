'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { BlocDepliable } from '@/components/presences/bloc-depliable';
import { AbsencesParJourSemaine } from '@/components/presences/absences-par-jour-semaine';
import { CheckCircle2, Search, XCircle } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

type AbsenceAvecDetails = {
  id: string;
  eleve_id: string;
  date: string;
  justifie: boolean;
  justification_statut: string | null;
  classe: { nom: string } | null;
  eleve: { prenom: string; nom: string } | null;
};

interface AbsencesParEleveProps {
  absences: AbsenceAvecDetails[];
}

export function AbsencesParEleve({ absences }: AbsencesParEleveProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = absences.filter((absence) => {
    const nomComplet = `${absence.eleve?.prenom || ''} ${absence.eleve?.nom || ''}`.toLowerCase();
    const classe = absence.classe?.nom?.toLowerCase() || '';
    const recherche = searchQuery.toLowerCase();
    return nomComplet.includes(recherche) || classe.includes(recherche);
  });

  const groupes = Object.values(
    filtered.reduce((acc, absence) => {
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
    }, {} as Record<string, { eleveId: string; eleve: AbsenceAvecDetails['eleve']; classe: AbsenceAvecDetails['classe']; absences: AbsenceAvecDetails[] }>)
  ).sort((a, b) =>
    `${a.eleve?.prenom || ''} ${a.eleve?.nom || ''}`.localeCompare(
      `${b.eleve?.prenom || ''} ${b.eleve?.nom || ''}`,
      'fr'
    )
  );

  if (absences.length === 0) {
    return (
      <div className="text-center py-12">
        <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto mb-4" />
        <p className="text-gray-600">Aucune absence enregistrée</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Barre de recherche */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Rechercher un élève ou une classe..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Blocs par eleve */}
      <div className="space-y-3">
        {groupes.length === 0 ? (
          <p className="text-center text-muted-foreground py-6">Aucun résultat trouvé</p>
        ) : (
          groupes.map((groupe) => {
            const nonJustifiees = groupe.absences.filter((a) => !a.justifie).length;

            return (
              <BlocDepliable
                key={groupe.eleveId}
                titre={`${groupe.eleve?.prenom || ''} ${groupe.eleve?.nom || ''}`.trim()}
                sousTitre={groupe.classe?.nom || 'Classe inconnue'}
                badges={
                  <>
                    <Badge variant="outline">
                      {groupe.absences.length} absence{groupe.absences.length > 1 ? 's' : ''}
                    </Badge>
                    {nonJustifiees > 0 && (
                      <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
                        {nonJustifiees} non justifiée{nonJustifiees > 1 ? 's' : ''}
                      </Badge>
                    )}
                  </>
                }
              >
                <AbsencesParJourSemaine absences={groupe.absences} />
                {groupe.absences.map((absence) => (
                  <div key={absence.id} className="flex items-center justify-between gap-3 p-4">
                    <span className="text-sm font-medium">
                      {format(new Date(absence.date), 'dd/MM/yyyy', { locale: fr })}
                    </span>
                    {absence.justifie ? (
                      <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                        <CheckCircle2 className="h-3 w-3 mr-1" />
                        Justifié
                      </Badge>
                    ) : absence.justification_statut === 'en_attente' ? (
                      <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200">
                        Justification en attente
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
                        <XCircle className="h-3 w-3 mr-1" />
                        Non justifié
                      </Badge>
                    )}
                  </div>
                ))}
              </BlocDepliable>
            );
          })
        )}
      </div>

      <p className="text-sm text-muted-foreground">
        {groupes.length} élève{groupes.length > 1 ? 's' : ''} · {filtered.length} absence
        {filtered.length > 1 ? 's' : ''} sur {absences.length}
      </p>
    </div>
  );
}
