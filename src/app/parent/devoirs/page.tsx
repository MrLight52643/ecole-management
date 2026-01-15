'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { DevoirsParentList } from '@/components/devoirs/devoirs-parent-list';
import { getDevoirsForParent } from '@/lib/actions/devoirs';
import { BookOpen } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function ParentDevoirsPage() {
  const [devoirs, setDevoirs] = useState<any[]>([]);
  const [mesEnfants, setMesEnfants] = useState<any[]>([]);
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

    // Récupérer mes enfants
    const supabase = createClient();

    // Récupérer le compte parent
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }

    const { data: account } = await supabase
      .from('professeur_accounts')
      .select('id')
      .eq('user_id', user.id)
      .eq('role', 'parent')
      .maybeSingle();

    if (!account) {
      setLoading(false);
      return;
    }

    // Récupérer les élèves liés à ce parent
    const { data: enfantsData } = await supabase
      .from('parent_eleves')
      .select(`
        eleve_id,
        eleve:eleves(
          id,
          nom,
          prenom,
          classe_id,
          classe:classes(id, nom)
        )
      `)
      .eq('parent_account_id', account.id)
      .eq('actif', true);

    if (enfantsData) {
      const enfants = enfantsData.map((pe: any) => pe.eleve).filter(Boolean);
      setMesEnfants(enfants);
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
        <DevoirsParentList
          devoirs={devoirs}
          mesEnfants={mesEnfants}
          onRefresh={fetchData}
        />
      )}
    </div>
  );
}
