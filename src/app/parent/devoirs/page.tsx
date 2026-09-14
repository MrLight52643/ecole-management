'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { DevoirsParentList } from '@/components/devoirs/devoirs-parent-list';
import { DevoirsRecitationParentList } from '@/components/devoirs/devoirs-recitation-parent-list';
import { getDevoirsForParent } from '@/lib/actions/devoirs';
import { getDevoirsRecitationForParent, type DevoirRecitationAvecDetails } from '@/lib/actions/recitations';
import { getMesEnfants } from '@/lib/actions/parent';
import { BookOpen } from 'lucide-react';

export default function ParentDevoirsPage() {
  const [devoirs, setDevoirs] = useState<any[]>([]);
  const [mesEnfants, setMesEnfants] = useState<any[]>([]);
  const [devoirsRecitation, setDevoirsRecitation] = useState<DevoirRecitationAvecDetails[]>([]);
  const [enfantsRecitation, setEnfantsRecitation] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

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
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <BookOpen className="h-8 w-8" />
          Devoirs
        </h1>
        <p className="text-muted-foreground mt-1">
          Consulter les devoirs de vos enfants
        </p>
      </div>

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
