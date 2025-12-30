import { getCurrentUserOrganisationType } from '@/lib/helpers/organisation';
import RecitationsHistorique from './recitations-historique';
import EvaluationsHistorique from './evaluations-historique';

type Props = {
  eleveId: string;
};

export default async function ProgressionWrapper({ eleveId }: Props) {
  const orgType = await getCurrentUserOrganisationType();
  const isArabe = orgType === 'arabe';

  if (isArabe) {
    // Filière Arabe : Afficher les DEUX systèmes
    return (
      <>
        <EvaluationsHistorique eleveId={eleveId} />
        <RecitationsHistorique eleveId={eleveId} />
      </>
    );
  }

  // Filière Qoran : Récitations seulement
  return <RecitationsHistorique eleveId={eleveId} />;
}
