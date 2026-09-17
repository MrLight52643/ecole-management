'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Download, Loader2 } from 'lucide-react';
import { logger } from '@/lib/utils/logger';

type Presence = {
  id: string;
  date: string;
  statut: string;
  justifie: boolean | null;
  eleve?: {
    nom: string;
    prenom: string;
    classe?: { nom: string };
    nom_tuteur?: string;
    prenom_tuteur?: string;
    telephone_tuteur?: string;
    telephone_tuteur_2?: string;
  };
};

interface ExportPresencesButtonProps {
  presences: Presence[];
  fileName?: string;
}

export function ExportPresencesButton({ presences, fileName }: ExportPresencesButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleExport = async () => {
    setLoading(true);

    try {
      // xlsx pese lourd et ne sert qu'a l'export : charge au clic
      const { exportPresencesExcel } = await import('@/lib/utils/excel-export');
      exportPresencesExcel(presences, { fileName });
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
      disabled={loading || presences.length === 0}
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
