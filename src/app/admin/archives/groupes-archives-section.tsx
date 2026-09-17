'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { BookOpen, RotateCcw, Trash2, Users } from 'lucide-react';
import { reactiverGroupe, supprimerGroupe, type GroupeAvecDetails } from '@/lib/actions/groupes';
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

interface GroupesArchivesSectionProps {
  groupesArchives: GroupeAvecDetails[];
}

export function GroupesArchivesSection({ groupesArchives }: GroupesArchivesSectionProps) {
  const { toast } = useToast();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [reactivatingId, setReactivatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [groupeToDelete, setGroupeToDelete] = useState<{ id: string; nom: string } | null>(null);

  const handleReactiver = (groupeId: string, nom: string) => {
    if (!confirm(`Voulez-vous réactiver le groupe ${nom} ? Les élèves devront être réaffectés manuellement.`)) {
      return;
    }

    setReactivatingId(groupeId);
    startTransition(async () => {
      const result = await reactiverGroupe(groupeId);

      if (result.success) {
        toast({
          title: 'Groupe réactivé',
          description: `Le groupe "${nom}" est de nouveau actif.`,
        });
        router.refresh();
      } else {
        toast({
          title: 'Erreur',
          description: result.error || 'Impossible de réactiver le groupe',
          variant: 'destructive',
        });
      }
      setReactivatingId(null);
    });
  };

  const handleDeleteClick = (groupeId: string, nom: string) => {
    setGroupeToDelete({ id: groupeId, nom });
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (!groupeToDelete) return;

    setDeletingId(groupeToDelete.id);
    setDeleteDialogOpen(false);

    startTransition(async () => {
      const result = await supprimerGroupe(groupeToDelete.id);

      if (result.success) {
        toast({
          title: 'Groupe supprimé',
          description: `Le groupe "${groupeToDelete.nom}" a été supprimé définitivement.`,
        });
        router.refresh();
      } else {
        toast({
          title: 'Erreur',
          description: result.error || 'Impossible de supprimer le groupe',
          variant: 'destructive',
        });
      }
      setDeletingId(null);
      setGroupeToDelete(null);
    });
  };

  if (groupesArchives.length === 0) {
    return null; // Ne rien afficher si aucun groupe archivé
  }

  return (
    <div className="rounded-xl border border-border overflow-hidden bg-card">
      {/* Header */}
      <div className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BookOpen className="h-5 w-5 text-orange-600 dark:text-orange-400" />
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
              Groupes archivés
            </h2>
          </div>
          <span className="rounded-full bg-orange-100 dark:bg-orange-950 px-3 py-1 text-sm font-medium text-orange-700 dark:text-orange-300">
            {groupesArchives.length} groupe{groupesArchives.length > 1 ? 's' : ''}
          </span>
        </div>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
          Ces groupes sont archivés et n&apos;apparaissent plus côté professeur. Vous pouvez les réactiver ou les supprimer définitivement.
        </p>
      </div>

      {/* Liste des groupes */}
      <div className="divide-y divide-gray-200 dark:divide-gray-700">
        {groupesArchives.map((groupe) => {
          const isReactivating = reactivatingId === groupe.id;
          const isDeleting = deletingId === groupe.id;

          return (
            <div
              key={groupe.id}
              className="flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-gray-900 dark:text-white">{groupe.nom}</p>
                  {groupe.niveau && (
                    <span className="rounded-full bg-gray-100 dark:bg-gray-800 px-2 py-0.5 text-xs font-medium text-gray-700 dark:text-gray-300">
                      {groupe.niveau}
                    </span>
                  )}
                  <span className="rounded-full bg-orange-100 dark:bg-orange-950 px-2 py-0.5 text-xs font-medium text-orange-700 dark:text-orange-300">
                    Archivé
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-sm text-gray-600 dark:text-gray-400">
                  {groupe.horaire_debut && groupe.horaire_fin && (
                    <span>
                      {groupe.horaire_debut} - {groupe.horaire_fin}
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <Users className="h-3 w-3" />
                    {groupe.total_eleves} élève{groupe.total_eleves > 1 ? 's' : ''}
                  </span>
                  {groupe.professeurs.length > 0 && (
                    <span className="text-blue-600 dark:text-blue-400">
                      Profs affectés : {groupe.professeurs.map((p) => `${p.prenom} ${p.nom}`).join(', ')}
                    </span>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => handleReactiver(groupe.id, groupe.nom)}
                  disabled={isPending}
                  className="bg-green-600 hover:bg-green-700"
                >
                  <RotateCcw className={`h-4 w-4 mr-1 ${isReactivating ? 'animate-spin' : ''}`} />
                  Réactiver
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => handleDeleteClick(groupe.id, groupe.nom)}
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
            <AlertDialogTitle className="text-red-600 dark:text-red-400">⚠️ Suppression définitive</AlertDialogTitle>
            <div className="space-y-3 text-sm text-muted-foreground">
              <p className="font-semibold text-gray-900 dark:text-white">
                Vous êtes sur le point de supprimer définitivement le groupe <span className="text-red-600 dark:text-red-400">{groupeToDelete?.nom}</span>.
              </p>
              <p>
                Cette action est <strong className="text-red-600 dark:text-red-400">IRRÉVERSIBLE</strong> et supprimera :
              </p>
              <ul className="list-disc list-inside space-y-1 ml-2">
                <li>Le groupe et ses affectations de professeurs</li>
                <li>Les présences, devoirs et évaluations rattachés au groupe</li>
                <li>Le rattachement des élèves à ce groupe</li>
              </ul>
              <p className="font-semibold text-red-600 dark:text-red-400">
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
