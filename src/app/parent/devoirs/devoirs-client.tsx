'use client';

import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { DevoirsParentList } from '@/components/devoirs/devoirs-parent-list';
import { DevoirsRecitationParentList } from '@/components/devoirs/devoirs-recitation-parent-list';
import { getDevoirsForParent } from '@/lib/actions/devoirs';
import { getDevoirsRecitationForParent, type DevoirRecitationAvecDetails } from '@/lib/actions/recitations';
import { getMesEnfants } from '@/lib/actions/parent';

export default function DevoirsClient({
  devoirsInitiaux,
  enfantsInitiaux,
  devoirsRecitationInitiaux,
  enfantsRecitationInitiaux,
}: {
  devoirsInitiaux: any[];
  enfantsInitiaux: any[];
  devoirsRecitationInitiaux: DevoirRecitationAvecDetails[];
  enfantsRecitationInitiaux: any[];
}) {
  // Les donnees arrivent avec le HTML : pas d'ecran d'attente au premier rendu
  const [devoirs, setDevoirs] = useState<any[]>(devoirsInitiaux);
  const [mesEnfants, setMesEnfants] = useState<any[]>(enfantsInitiaux);
  const [devoirsRecitation, setDevoirsRecitation] =
    useState<DevoirRecitationAvecDetails[]>(devoirsRecitationInitiaux);
  const [enfantsRecitation, setEnfantsRecitation] = useState<any[]>(enfantsRecitationInitiaux);
  const [loading, setLoading] = useState(false);

  const fetchData = async () => {
    setLoading(true);

    // Récupérer devoirs
    const devoirsResult = await getDevoirsForParent();
    if (devoirsResult.success) {
      setDevoirs(devoirsResult.data || []);
    }

    // Récupérer mes enfants via server action
    const enfantsResult = await getMesEnfants();
    if (enfantsResult.success) {
      setMesEnfants(enfantsResult.data || []);
    }

    // Récupérer les devoirs de récitation
    const recitationResult = await getDevoirsRecitationForParent();
    if (recitationResult.success && recitationResult.data) {
      setDevoirsRecitation(recitationResult.data.devoirs);
      setEnfantsRecitation(recitationResult.data.enfants);
    }

    setLoading(false);
  };

  return (
    <div className="container mx-auto py-8 px-4">
      <p className="text-muted-foreground mb-6">
        Consulter les devoirs de vos enfants
      </p>

      {/* Liste des devoirs */}
      {loading ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            Chargement...
          </CardContent>
        </Card>
      ) : (
        <>
          <DevoirsParentList
            devoirs={devoirs}
            mesEnfants={mesEnfants}
            onRefresh={fetchData}
          />

          {devoirsRecitation.length > 0 && (
            <div className="mt-8">
              <h2 className="text-xl font-semibold mb-3">Devoirs de récitation</h2>
              <DevoirsRecitationParentList
                devoirs={devoirsRecitation}
                enfants={enfantsRecitation}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
