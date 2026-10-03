import { getToutesAbsencesProfesseur } from '@/lib/actions/justifications';
import { getCurrentUserOrganisationType } from '@/lib/helpers/organisation';
import PresencesClient from './presences-client';

// Les donnees sont chargees cote serveur : le prof recoit la liste avec le HTML
export const dynamic = 'force-dynamic';

export default async function ProfPresencesPage() {
  const [result, organisationType] = await Promise.all([
    getToutesAbsencesProfesseur(),
    getCurrentUserOrganisationType(),
  ]);

  return (
    <PresencesClient
      absencesInitiales={result.success ? result.data || [] : []}
      peutValider={organisationType === 'coran'}
      messageAbsenceWhatsApp={organisationType === 'arabe'}
    />
  );
}
