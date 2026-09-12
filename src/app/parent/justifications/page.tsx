import { getMesJustifications, getMesEnfants, getEnfantsAvecAbsences } from '@/lib/actions/parent';
import JustificationsList from './justifications-list';
import NouvelleJustificationButton from './nouvelle-justification-button';
import { Card, CardContent } from '@/components/ui/card';
import { AlertCircle } from 'lucide-react';

export default async function JustificationsPage() {
  const [justificationsResult, enfantsResult, enfantsAvecAbsencesResult] = await Promise.all([
    getMesJustifications(),
    getMesEnfants(),
    getEnfantsAvecAbsences(),
  ]);

  if (!justificationsResult.success) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center text-center space-y-4">
              <AlertCircle className="h-12 w-12 text-red-500" />
              <p className="text-lg font-medium">Erreur</p>
              <p className="text-sm text-gray-600">{justificationsResult.error}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const justifications = justificationsResult.data || [];
  const enfants = enfantsResult.data || [];
  const enfantsAvecAbsences = enfantsAvecAbsencesResult.data || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Justifications</h1>
          <p className="text-gray-600 mt-2">
            Gérez les justifications d'absence de vos enfants
          </p>
        </div>
        <NouvelleJustificationButton enfants={enfantsAvecAbsences} />
      </div>

      {/* Statistiques rapides */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold text-orange-600">
                {justifications.filter(j => j.statut === 'en_attente').length}
              </p>
              <p className="text-sm text-gray-600 mt-1">En attente</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold text-green-600">
                {justifications.filter(j => j.statut === 'valide').length}
              </p>
              <p className="text-sm text-gray-600 mt-1">Validées</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold text-red-600">
                {justifications.filter(j => j.statut === 'refuse').length}
              </p>
              <p className="text-sm text-gray-600 mt-1">Refusées</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Liste */}
      <JustificationsList justifications={justifications} enfants={enfants} />
    </div>
  );
}
