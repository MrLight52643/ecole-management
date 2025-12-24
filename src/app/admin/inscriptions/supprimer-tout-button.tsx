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
import { supprimerToutesLesInscriptions } from '@/lib/actions/inscriptions';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

interface SupprimerToutButtonProps {
  totalInscriptions: number;
}

export function SupprimerToutButton({ totalInscriptions }: SupprimerToutButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showDialog, setShowDialog] = useState(false);

  const handleSupprimerTout = () => {
    startTransition(async () => {
      const result = await supprimerToutesLesInscriptions();
      if (result.success) {
        setShowDialog(false);
        toast.success(`${result.data?.count || 0} inscription(s) supprimée(s) avec succès`);
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur lors de la suppression des inscriptions');
      }
    });
  };

  // Ne pas afficher le bouton si aucune inscription
  if (totalInscriptions === 0) {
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
        Supprimer l&apos;historique ({totalInscriptions})
      </Button>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Supprimer l&apos;historique des inscriptions</DialogTitle>
            <DialogDescription>
              Êtes-vous absolument sûr de vouloir supprimer{' '}
              <strong className="text-red-600">
                {totalInscriptions} inscription(s) terminée(s)
              </strong>{' '}
              (validées ou refusées) ?
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="rounded-lg bg-red-50 p-4 border border-red-200">
              <p className="text-sm text-red-900 font-bold mb-2">
                ⚠️ ATTENTION : Cette action est IRRÉVERSIBLE !
              </p>
              <ul className="text-sm text-red-800 space-y-1 list-disc list-inside">
                <li>Toutes les inscriptions validées ou refusées seront supprimées</li>
                <li>Les inscriptions en cours ne seront PAS affectées</li>
                <li>Les données ne pourront pas être récupérées</li>
              </ul>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>
              Annuler
            </Button>
            <Button onClick={handleSupprimerTout} disabled={isPending} variant="destructive">
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Suppression en cours...
                </>
              ) : (
                <>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Supprimer l&apos;historique
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
