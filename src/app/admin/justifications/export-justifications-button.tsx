'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Download, Loader2 } from 'lucide-react';
import { logger } from '@/lib/utils/logger';

type JustificationAvecDetails = {
  id: string;
  date_demande: string | null;
  statut: string | null;
  motif: string | null;
  eleve: { nom: string; prenom: string } | null;
  presence: { date: string | null } | null;
};

interface ExportJustificationsButtonProps {
  justifications: JustificationAvecDetails[];
  fileName?: string;
}

export function ExportJustificationsButton({ justifications, fileName }: ExportJustificationsButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleExport = async () => {
    setLoading(true);

    try {
      // xlsx pese lourd et ne sert qu'a l'export : charge au clic
      const { exportJustificationsExcel } = await import('@/lib/utils/excel-export');
      exportJustificationsExcel(justifications, { fileName });
    } catch (error) {
      logger.error('Erreur export:', error);
      alert('Erreur lors de l\'export Excel');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      onClick={handleExport}
      disabled={loading || justifications.length === 0}
      variant="outline"
      size="sm"
    >
      {loading ? (
        <>
          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          Export en cours...
        </>
      ) : (
        <>
          <Download className="h-4 w-4 mr-2" />
          Exporter en Excel
        </>
      )}
    </Button>
  );
}
