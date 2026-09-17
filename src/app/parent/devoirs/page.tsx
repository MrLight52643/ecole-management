import { getDevoirsForParent } from '@/lib/actions/devoirs';
import { getDevoirsRecitationForParent } from '@/lib/actions/recitations';
import { getMesEnfants } from '@/lib/actions/parent';
import { DevoirsParentList } from '@/components/devoirs/devoirs-parent-list';
import { DevoirsRecitationParentList } from '@/components/devoirs/devoirs-recitation-parent-list';

// Les donnees sont chargees cote serveur : le parent recoit les devoirs avec le HTML
export const dynamic = 'force-dynamic';

export default async function ParentDevoirsPage() {
  const [devoirsResult, enfantsResult, recitationResult] = await Promise.all([
    getDevoirsForParent(),
    getMesEnfants(),
    getDevoirsRecitationForParent(),
  ]);

  const devoirsRecitation = recitationResult.data?.devoirs || [];

  return (
    <div className="container mx-auto py-8 px-4">
      <p className="text-muted-foreground mb-6">
        Consulter les devoirs de vos enfants
      </p>

      <DevoirsParentList
        devoirs={devoirsResult.success ? devoirsResult.data || [] : []}
        mesEnfants={enfantsResult.success ? enfantsResult.data || [] : []}
      />

      {devoirsRecitation.length > 0 && (
        <div className="mt-8">
          <h2 className="text-xl font-semibold mb-3">Devoirs de récitation</h2>
          <DevoirsRecitationParentList
            devoirs={devoirsRecitation}
            enfants={recitationResult.data?.enfants || []}
          />
        </div>
      )}
    </div>
  );
}
