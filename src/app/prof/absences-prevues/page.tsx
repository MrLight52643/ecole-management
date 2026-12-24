import { getAbsencesPrevues } from '@/lib/actions/absences-prevues';
import { getCurrentUserOrganisationType } from '@/lib/helpers/organisation';
import AbsencesPrevuesTable from '@/components/absences-prevues/absences-prevues-table';
import { Card, CardContent } from '@/components/ui/card';
import { AlertCircle } from 'lucide-react';

export default async function AbsencesPrevuesProfPage() {
  const [result, organisationType] = await Promise.all([
    getAbsencesPrevues(),
    getCurrentUserOrganisationType(),
  ]);

  if (!result.success) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center text-center space-y-4">
              <AlertCircle className="h-12 w-12 text-red-500" />
              <p className="text-lg font-medium">Erreur</p>
              <p className="text-sm text-gray-600">{result.error}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <p className="text-gray-600">
        {organisationType === 'coran'
          ? 'Demandes des parents pour les élèves de vos classes'
          : 'Demandes des parents pour les élèves de vos classes. La validation est faite par l\'administration.'}
      </p>

      <AbsencesPrevuesTable
        absences={result.data || []}
        peutDecider={organisationType === 'coran'}
        messageSuppression="La demande disparaît de votre historique uniquement. L'administration la conserve et l'élève reste noté absent ce jour-là."
      />
    </div>
  );
}
