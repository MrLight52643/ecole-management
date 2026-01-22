import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getPresencesByDate } from '@/lib/actions/presences';
import { PresencesTable } from './presences-table';
import { ExportPresencesButton } from './export-presences-button';
import { DateNavigation } from './date-navigation';
import { format } from 'date-fns';

interface PresencesPageProps {
  searchParams: Promise<{ date?: string }>;
}

export default async function PresencesPage({ searchParams }: PresencesPageProps) {
  const params = await searchParams;
  const today = new Date().toISOString().split('T')[0];
  const selectedDate = params.date || today;
  const isToday = selectedDate === today;

  const result = await getPresencesByDate(selectedDate);
  const presences = result.data || [];

  // Calculer les statistiques
  const presents = presences.filter((p) => p.statut === 'present').length;
  const absents = presences.filter((p) => p.statut === 'absent').length;
  const retards = presences.filter((p) => p.statut === 'retard').length;
  const total = presences.length;
  // CORRECTION: Un retard = élève présent
  const tauxPresence = total > 0 ? Math.round(((presents + retards) / total) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Gestion des Présences</h2>
          <div className="mt-2">
            <DateNavigation currentDate={selectedDate} />
          </div>
        </div>
        <ExportPresencesButton
          presences={presences}
          fileName={`presences_${selectedDate}.xlsx`}
        />
      </div>

      {/* Statistiques du jour */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-3">
            <CardDescription>Total</CardDescription>
            <CardTitle className="text-3xl">{total}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">Élèves enregistrés</p>
          </CardContent>
        </Card>

        <Card className="border-green-200 bg-green-50/50">
          <CardHeader className="pb-3">
            <CardDescription className="text-green-700">Présents</CardDescription>
            <CardTitle className="text-3xl text-green-700">{presents}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-green-600">{tauxPresence}% de présence</p>
          </CardContent>
        </Card>

        <Card className="border-red-200 bg-red-50/50">
          <CardHeader className="pb-3">
            <CardDescription className="text-red-700">Absents</CardDescription>
            <CardTitle className="text-3xl text-red-700">{absents}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-red-600">
              {absents > 0 && `${Math.round((absents / total) * 100)}% d'absence`}
              {absents === 0 && 'Aucune absence'}
            </p>
          </CardContent>
        </Card>

        <Card className="border-orange-200 bg-orange-50/50">
          <CardHeader className="pb-3">
            <CardDescription className="text-orange-700">Retards</CardDescription>
            <CardTitle className="text-3xl text-orange-700">{retards}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-orange-600">
              {retards > 0 && `${Math.round((retards / total) * 100)}% de retard`}
              {retards === 0 && 'Aucun retard'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Table des présences */}
      <Card>
        <CardHeader>
          <CardTitle>
            {isToday ? 'Présences du Jour' : `Présences du ${format(new Date(selectedDate + 'T00:00:00'), 'dd/MM/yyyy')}`}
          </CardTitle>
          <CardDescription>
            {isToday
              ? "Liste complète des présences, absences et retards enregistrés aujourd'hui"
              : 'Liste complète des présences, absences et retards enregistrés à cette date'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PresencesTable presences={presences} />
        </CardContent>
      </Card>
    </div>
  );
}
