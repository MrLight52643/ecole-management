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
import { Archive, ArchiveRestore } from 'lucide-react';
import { archiverEleve, desarchiverEleve } from '@/lib/actions/eleves';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

type Props = {
  eleveId: string;
  eleveNom: string;
  actif: boolean;
};

export function EleveArchiveButton({ eleveId, eleveNom, actif }: Props) {
  const router = useRouter();
  const [showDialog, setShowDialog] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleArchive = async () => {
    setLoading(true);
    try {
      const result = actif ? await archiverEleve(eleveId) : await desarchiverEleve(eleveId);

      if (result.success) {
        toast.success(
          actif
            ? `${eleveNom} a été archivé avec succès`
            : `${eleveNom} a été désarchivé et est maintenant actif`
        );
        router.refresh();
      } else {
        toast.error(result.error || "Erreur lors de l'opération");
      }
    } catch (error) {
      toast.error("Erreur lors de l'opération");
    } finally {
      setLoading(false);
      setShowDialog(false);
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {actif ? <Archive className="h-5 w-5" /> : <ArchiveRestore className="h-5 w-5" />}
            {actif ? 'Archiver cet élève' : 'Élève archivé'}
          </CardTitle>
          <CardDescription>
            {actif
              ? "Archiver un élève le marque comme inactif. Ses données sont conservées mais il n'apparaîtra plus dans les listes actives."
              : 'Cet élève est actuellement archivé. Vous pouvez le désarchiver pour le rendre à nouveau actif.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant={actif ? 'outline' : 'default'}
            onClick={() => setShowDialog(true)}
            className="w-full"
          >
            {actif ? (
              <>
                <Archive className="mr-2 h-4 w-4" />
                Archiver cet élève
              </>
            ) : (
              <>
                <ArchiveRestore className="mr-2 h-4 w-4" />
                Désarchiver cet élève
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      <AlertDialog open={showDialog} onOpenChange={setShowDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {actif ? 'Archiver cet élève' : 'Désarchiver cet élève'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {actif
                ? `Êtes-vous sûr de vouloir archiver ${eleveNom} ? L'élève sera marqué comme inactif et n'apparaîtra plus dans les listes actives. Toutes ses données seront conservées.`
                : `Êtes-vous sûr de vouloir désarchiver ${eleveNom} ? L'élève sera à nouveau marqué comme actif et réapparaîtra dans les listes.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={handleArchive} disabled={loading}>
              {loading ? 'Traitement...' : actif ? 'Archiver' : 'Désarchiver'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
