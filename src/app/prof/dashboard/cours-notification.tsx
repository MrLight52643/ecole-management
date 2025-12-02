'use client';

import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Bell, Clock } from 'lucide-react';
import Link from 'next/link';

type CoursProche = {
  id: string;
  classe_nom: string;
  classe_id: string;
  heure_debut: string;
  heure_fin: string;
  minutes_restantes: number;
};

export function CoursNotification({ coursAujourdhui }: { coursAujourdhui: any[] }) {
  const [coursProche, setCoursProche] = useState<CoursProche | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const checkCoursProche = () => {
      const now = new Date();
      const heureActuelle = now.getHours() * 60 + now.getMinutes(); // en minutes depuis minuit

      for (const cours of coursAujourdhui) {
        const [heureDebut, minuteDebut] = cours.heure_prevue_debut.split(':').map(Number);
        const minutesDebut = heureDebut * 60 + minuteDebut;

        const diff = minutesDebut - heureActuelle;

        // Afficher si cours dans 15 minutes (ou moins)
        if (diff > 0 && diff <= 15) {
          setCoursProche({
            id: cours.id,
            classe_nom: cours.classe_nom,
            classe_id: cours.classe_id,
            heure_debut: cours.heure_prevue_debut,
            heure_fin: cours.heure_prevue_fin,
            minutes_restantes: diff,
          });
          setOpen(true);
          return;
        }
      }
    };

    // Vérifier immédiatement
    checkCoursProche();

    // Puis vérifier toutes les minutes
    const interval = setInterval(checkCoursProche, 60000);

    return () => clearInterval(interval);
  }, [coursAujourdhui]);

  if (!coursProche) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-orange-500" />
            Cours bientôt !
          </DialogTitle>
          <DialogDescription>
            Votre cours commence dans <strong>{coursProche.minutes_restantes} minute(s)</strong>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="bg-blue-50 p-4 rounded-lg">
            <p className="font-semibold text-blue-900">{coursProche.classe_nom}</p>
            <div className="flex items-center gap-2 mt-2 text-sm text-blue-700">
              <Clock className="h-4 w-4" />
              <span>{coursProche.heure_debut} - {coursProche.heure_fin}</span>
            </div>
          </div>

          <p className="text-sm text-muted-foreground">
            Vous pouvez commencer l'appel et enregistrer votre heure d'arrivée.
          </p>

          <div className="flex gap-3">
            <Button asChild className="flex-1">
              <Link href={`/prof/appel/${coursProche.classe_id}`}>
                Faire l'appel
              </Link>
            </Button>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Plus tard
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
