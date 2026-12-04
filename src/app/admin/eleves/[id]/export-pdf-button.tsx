'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FileDown, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { getDataForPdfExport } from '@/lib/actions/eleves';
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
      // Récupérer les données via server action
      const result = await getDataForPdfExport(eleveId, eleve.classe_id);

      if (!result.success || !result.data) {
        throw new Error(result.error || 'Erreur lors de la récupération des données');
      }

      const data = result.data;

      // Préparer les données comportement (mapper pour correspondre aux types)
      const comportement = {
        solde: data.solde?.points_actuels || 100,
        totalDeduit: data.solde?.total_deduit || 0,
        deductions: data.deductions || [],
        punitions: (data.punitions || []).map(p => ({
          type_punition: p.type_punition,
          description: p.description || '',
          statut: p.statut,
          seuil_atteint: p.seuil_atteint || 0,
          date_punition: p.date_punition,
        })),
      };

      // Mapper les données pour correspondre au type RecitationsData
      const recitations = (data.recitations || []).map(r => ({
        sourate_nom: r.sourate_debut_nom,
        sourate_numero: r.sourate_debut_numero,
        verset_debut: r.verset_debut,
        verset_fin: r.verset_fin,
        note: String(r.note),
        date_recitation: r.date_recitation,
        type_seance: r.type_seance,
      }));

      // Préparer les données supplémentaires (mapper pour correspondre aux types)
      const donneesSupplementaires = {
        evaluations: (data.evaluations || []).map(e => ({
          date_evaluation: e.date_evaluation,
          appreciation: e.appreciation || '',
          commentaire: e.commentaire,
        })),
        devoirs: (data.devoirs || []).map(d => ({
          titre: d.titre,
          description: d.description,
          note: d.note !== null ? String(d.note) : null,
          deadline: d.deadline,
        })),
        professeurNom: data.professeurNom,
        organisationNom: data.organisationNom,
        justifications: (data.justifications || []).map(j => ({
          motif: j.motif,
          statut: j.statut,
          date_demande: j.date_demande,
        })),
      };

      // Générer le PDF
      // jspdf pese lourd et ne sert qu'ici : charge au clic, pas au chargement de la page
      const { genererBilanElevePDF } = await import('@/lib/pdf/eleve-bilan');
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
