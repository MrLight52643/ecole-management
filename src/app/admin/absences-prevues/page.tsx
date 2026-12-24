import { getAbsencesPrevues } from '@/lib/actions/absences-prevues';
import AbsencesPrevuesTable from '@/components/absences-prevues/absences-prevues-table';
import { Card, CardContent } from '@/components/ui/card';
import { AlertCircle } from 'lucide-react';

export default async function AbsencesPrevuesAdminPage() {
  const result = await getAbsencesPrevues();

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
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Absences annoncées</h1>
        <p className="text-gray-600 mt-1">
          Demandes des parents à valider ou refuser
        </p>
      </div>

      <AbsencesPrevuesTable
        absences={result.data || []}
        messageSuppression="La demande est supprimée définitivement, pour vous et pour les professeurs. L'élève reste noté absent ce jour-là."
      />
    </div>
  );
}
