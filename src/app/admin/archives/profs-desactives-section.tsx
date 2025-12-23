'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { UserX, RotateCcw, Eye, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { reactiverProfesseur, deleteProfesseurPermanently } from '@/lib/actions/professeurs-admin';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import type { Tables } from '@/types/database.types';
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

type Professeur = Tables<'professeurs'>;

interface ProfsDesactivesSectionProps {
  profsDesactives: Professeur[];
}

export function ProfsDesactivesSection({ profsDesactives }: ProfsDesactivesSectionProps) {
  const { toast } = useToast();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [reactivatingId, setReactivatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [profToDelete, setProfToDelete] = useState<{ id: string; nom: string } | null>(null);

  const handleReactiver = (profId: string, prenomNom: string) => {
    if (!confirm(`Voulez-vous réactiver le professeur ${prenomNom} ?`)) {
      return;
    }

    setReactivatingId(profId);
    startTransition(async () => {
      const result = await reactiverProfesseur(profId);

      if (result.success) {
        toast({
          title: 'Professeur réactivé',
          description: `${prenomNom} a été réactivé avec succès.`,
        });
        router.refresh();
      } else {
        toast({
          title: 'Erreur',
          description: result.error || 'Impossible de réactiver le professeur',
          variant: 'destructive',
        });
      }
      setReactivatingId(null);
    });
  };

  const handleDeleteClick = (profId: string, prenomNom: string) => {
    setProfToDelete({ id: profId, nom: prenomNom });
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (!profToDelete) return;

    setDeletingId(profToDelete.id);
    setDeleteDialogOpen(false);

    startTransition(async () => {
      const result = await deleteProfesseurPermanently(profToDelete.id);

      if (result.success) {
        toast({
          title: 'Professeur supprimé',
          description: `${profToDelete.nom} a été supprimé définitivement.`,
        });
        router.refresh();
      } else {
        toast({
          title: 'Erreur',
          description: result.error || 'Impossible de supprimer le professeur',
          variant: 'destructive',
        });
      }
      setDeletingId(null);
      setProfToDelete(null);
    });
  };

  if (profsDesactives.length === 0) {
    return null; // Ne rien afficher si aucun professeur désactivé
  }

  return (
    <div className="rounded-lg border bg-white">
      {/* Header */}
      <div className="border-b bg-gray-50 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <UserX className="h-5 w-5 text-red-600" />
            <h2 className="text-xl font-semibold text-gray-900">
              Professeurs désactivés
            </h2>
          </div>
          <span className="rounded-full bg-red-100 px-3 py-1 text-sm font-medium text-red-700">
            {profsDesactives.length} professeur{profsDesactives.length > 1 ? 's' : ''}
          </span>
        </div>
        <p className="mt-2 text-sm text-gray-600">
          Ces professeurs sont désactivés et n'apparaissent plus dans les listes actives. Vous pouvez les réactiver à tout moment.
        </p>
      </div>

      {/* Liste des professeurs */}
      <div className="divide-y">
        {profsDesactives.map((prof) => {
          const prenomNom = `${prof.prenom} ${prof.nom}`;
          const isReactivating = reactivatingId === prof.id;
          const isDeleting = deletingId === prof.id;

          return (
            <div
              key={prof.id}
              className="flex items-center justify-between p-6 hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center gap-4">
                {/* Avatar */}
                <div className="relative h-12 w-12 rounded-full overflow-hidden bg-gray-200 ring-2 ring-red-200 flex items-center justify-center">
                  <div className="text-gray-400 font-semibold">
                    {prof.prenom?.[0]}{prof.nom?.[0]}
                  </div>
                </div>

                {/* Infos */}
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-gray-900">
                      {prenomNom}
                    </p>
                    <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                      Inactif
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-gray-600">
                    <span>{prof.email}</span>
                    {prof.telephone && (
                      <span className="text-blue-600">
                        Tél: {prof.telephone}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2">
                <Link href={`/admin/professeurs/${prof.id}`}>
                  <Button variant="outline" size="sm">
                    <Eye className="h-4 w-4 mr-1" />
                    Voir
                  </Button>
                </Link>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => handleReactiver(prof.id, prenomNom)}
                  disabled={isPending}
                  className="bg-green-600 hover:bg-green-700"
                >
                  <RotateCcw className={`h-4 w-4 mr-1 ${isReactivating ? 'animate-spin' : ''}`} />
                  Réactiver
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => handleDeleteClick(prof.id, prenomNom)}
                  disabled={isPending || isDeleting}
                >
                  <Trash2 className={`h-4 w-4 mr-1 ${isDeleting ? 'animate-pulse' : ''}`} />
                  Supprimer
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Dialog de confirmation de suppression */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-red-600">⚠️ Suppression définitive</AlertDialogTitle>
            <div className="space-y-3 text-sm text-muted-foreground">
              <p className="font-semibold text-gray-900">
                Vous êtes sur le point de supprimer définitivement le professeur <span className="text-red-600">{profToDelete?.nom}</span>.
              </p>
              <p>
                Cette action est <strong className="text-red-600">IRRÉVERSIBLE</strong> et supprimera :
              </p>
              <ul className="list-disc list-inside space-y-1 ml-2">
                <li>Toutes les affectations de classes</li>
                <li>Toutes les sessions de cours</li>
                <li>Le compte utilisateur associé (si aucun autre rôle)</li>
                <li>Toutes les données liées au professeur</li>
              </ul>
              <p className="font-semibold text-red-600">
                Êtes-vous absolument certain de vouloir continuer ?
              </p>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-red-600 hover:bg-red-700"
            >
              Oui, supprimer définitivement
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
