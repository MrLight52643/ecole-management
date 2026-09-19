import { Card, CardContent } from '@/components/ui/card';
import { getProfesseurActuel, getStatistiquesProfesseur } from '@/lib/actions/professeur';
import { AFaireAujourdhui } from './a-faire-aujourdhui';
import { ElevesRisque } from './eleves-risque';
import { CetteSemaine } from './cette-semaine';

// Revalidation automatique toutes les 15 secondes (dashboard professeur)
export const revalidate = 15;

export default async function ProfDashboardPage() {
  const [professeurResult, statsResult] = await Promise.all([
    getProfesseurActuel(),
    getStatistiquesProfesseur(),
  ]);

  const professeur = professeurResult.data;
  const stats = statsResult.data;

  return (
    <div className="space-y-5">
      <p className="text-sm text-gray-600 dark:text-gray-400">Bonjour {professeur?.prenom}</p>

      <AFaireAujourdhui />

      <ElevesRisque />

      <CetteSemaine />

      {/* Les chiffres ferment l'écran : ils informent, ils n'appellent aucune action */}
      <Card>
        <CardContent className="py-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-gray-600 dark:text-gray-400">
          <span>
            {stats?.nombreClasses || 0} classe{(stats?.nombreClasses || 0) > 1 ? 's' : ''}
          </span>
          <span>{stats?.nombreElevesTotal || 0} élèves</span>
          <span className="text-green-600">
            {stats?.presencesAujourdhui.presents || 0} présents aujourd&apos;hui
          </span>
          <span className="text-red-600">{stats?.presencesAujourdhui.absents || 0} absents</span>
          <span className="text-orange-600">{stats?.presencesAujourdhui.retards || 0} retards</span>
        </CardContent>
      </Card>
    </div>
  );
}
