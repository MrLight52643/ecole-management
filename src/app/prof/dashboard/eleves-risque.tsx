import { getElevesARisque } from '@/lib/actions/professeur';
import ElevesRisqueList from './eleves-risque-list';

export async function ElevesRisque() {
  const result = await getElevesARisque();

  if (!result.success || !result.data || result.data.length === 0) {
    return null;
  }

  return <ElevesRisqueList eleves={result.data} />;
}
