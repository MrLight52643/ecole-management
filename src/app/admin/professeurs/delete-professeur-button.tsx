'use client';

import { useState } from 'react';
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
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Trash2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { deleteProfesseur } from '@/lib/actions/professeurs-admin';

interface DeleteProfesseurButtonProps {
  professeurId: string;
  professeurNom: string;
}

export function DeleteProfesseurButton({ professeurId, professeurNom }: DeleteProfesseurButtonProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    setLoading(true);

    try {
      const result = await deleteProfesseur(professeurId);

      if (result.success) {
        toast({
          title: 'Professeur désactivé',
          description: result.message,
        });
        router.refresh();
      } else {
        toast({
          variant: 'destructive',
          title: 'Erreur',
          description: result.error || 'Impossible de désactiver ce professeur',
        });
      }
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Erreur',
        description: 'Une erreur inattendue est survenue',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="sm" disabled={loading}>
          <Trash2 className="h-4 w-4 text-red-600" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Désactiver le professeur ?</AlertDialogTitle>
          <AlertDialogDescription>
            Êtes-vous sûr de vouloir désactiver <strong>{professeurNom}</strong> ?
            <br />
            <br />
            Cette action désactivera le professeur mais ne supprimera pas ses données.
            Si ce professeur a des affectations actives, vous devrez d'abord les terminer.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>Annuler</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={loading}
            className="bg-red-600 hover:bg-red-700"
          >
            {loading ? 'Désactivation...' : 'Désactiver'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
