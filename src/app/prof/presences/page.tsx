import { getToutesAbsencesProfesseur } from '@/lib/actions/justifications';
import PresencesClient from './presences-client';

// Les donnees sont chargees cote serveur : le prof recoit la liste avec le HTML
export const dynamic = 'force-dynamic';

export default async function ProfPresencesPage() {
  const result = await getToutesAbsencesProfesseur();

  return <PresencesClient absencesInitiales={result.success ? result.data || [] : []} />;
}
