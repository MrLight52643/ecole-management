'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FileDown, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { genererBilanElevePDF } from '@/lib/pdf/eleve-bilan';
import { createClient } from '@/lib/supabase/client';
import { logger } from '@/lib/utils/logger';

type Props = {
  eleveId: string;
  eleve: any;
  presenceStats: {
    total: number;
    presents: number;
    absents: number;
    retards: number;
    tauxPresence: number;
  };
};

export function ExportPdfButton({ eleveId, eleve, presenceStats }: Props) {
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleExport = async () => {
    setLoading(true);

    try {
      const supabase = createClient();

      // Récupérer les données de comportement
      const { data: soldeData } = await supabase
        .from('solde_points_eleves')
        .select('points_actuels, total_deduit')
        .eq('eleve_id', eleveId)
        .single();

      const { data: deductionsData } = await supabase
        .from('deductions_points')
        .select('motif, points_deduits, date_deduction, remarque')
        .eq('eleve_id', eleveId)
        .order('date_deduction', { ascending: false })
        .limit(10);

      const { data: punitionsData } = await supabase
        .from('punitions')
        .select('type_punition, description, statut, seuil_atteint, date_punition')
        .eq('eleve_id', eleveId)
        .order('date_punition', { ascending: false })
        .limit(10);

      // Récupérer les récitations
      const { data: recitationsData } = await supabase
        .from('recitations_coran')
        .select('sourate_debut_nom, sourate_debut_numero, verset_debut, verset_fin, note, date_recitation')
        .eq('eleve_id', eleveId)
        .order('date_recitation', { ascending: false })
        .limit(20);

      // Préparer les données comportement
      const comportement = {
        solde: soldeData?.points_actuels || 100,
        totalDeduit: soldeData?.total_deduit || 0,
        deductions: deductionsData || [],
        punitions: punitionsData || [],
      };

      // Mapper les données pour correspondre au type RecitationsData
      const recitations = (recitationsData || []).map(r => ({
        sourate_nom: r.sourate_debut_nom,
        sourate_numero: r.sourate_debut_numero,
        verset_debut: r.verset_debut,
        verset_fin: r.verset_fin,
        note: r.note,
        date_recitation: r.date_recitation,
      }));

      // Générer le PDF
      await genererBilanElevePDF(eleve, presenceStats, comportement, recitations);

      toast({
        title: 'PDF généré',
        description: 'Le bilan a été téléchargé avec succès',
      });
    } catch (error) {
      logger.error('Erreur export PDF:', error);
      toast({
        variant: 'destructive',
        title: 'Erreur',
        description: 'Impossible de générer le PDF',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button onClick={handleExport} disabled={loading} variant="outline">
      {loading ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Génération...
        </>
      ) : (
        <>
          <FileDown className="mr-2 h-4 w-4" />
          Exporter en PDF
        </>
      )}
    </Button>
  );
}
