'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Trash2 } from 'lucide-react';
import { supprimerGroupe } from '@/lib/actions/groupes';
import { useToast } from '@/hooks/use-toast';

interface SupprimerGroupeButtonProps {
  groupeId: string;
  groupeNom: string;
  elevesActifs: number;
  isArchive?: boolean;
}

export function SupprimerGroupeButton({
  groupeId,
  groupeNom,
  elevesActifs,
  isArchive = false,
}: SupprimerGroupeButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [mounted, setMounted] = useState(false);
  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleSupprimer = async () => {
    setIsLoading(true);

    try {
      const result = await supprimerGroupe(groupeId);

      if (result.success) {
        toast({
          title: isArchive ? 'Groupe supprimé définitivement' : 'Groupe archivé',
          description: isArchive
            ? `Le groupe "${groupeNom}" a été supprimé définitivement.`
            : `Le groupe "${groupeNom}" a été archivé avec succès.`,
        });
        router.refresh();
      } else {
        toast({
          title: 'Erreur',
          description: result.error,
          variant: 'destructive',
        });
      }
    } catch (error) {
      toast({
        title: 'Erreur',
        description: 'Une erreur est survenue lors de la suppression du groupe.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (!mounted) {
    return (
      <Button variant="destructive" size="sm" disabled>
        <Trash2 className="h-4 w-4 mr-2" />
        Supprimer
      </Button>
    );
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" size="sm">
          <Trash2 className="h-4 w-4 mr-2" />
          Supprimer
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="sm:max-w-[500px] bg-white">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-xl flex items-center gap-2">
            <Trash2 className="h-5 w-5 text-red-600" />
            Supprimer le groupe
          </AlertDialogTitle>
          <AlertDialogDescription className="text-base pt-2">
            Vous êtes sur le point de supprimer définitivement le groupe :
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-4 py-4 bg-white">
          {/* Nom du groupe */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
            <p className="font-semibold text-lg text-slate-900">{groupeNom}</p>
          </div>

          {/* Avertissement élèves */}
          {elevesActifs > 0 ? (
            <div className="bg-orange-50 border-l-4 border-orange-500 rounded-r-lg p-4">
              <div className="flex items-start gap-3">
                <div className="text-2xl">⚠️</div>
                <div className="flex-1">
                  <p className="font-bold text-orange-900 mb-1">
                    Attention : {elevesActifs} élève{elevesActifs > 1 ? 's' : ''} concerné{elevesActifs > 1 ? 's' : ''}
                  </p>
                  <p className="text-sm text-orange-800 leading-relaxed">
                    Les {elevesActifs} élève{elevesActifs > 1 ? 's' : ''} de ce groupe seront automatiquement désaffecté{elevesActifs > 1 ? 's' : ''} et n&apos;appartiendront plus à aucun groupe.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-green-50 border-l-4 border-green-500 rounded-r-lg p-4">
              <div className="flex items-start gap-3">
                <div className="text-2xl">✓</div>
                <div className="flex-1">
                  <p className="font-semibold text-green-900 mb-1">
                    Groupe vide
                  </p>
                  <p className="text-sm text-green-800">
                    Aucun élève affecté à ce groupe. La suppression peut être effectuée sans impact.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Informations supplémentaires */}
          <div className={`${isArchive ? 'bg-red-50 border-red-200' : 'bg-blue-50 border-blue-200'} border rounded-lg p-4`}>
            <p className={`font-medium ${isArchive ? 'text-red-900' : 'text-blue-900'} mb-2`}>
              {isArchive ? '⚠️' : 'ℹ️'} Ce qui va se passer :
            </p>
            <ul className={`text-sm ${isArchive ? 'text-red-800' : 'text-blue-800'} space-y-1 list-disc list-inside`}>
              {isArchive ? (
                <>
                  <li><strong>Le groupe sera supprimé définitivement</strong></li>
                  {elevesActifs > 0 && (
                    <li>Les {elevesActifs} élève{elevesActifs > 1 ? 's' : ''} seront désaffecté{elevesActifs > 1 ? 's' : ''}</li>
                  )}
                  <li>Toutes les données du groupe seront perdues</li>
                  <li><strong>Cette action est irréversible</strong></li>
                </>
              ) : (
                <>
                  <li>Le groupe sera archivé (désactivation)</li>
                  {elevesActifs > 0 && (
                    <li>Les {elevesActifs} élève{elevesActifs > 1 ? 's' : ''} seront désaffecté{elevesActifs > 1 ? 's' : ''}</li>
                  )}
                  <li>Les données historiques seront conservées</li>
                  <li>Vous pourrez retrouver le groupe dans l&apos;onglet Archives</li>
                </>
              )}
            </ul>
          </div>
        </div>

        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel disabled={isLoading} className="sm:w-auto">
            Annuler
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={handleSupprimer}
            disabled={isLoading}
            className="bg-red-600 hover:bg-red-700 sm:w-auto"
          >
            {isLoading ? (
              <>
                <span className="animate-spin mr-2">⏳</span>
                Suppression en cours...
              </>
            ) : (
              <>
                <Trash2 className="h-4 w-4 mr-2" />
                Confirmer la suppression
              </>
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
