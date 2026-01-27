'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Trash2, Loader2, AlertTriangle } from 'lucide-react';
import { supprimerToutesJustifications } from '@/lib/actions/justifications';
import { toast } from 'sonner';

interface SupprimerHistoriqueButtonProps {
  totalJustifications: number;
}

export function SupprimerHistoriqueButton({ totalJustifications }: SupprimerHistoriqueButtonProps) {
  const router = useRouter();
  const [showDialog, setShowDialog] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleSupprimerTout = () => {
    startTransition(async () => {
      const result = await supprimerToutesJustifications();
      if (result.success) {
        setShowDialog(false);
        toast.success(`${result.data?.count || 0} justification(s) supprimée(s) avec succès`);
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur lors de la suppression des justifications');
      }
    });
  };

  // Ne pas afficher si aucune justification traitée
  if (totalJustifications === 0) {
    return null;
  }

  return (
    <>
      <Button
        variant="destructive"
        size="sm"
        onClick={() => setShowDialog(true)}
        disabled={isPending}
      >
        {isPending ? (
          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
        ) : (
          <Trash2 className="h-4 w-4 mr-2" />
        )}
        Supprimer l'historique ({totalJustifications})
      </Button>

      <AlertDialog open={showDialog} onOpenChange={setShowDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100">
                <AlertTriangle className="h-6 w-6 text-red-600" />
              </div>
              <AlertDialogTitle className="text-xl">
                Supprimer l'historique ?
              </AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-base">
              Cette action est irréversible. Voulez-vous vraiment supprimer toutes les justifications traitées ?
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="my-4">
            <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded">
              <p className="text-sm font-semibold text-red-800 mb-2">
                Attention :
              </p>
              <ul className="space-y-1.5 text-sm text-red-700">
                <li className="flex items-start gap-2">
                  <span className="text-red-500 font-bold mt-0.5">•</span>
                  <span>Cette action supprimera {totalJustifications} justification(s) traitée(s)</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-red-500 font-bold mt-0.5">•</span>
                  <span>Seules les justifications validées ou refusées seront supprimées</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-red-500 font-bold mt-0.5">•</span>
                  <span>Les justifications en attente ne seront pas affectées</span>
                </li>
              </ul>
            </div>
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleSupprimerTout}
              disabled={isPending}
              className="bg-red-600 hover:bg-red-700"
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Suppression...
                </>
              ) : (
                'Supprimer tout'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
