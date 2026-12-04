'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Trash2 } from 'lucide-react';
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
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { supprimerPoeme } from '@/lib/actions/poemes';

export default function SupprimerPoemeButton({
  poemeId,
  titre,
  retour,
}: {
  poemeId: string;
  titre: string;
  // Page a rejoindre apres suppression (depuis la page du poeme)
  retour?: string;
}) {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);

  const supprimer = async () => {
    setEnCours(true);
    const resultat = await supprimerPoeme(poemeId);
    setEnCours(false);
    if (!resultat.success) {
      toast.error(resultat.error || 'Erreur lors de la suppression');
      return;
    }
    toast.success('Poème supprimé');
    if (retour) router.push(retour);
    router.refresh();
  };

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-red-600 hover:text-red-700" disabled={enCours}>
          <Trash2 className="h-4 w-4 mr-1" />
          Supprimer
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Supprimer « {titre} » ?</AlertDialogTitle>
          <AlertDialogDescription>
            Le PDF et l&apos;avancement de tous les élèves sur ce poème seront définitivement effacés.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Annuler</AlertDialogCancel>
          <AlertDialogAction onClick={supprimer} className="bg-red-600 hover:bg-red-700">
            Supprimer
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
