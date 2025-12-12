'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { UserX, RotateCcw, Eye, Trash2 } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { getProxiedImageUrl } from '@/lib/utils/image';
import { desarchiverEleve, deleteElevePermanently } from '@/lib/actions/eleves';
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

type Eleve = Tables<'eleves'> & {
  classe?: {
    id: string;
    nom: string;
    niveau: string | null;
  } | null;
};

interface ElevesDesactivesSectionProps {
  elevesDesactives: Eleve[];
}

export function ElevesDesactivesSection({ elevesDesactives }: ElevesDesactivesSectionProps) {
  const { toast } = useToast();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [reactivatingId, setReactivatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [eleveToDelete, setEleveToDelete] = useState<{ id: string; nom: string } | null>(null);

  const handleReactiver = (eleveId: string, prenomNom: string) => {
    if (!confirm(`Voulez-vous réactiver l'élève ${prenomNom} ?`)) {
      return;
    }

    setReactivatingId(eleveId);
    startTransition(async () => {
      const result = await desarchiverEleve(eleveId);

      if (result.success) {
        toast({
          title: 'Élève réactivé',
          description: `${prenomNom} a été réactivé avec succès.`,
        });
        router.refresh();
      } else {
        toast({
          title: 'Erreur',
          description: result.error || 'Impossible de réactiver l\'élève',
          variant: 'destructive',
        });
      }
      setReactivatingId(null);
    });
  };

  const handleDeleteClick = (eleveId: string, prenomNom: string) => {
    setEleveToDelete({ id: eleveId, nom: prenomNom });
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (!eleveToDelete) return;

    setDeletingId(eleveToDelete.id);
    setDeleteDialogOpen(false);

    startTransition(async () => {
      const result = await deleteElevePermanently(eleveToDelete.id);

      if (result.success) {
        toast({
          title: 'Élève supprimé',
          description: `${eleveToDelete.nom} a été supprimé définitivement.`,
        });
        router.refresh();
      } else {
        toast({
          title: 'Erreur',
          description: result.error || 'Impossible de supprimer l\'élève',
          variant: 'destructive',
        });
      }
      setDeletingId(null);
      setEleveToDelete(null);
    });
  };

  if (elevesDesactives.length === 0) {
    return (
      <div className="rounded-lg border bg-white">
        <div className="border-b bg-gray-50 px-6 py-4">
          <div className="flex items-center gap-3">
            <UserX className="h-5 w-5 text-red-600" />
            <h2 className="text-xl font-semibold text-gray-900">
              Élèves désactivés
            </h2>
          </div>
        </div>
        <div className="p-12 text-center">
          <UserX className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-4 text-lg font-semibold text-gray-900">
            Aucun élève désactivé
          </h3>
          <p className="mt-2 text-sm text-gray-600">
            Les élèves désactivés apparaîtront ici
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border bg-white">
      {/* Header */}
      <div className="border-b bg-gray-50 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <UserX className="h-5 w-5 text-red-600" />
            <h2 className="text-xl font-semibold text-gray-900">
              Élèves désactivés
            </h2>
          </div>
          <span className="rounded-full bg-red-100 px-3 py-1 text-sm font-medium text-red-700">
            {elevesDesactives.length} élève{elevesDesactives.length > 1 ? 's' : ''}
          </span>
        </div>
        <p className="mt-2 text-sm text-gray-600">
          Ces élèves sont désactivés et n'apparaissent plus dans les listes actives. Vous pouvez les réactiver à tout moment.
        </p>
      </div>

      {/* Liste des élèves */}
      <div className="divide-y">
        {elevesDesactives.map((eleve) => {
          const prenomNom = `${eleve.prenom} ${eleve.nom}`;
          const isReactivating = reactivatingId === eleve.id;
          const isDeleting = deletingId === eleve.id;

          return (
            <div
              key={eleve.id}
              className="flex items-center justify-between p-6 hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center gap-4">
                {/* Photo */}
                <div className="relative h-12 w-12 rounded-full overflow-hidden bg-gray-200 ring-2 ring-red-200">
                  {eleve.photo_url ? (
                    <Image
                      src={getProxiedImageUrl(eleve.photo_url)}
                      alt={prenomNom}
                      fill
                      className="object-cover grayscale opacity-70"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-gray-400">
                      {eleve.prenom?.[0]}{eleve.nom?.[0]}
                    </div>
                  )}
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
                    {eleve.date_naissance && (
                      <span>
                        Né(e) le{' '}
                        {new Date(eleve.date_naissance).toLocaleDateString('fr-FR')}
                      </span>
                    )}
                    {eleve.classe && (
                      <span className="text-blue-600">
                        Classe: {eleve.classe.nom}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2">
                <Link href={`/admin/eleves/${eleve.id}`}>
                  <Button variant="outline" size="sm">
                    <Eye className="h-4 w-4 mr-1" />
                    Voir
                  </Button>
                </Link>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => handleReactiver(eleve.id, prenomNom)}
                  disabled={isPending}
                  className="bg-green-600 hover:bg-green-700"
                >
                  <RotateCcw className={`h-4 w-4 mr-1 ${isReactivating ? 'animate-spin' : ''}`} />
                  Réactiver
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => handleDeleteClick(eleve.id, prenomNom)}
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
                Vous êtes sur le point de supprimer définitivement l'élève <span className="text-red-600">{eleveToDelete?.nom}</span>.
              </p>
              <p>
                Cette action est <strong className="text-red-600">IRRÉVERSIBLE</strong> et supprimera :
              </p>
              <ul className="list-disc list-inside space-y-1 ml-2">
                <li>Toutes les présences et absences</li>
                <li>Tous les points de comportement</li>
                <li>Toutes les récitations du Coran</li>
                <li>Toutes les punitions</li>
                <li>Toutes les justifications</li>
                <li>Tous les liens avec les parents</li>
                <li>Toutes les prises en charge</li>
                <li>La photo de l'élève</li>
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
