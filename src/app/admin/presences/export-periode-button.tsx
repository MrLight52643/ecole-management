'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CalendarRange, Loader2 } from 'lucide-react';
import { getPresencesPeriode } from '@/lib/actions/presences';
import { logger } from '@/lib/utils/logger';
import { dateLocale } from '@/lib/utils/dates';

const TOUTES_LES_CLASSES = 'toutes';

interface ExportPeriodeButtonProps {
  classes: { id: string; nom: string }[];
}

export function ExportPeriodeButton({ classes }: ExportPeriodeButtonProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const aujourdhui = dateLocale();
  const [dateDebut, setDateDebut] = useState(aujourdhui.slice(0, 8) + '01');
  const [dateFin, setDateFin] = useState(aujourdhui);
  const [classeId, setClasseId] = useState(TOUTES_LES_CLASSES);

  const handleExport = async () => {
    if (dateDebut > dateFin) {
      setErreur('La date de début doit précéder la date de fin');
      return;
    }

    setErreur(null);
    setLoading(true);

    try {
      const result = await getPresencesPeriode(
        dateDebut,
        dateFin,
        classeId === TOUTES_LES_CLASSES ? undefined : classeId
      );

      if (!result.success || !result.data) {
        setErreur(result.error || 'Export impossible');
        return;
      }

      if (result.data.length === 0) {
        setErreur('Aucune présence sur cette période');
        return;
      }

      const suffixe =
        classeId === TOUTES_LES_CLASSES
          ? ''
          : `_${classes.find((c) => c.id === classeId)?.nom.replace(/\s+/g, '-') ?? ''}`;

      // xlsx pese lourd et ne sert qu'a l'export : charge au clic
      const { exportPresencesExcel } = await import('@/lib/utils/excel-export');
      exportPresencesExcel(result.data, {
        fileName: `presences_${dateDebut}_${dateFin}${suffixe}.xlsx`,
        dateDebut,
        dateFin,
      });

      setOpen(false);
    } catch (error) {
      logger.error('Erreur export période:', error);
      setErreur('Erreur lors de l\'export');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <CalendarRange className="h-4 w-4 mr-2" />
          Exporter une période
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Exporter les présences</DialogTitle>
          <DialogDescription>
            Toutes les présences de la période, dans un fichier Excel.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="export-debut">Du</Label>
              <Input
                id="export-debut"
                type="date"
                value={dateDebut}
                onChange={(e) => setDateDebut(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="export-fin">Au</Label>
              <Input
                id="export-fin"
                type="date"
                value={dateFin}
                onChange={(e) => setDateFin(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Groupe</Label>
            <Select value={classeId} onValueChange={setClasseId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TOUTES_LES_CLASSES}>Tous les groupes</SelectItem>
                {classes.map((classe) => (
                  <SelectItem key={classe.id} value={classe.id}>
                    {classe.nom}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {erreur && <p className="text-sm text-red-600">{erreur}</p>}
        </div>

        <DialogFooter>
          <Button onClick={handleExport} disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Export en cours...
              </>
            ) : (
              'Exporter'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
