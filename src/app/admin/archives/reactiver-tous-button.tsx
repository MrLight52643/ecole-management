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
import { RotateCcw, Loader2 } from 'lucide-react';
import { reactiverTousLesEleves } from '@/lib/actions/eleves';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

interface ReactiverTousButtonProps {
  totalElevesInactifs: number;
}

export function ReactiverTousButton({ totalElevesInactifs }: ReactiverTousButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showDialog, setShowDialog] = useState(false);

  const handleReactiverTout = () => {
    startTransition(async () => {
      const result = await reactiverTousLesEleves();
      if (result.success) {
        setShowDialog(false);
        toast.success(`${result.data?.count || 0} élève(s) réactivé(s) avec succès.`);
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur lors de la réactivation des élèves.');
      }
    });
  };

  if (totalElevesInactifs === 0) {
    return null;
  }

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setShowDialog(true)}
        size="sm"
        className="bg-green-600 hover:bg-green-700 text-white"
      >
        <RotateCcw className="mr-2 h-4 w-4" />
        Réactiver tous les élèves ({totalElevesInactifs})
      </Button>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Réactiver tous les élèves ?</DialogTitle>
            <DialogDescription>
              Êtes-vous sûr de vouloir réactiver{' '}
              <strong className="text-green-600 dark:text-green-400">
                {totalElevesInactifs} élève(s)
              </strong>{' '}
              ? Ils réapparaîtront dans la liste des élèves actifs.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>
              Annuler
            </Button>
            <Button onClick={handleReactiverTout} disabled={isPending} className="bg-green-600 hover:bg-green-700">
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Réactivation...
                </>
              ) : (
                <>
                  <RotateCcw className="mr-2 h-4 w-4" />
                  Confirmer
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
