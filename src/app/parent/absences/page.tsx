import { getMesAbsencesPrevues } from '@/lib/actions/absences-prevues';
import { getMesEnfants } from '@/lib/actions/parent';
import AbsencesPrevuesList from './absences-prevues-list';
import DeclarerAbsenceButton from './declarer-absence-button';
import { Card, CardContent } from '@/components/ui/card';
import { AlertCircle } from 'lucide-react';

export default async function AbsencesPrevuesPage() {
  const [absencesResult, enfantsResult] = await Promise.all([
    getMesAbsencesPrevues(),
    getMesEnfants(),
  ]);

  if (!absencesResult.success) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center text-center space-y-4">
              <AlertCircle className="h-12 w-12 text-red-500" />
              <p className="text-lg font-medium">Erreur</p>
              <p className="text-sm text-gray-600">{absencesResult.error}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const absences = absencesResult.data || [];
  const enfants = enfantsResult.data || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Absences annoncées</h1>
          <p className="text-gray-600 mt-2">
            Prévenez à l&apos;avance de l&apos;absence de votre enfant sur une séance
          </p>
        </div>
        <DeclarerAbsenceButton enfants={enfants} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold text-orange-600">
                {absences.filter(a => a.statut === 'en_attente').length}
              </p>
              <p className="text-sm text-gray-600 mt-1">En attente de validation</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold text-green-600">
                {absences.filter(a => a.statut === 'valide').length}
              </p>
              <p className="text-sm text-gray-600 mt-1">Validées</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <AbsencesPrevuesList absences={absences} />
    </div>
  );
}
