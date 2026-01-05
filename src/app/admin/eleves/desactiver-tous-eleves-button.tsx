'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Trash2, Loader2 } from 'lucide-react';
import { archiveAllEleves } from '@/lib/actions/eleves';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

interface DesactiverTousElevesButtonProps {
  totalElevesActifs: number;
}

export function DesactiverTousElevesButton({ totalElevesActifs }: DesactiverTousElevesButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showDialog, setShowDialog] = useState(false);

  const handleDesactiverTout = () => {
    startTransition(async () => {
      const result = await archiveAllEleves();
      if (result.success) {
        setShowDialog(false);
        toast.success(`${result.data?.count || 0} élève(s) désactivé(s) avec succès`);
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur lors de la désactivation des élèves');
      }
    });
  };

  // Ne pas afficher le bouton si aucun élève actif
  if (totalElevesActifs === 0) {
    return null;
  }

  return (
    <>
      <Button
        variant="destructive"
        onClick={() => setShowDialog(true)}
        size="sm"
      >
        <Trash2 className="mr-2 h-4 w-4" />
        Désactiver tous les élèves ({totalElevesActifs})
      </Button>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Désactiver tous les élèves actifs ?</DialogTitle>
            <DialogDescription>
              Êtes-vous absolument sûr de vouloir désactiver{' '}
              <strong className="text-red-600">
                {totalElevesActifs} élève(s) actif(s)
              </strong>{' '}
              ?
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="rounded-lg bg-red-50 p-4 border border-red-200">
              <p className="text-sm text-red-900 font-bold mb-2">
                ⚠️ ATTENTION : Cette action est IRRÉVERSIBLE pour le statut !
              </p>
              <ul className="text-sm text-red-800 space-y-1 list-disc list-inside">
                <li>Tous les élèves marqués comme 'actifs' seront désactivés.</li>
                <li>Leurs profils ne seront plus visibles dans la liste principale.</li>
                <li>Ils pourront être réactivés individuellement via la gestion des archives.</li>
              </ul>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>
              Annuler
            </Button>
            <Button onClick={handleDesactiverTout} disabled={isPending} variant="destructive">
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Désactivation en cours...
                </>
              ) : (
                <>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Confirmer la désactivation
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
