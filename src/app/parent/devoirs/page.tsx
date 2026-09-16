import { getDevoirsForParent } from '@/lib/actions/devoirs';
import { getDevoirsRecitationForParent } from '@/lib/actions/recitations';
import { getMesEnfants } from '@/lib/actions/parent';
import DevoirsClient from './devoirs-client';

// Les donnees sont chargees cote serveur : le parent recoit les devoirs avec le HTML
export const dynamic = 'force-dynamic';

export default async function ParentDevoirsPage() {
  const [devoirsResult, enfantsResult, recitationResult] = await Promise.all([
    getDevoirsForParent(),
    getMesEnfants(),
    getDevoirsRecitationForParent(),
  ]);

  return (
    <DevoirsClient
      devoirsInitiaux={devoirsResult.success ? devoirsResult.data || [] : []}
      enfantsInitiaux={enfantsResult.success ? enfantsResult.data || [] : []}
      devoirsRecitationInitiaux={recitationResult.data?.devoirs || []}
      enfantsRecitationInitiaux={recitationResult.data?.enfants || []}
    />
  );
}
