'use client';

import { useState, useTransition } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Calendar, User, Trash2 } from 'lucide-react';
import { annulerAbsencePrevue, type AbsencePrevueAvecDetails } from '@/lib/actions/absences-prevues';
import { useRouter } from 'next/navigation';

export default function AbsencesPrevuesList({ absences }: { absences: AbsencePrevueAvecDetails[] }) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const handleAnnuler = (id: string) => {
    setError(null);

    startTransition(async () => {
      const result = await annulerAbsencePrevue(id);

      if (!result.success) {
        setError(result.error || 'Erreur lors de l\'annulation');
        return;
      }

      router.refresh();
    });
  };

  if (absences.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-gray-600">
          Aucune absence annoncée
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <div className="rounded-md bg-red-50 border border-red-200 p-3 text-sm text-red-700">{error}</div>
      )}

      {absences.map((absence) => (
        <Card key={absence.id}>
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-gray-400" />
                  <span className="font-medium">
                    {absence.eleve_prenom} {absence.eleve_nom}
                  </span>
                  {absence.classe_nom && (
                    <span className="text-sm text-gray-500">- {absence.classe_nom}</span>
                  )}
                </div>

                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Calendar className="h-4 w-4 text-gray-400" />
                  {format(new Date(`${absence.date}T00:00:00`), 'EEEE d MMMM yyyy', { locale: fr })}
                </div>

                <p className="text-sm text-gray-700">{absence.motif}</p>

                {absence.remarque && (
                  <p className="text-sm text-gray-600 italic">Remarque de l&apos;école : {absence.remarque}</p>
                )}
              </div>

              <div className="flex items-center gap-2">
                {absence.statut === 'valide' ? (
                  <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                    Validée
                  </Badge>
                ) : absence.statut === 'refuse' ? (
                  <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
                    Refusée
                  </Badge>
                ) : (
                  <>
                    <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200">
                      En attente
                    </Badge>
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleAnnuler(absence.id)}
                    >
                      <Trash2 className="h-4 w-4 mr-1" />
                      Annuler
                    </Button>
                  </>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
