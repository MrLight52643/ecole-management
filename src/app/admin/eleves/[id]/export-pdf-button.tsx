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
        .maybeSingle();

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

      // Récupérer les évaluations Arabe
      const { data: evaluationsData } = await supabase
        .from('evaluations_arabe')
        .select('date_evaluation, appreciation, commentaire')
        .eq('eleve_id', eleveId)
        .order('date_evaluation', { ascending: false })
        .limit(10);

      // Récupérer les devoirs de l'élève (individuels ou de sa classe)
      const { data: devoirsData } = await supabase
        .from('devoirs')
        .select('titre, description, note, deadline')
        .or(`eleve_id.eq.${eleveId},classe_id.eq.${eleve.classe_id}`)
        .order('created_at', { ascending: false })
        .limit(10);

      // Récupérer le professeur de la classe
      let professeurNom = null;
      if (eleve.classe_id) {
        const { data: affectationData } = await supabase
          .from('affectations_profs_classes')
          .select('professeur:professeurs(nom, prenom)')
          .eq('classe_id', eleve.classe_id)
          .eq('actif', true)
          .maybeSingle();

        if (affectationData?.professeur) {
          const prof = affectationData.professeur as { nom: string; prenom: string };
          professeurNom = `${prof.prenom} ${prof.nom}`;
        }
      }

      // Récupérer le nom de l'organisation
      let organisationNom = null;
      if (eleve.organisation_id) {
        const { data: orgData } = await supabase
          .from('organisations')
          .select('nom')
          .eq('id', eleve.organisation_id)
          .maybeSingle();

        organisationNom = orgData?.nom || null;
      }

      // Récupérer les justifications d'absences validées
      const { data: justificationsData } = await supabase
        .from('justifications')
        .select('motif, statut, date_demande')
        .eq('eleve_id', eleveId)
        .eq('statut', 'valide')
        .order('date_demande', { ascending: false })
        .limit(5);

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

      // Préparer les données supplémentaires
      const donneesSupplementaires = {
        evaluations: evaluationsData || [],
        devoirs: devoirsData || [],
        professeurNom,
        organisationNom,
        justifications: justificationsData || [],
      };

      // Générer le PDF
      await genererBilanElevePDF(eleve, presenceStats, comportement, recitations, donneesSupplementaires);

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
