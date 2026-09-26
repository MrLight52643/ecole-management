'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Trash2 } from 'lucide-react';
import { deleteElevePermanently } from '@/lib/actions/eleves';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface SupprimerEleveArchiveButtonProps {
  eleveId: string;
  eleveNom: string;
}

export function SupprimerEleveArchiveButton({ eleveId, eleveNom }: SupprimerEleveArchiveButtonProps) {
  const { toast } = useToast();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [dialogOpen, setDialogOpen] = useState(false);

  const handleConfirm = () => {
    setDialogOpen(false);

    startTransition(async () => {
      const result = await deleteElevePermanently(eleveId);

      if (result.success) {
        toast({
          title: 'Élève supprimé',
          description: `${eleveNom} a été supprimé définitivement.`,
        });
        router.refresh();
      } else {
        toast({
          title: 'Erreur',
          description: result.error || 'Impossible de supprimer l\'élève',
          variant: 'destructive',
        });
      }
    });
  };

  return (
    <>
      <Button
        variant="destructive"
        size="sm"
        onClick={() => setDialogOpen(true)}
        disabled={isPending}
      >
        <Trash2 className={`h-4 w-4 mr-1 ${isPending ? 'animate-pulse' : ''}`} />
        Supprimer
      </Button>

      <AlertDialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-red-600 dark:text-red-400">⚠️ Suppression définitive</AlertDialogTitle>
            <div className="space-y-3 text-sm text-muted-foreground">
              <p className="font-semibold text-gray-900 dark:text-white">
                Vous êtes sur le point de supprimer définitivement l&apos;élève <span className="text-red-600 dark:text-red-400">{eleveNom}</span>.
              </p>
              <p>
                Cette action est <strong className="text-red-600 dark:text-red-400">IRRÉVERSIBLE</strong> et supprimera
                toutes ses présences, récitations, justifications et données liées.
              </p>
              <p className="font-semibold text-red-600 dark:text-red-400">
                Son inscription sera aussi supprimée de la liste des inscriptions.
              </p>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirm} className="bg-red-600 hover:bg-red-700">
              Oui, supprimer définitivement
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
