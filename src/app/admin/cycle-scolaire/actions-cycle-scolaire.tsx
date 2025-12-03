'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { Archive, RotateCcw } from 'lucide-react';
import { archiverElevesNonReinscrits, reinitialiserReinscriptions } from '@/lib/actions/cycle-scolaire';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

type Props = {
  periodeReinscription: boolean;
  finCycle: boolean;
};

export function ActionsCycleScolaire({ periodeReinscription, finCycle }: Props) {
  const router = useRouter();
  const [dialogArchivage, setDialogArchivage] = useState(false);
  const [dialogReinit, setDialogReinit] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleArchiver = async () => {
    setLoading(true);
    try {
      const result = await archiverElevesNonReinscrits();
      if (result.success) {
        toast.success(`${result.data?.nb_archivages || 0} élève(s) archivé(s) avec succès`);
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur lors de l\'archivage');
      }
    } catch (error) {
      toast.error('Erreur lors de l\'archivage');
    } finally {
      setLoading(false);
      setDialogArchivage(false);
    }
  };

  const handleReinitialiser = async () => {
    setLoading(true);
    try {
      const result = await reinitialiserReinscriptions();
      if (result.success) {
        toast.success(`${result.data || 0} réinscription(s) réinitialisée(s)`);
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur lors de la réinitialisation');
      }
    } catch (error) {
      toast.error('Erreur lors de la réinitialisation');
    } finally {
      setLoading(false);
      setDialogReinit(false);
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Actions de fin de cycle</CardTitle>
          <CardDescription>
            Actions administratives pour la gestion du cycle scolaire
          </CardDescription>
        </CardHeader>
        <CardContent className="flex gap-4">
          <Button
            variant="destructive"
            onClick={() => setDialogArchivage(true)}
            disabled={!finCycle}
          >
            <Archive className="mr-2 h-4 w-4" />
            Archiver les non réinscrits
          </Button>
          <Button
            variant="outline"
            onClick={() => setDialogReinit(true)}
          >
            <RotateCcw className="mr-2 h-4 w-4" />
            Réinitialiser les réinscriptions
          </Button>
        </CardContent>
      </Card>

      {/* Dialog Archivage */}
      <AlertDialog open={dialogArchivage} onOpenChange={setDialogArchivage}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archiver les élèves non réinscrits</AlertDialogTitle>
            <AlertDialogDescription>
              Cette action va passer tous les élèves actifs qui n&apos;ont pas coché &quot;Réinscrit pour l&apos;année prochaine&quot; en statut &quot;Ancien élève&quot;.
              Cette action est irréversible automatiquement mais vous pourrez les réactiver manuellement si besoin.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={handleArchiver} disabled={loading}>
              {loading ? 'Archivage...' : 'Confirmer l\'archivage'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog Réinitialisation */}
      <AlertDialog open={dialogReinit} onOpenChange={setDialogReinit}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Réinitialiser les réinscriptions</AlertDialogTitle>
            <AlertDialogDescription>
              Cette action va réinitialiser tous les flags de réinscription pour la nouvelle année scolaire.
              À faire en début d&apos;année (septembre).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={handleReinitialiser} disabled={loading}>
              {loading ? 'Réinitialisation...' : 'Confirmer'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
