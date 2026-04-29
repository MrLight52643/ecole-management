'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { UserX, RotateCcw, Eye, Trash2, Loader2 } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { getProxiedImageUrl } from '@/lib/utils/image';
import { reactiverMultipleEleves, deleteElevePermanently, deleteMultipleElevesPermanently } from '@/lib/actions/eleves'; // Import added
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import type { Tables } from '@/types/database.types';
import { WhatsAppButton } from '@/components/ui/whatsapp-button';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ReactiverTousButton } from './reactiver-tous-button';
import { Badge } from '@/components/ui/badge';

type Eleve = Tables<'eleves'> & {
  classe?: { id: string; nom: string; niveau: string | null; } | null;
};

interface ElevesDesactivesSectionProps {
  elevesDesactives: Eleve[];
}

export function ElevesDesactivesSection({ elevesDesactives }: ElevesDesactivesSectionProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [reactivateDialogOpen, setReactivateDialogOpen] = useState(false);
  const [deleteSelectionDialogOpen, setDeleteSelectionDialogOpen] = useState(false); // New state
  const [eleveToDelete, setEleveToDelete] = useState<{ id: string; nom: string } | null>(null);

  const selectedRowCount = Object.keys(rowSelection).length;

  const handleReactiverSelection = () => {
    const idsToReactivate = Object.keys(rowSelection);
    startTransition(async () => {
      const result = await reactiverMultipleEleves(idsToReactivate);
      if (result.success) {
        toast.success(result.message || `${idsToReactivate.length} élève(s) réactivé(s) avec succès.`);
        setRowSelection({});
      } else {
        toast.error(result.error || "Une erreur est survenue lors de la réactivation.");
      }
      setReactivateDialogOpen(false);
    });
  };
  
  const handleDeleteSelection = () => {
    const idsToDelete = Object.keys(rowSelection);
    startTransition(async () => {
      const result = await deleteMultipleElevesPermanently(idsToDelete);
      if (result.success) {
        toast.success(result.message || `${idsToDelete.length} élève(s) supprimé(s) définitivement.`);
        setRowSelection({});
      } else {
        toast.error(result.error || "Une erreur est survenue lors de la suppression.");
      }
      setDeleteSelectionDialogOpen(false);
    });
  };

  const handleDeleteClick = (eleve: { id: string; prenom: string; nom: string; }) => {
    setEleveToDelete({ id: eleve.id, nom: `${eleve.prenom} ${eleve.nom}` });
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (!eleveToDelete) return;

    startTransition(async () => {
      const result = await deleteElevePermanently(eleveToDelete.id);
      if (result.success) {
        toast.success(`L'élève ${eleveToDelete.nom} a été supprimé définitivement.`);
        setRowSelection((prev) => {
          const newSelection = { ...prev };
          delete newSelection[eleveToDelete.id];
          return newSelection;
        });
      } else {
        toast.error(result.error || 'Impossible de supprimer l\'élève.');
      }
      setEleveToDelete(null);
      setDeleteDialogOpen(false);
    });
  };

  if (elevesDesactives.length === 0) {
    return (
        <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
        <div className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-6 py-4">
          <div className="flex items-center gap-3">
            <UserX className="h-5 w-5 text-red-600 dark:text-red-400" />
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
              Élèves désactivés
            </h2>
          </div>
        </div>
        <div className="p-12 text-center">
          <UserX className="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500" />
          <h3 className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">
            Aucun élève désactivé
          </h3>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            Les élèves désactivés apparaîtront ici
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
      {/* Header */}
      <div className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <UserX className="h-5 w-5 text-red-600 dark:text-red-400" />
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
              Élèves désactivés ({elevesDesactives.length})
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {selectedRowCount > 0 && (
              <>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => setReactivateDialogOpen(true)}
                  className="bg-green-600 hover:bg-green-700 text-white"
                  disabled={isPending}
                >
                  <RotateCcw className="mr-2 h-4 w-4" />
                  Réactiver ({selectedRowCount})
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setDeleteSelectionDialogOpen(true)}
                  disabled={isPending}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Supprimer ({selectedRowCount})
                </Button>
              </>
            )}
            <ReactiverTousButton totalElevesInactifs={elevesDesactives.length} />
          </div>
        </div>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
          Ces élèves sont désactivés. Vous pouvez les réactiver ou supprimer individuellement ou en masse.
        </p>
      </div>

      {/* Tableau des élèves désactivés */}
      <div className="p-2">
        <div className="rounded-xl border border-[#e5e7eb] overflow-hidden bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>
                  <Checkbox
                    checked={selectedRowCount > 0 && selectedRowCount === elevesDesactives.length}
                    onCheckedChange={(value) => {
                      const newSelection: Record<string, boolean> = {};
                      if (value) {
                        elevesDesactives.forEach((row) => { newSelection[row.id] = true; });
                      }
                      setRowSelection(newSelection);
                    }}
                    aria-label="Select all"
                  />
                </TableHead>
                <TableHead>Élève</TableHead>
                <TableHead>Classe</TableHead>
                <TableHead>Tuteur</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {elevesDesactives.map((eleve) => (
                <TableRow key={eleve.id} data-state={rowSelection[eleve.id] && 'selected'}>
                  <TableCell>
                    <Checkbox
                      checked={rowSelection[eleve.id] || false}
                      onCheckedChange={(value) => {
                        const newSelection = { ...rowSelection };
                        if (value) { newSelection[eleve.id] = true; } 
                        else { delete newSelection[eleve.id]; }
                        setRowSelection(newSelection);
                      }}
                      aria-label="Select row"
                    />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="relative h-10 w-10 rounded-full overflow-hidden bg-gray-200 dark:bg-gray-700 ring-2 ring-red-200 dark:ring-red-800">
                         {eleve.photo_url ? ( <Image src={getProxiedImageUrl(eleve.photo_url)} alt={`${eleve.prenom} ${eleve.nom}`} fill className="object-cover grayscale" />)
                         : (<div className="flex h-full w-full items-center justify-center text-gray-400 dark:text-gray-500">{eleve.prenom?.[0]}{eleve.nom?.[0]}</div>)}
                      </div>
                      <div>
                        <div className="font-semibold">{eleve.prenom} {eleve.nom}</div>
                        {eleve.date_naissance && (
                            <div className="text-xs text-muted-foreground">
                            Né(e) le {new Date(eleve.date_naissance).toLocaleDateString('fr-FR')}
                            </div>
                        )}
                        <Badge variant="secondary" className="mt-1 bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300">Inactif</Badge>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{eleve.classe?.nom || <span className="text-muted-foreground">N/A</span>}</TableCell>
                  <TableCell>
                    <div className="mb-2">{eleve.prenom_tuteur} {eleve.nom_tuteur}</div>
                    <div className="flex flex-col gap-2">
                      {eleve.telephone_tuteur && (
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-blue-600 text-xs">Papa:</span>
                          <span className="text-xs font-mono">{eleve.telephone_tuteur}</span>
                          <WhatsAppButton
                            phoneNumber={eleve.telephone_tuteur}
                            message={`السلام عليكم ورحمة الله وبركاته ${eleve.prenom_tuteur} ${eleve.nom_tuteur},\n\nNous vous contactons concernant ${eleve.prenom} ${eleve.nom}.\n\nCordialement,\nMosquée Omar`}
                            variant="ghost"
                            size="sm"
                            showText={false}
                            className="h-6 w-6 p-0"
                          />
                        </div>
                      )}
                      {eleve.telephone_maman && (
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-pink-600 text-xs">Maman:</span>
                          <span className="text-xs font-mono">{eleve.telephone_maman}</span>
                          <WhatsAppButton
                            phoneNumber={eleve.telephone_maman}
                            message={`السلام عليكم ورحمة الله وبركاته ${eleve.prenom_tuteur} ${eleve.nom_tuteur},\n\nNous vous contactons concernant ${eleve.prenom} ${eleve.nom}.\n\nCordialement,\nMosquée Omar`}
                            variant="ghost"
                            size="sm"
                            showText={false}
                            className="h-6 w-6 p-0"
                          />
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                       <Link href={`/admin/eleves/${eleve.id}`}><Button variant="outline" size="icon"><Eye className="h-4 w-4" /></Button></Link>
                       <Button variant="destructive" size="icon" onClick={() => handleDeleteClick(eleve)} disabled={isPending}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Dialog de confirmation de réactivation */}
      <AlertDialog open={reactivateDialogOpen} onOpenChange={setReactivateDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Réactiver la sélection ?</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir réactiver {selectedRowCount} élève(s) ? Ils seront à nouveau visibles dans la liste des élèves actifs.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={handleReactiverSelection} disabled={isPending} className="bg-green-600 hover:bg-green-700">
              {isPending ? 'Réactivation...' : 'Confirmer'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      {/* Dialog de confirmation de suppression de sélection */}
      <AlertDialog open={deleteSelectionDialogOpen} onOpenChange={setDeleteSelectionDialogOpen}>
        <AlertDialogContent>
           <AlertDialogHeader>
            <AlertDialogTitle className="text-red-600">⚠️ Suppression définitive de la sélection</AlertDialogTitle>
            <AlertDialogDescription>
                Vous êtes sur le point de supprimer définitivement <span className="font-bold text-red-600">{selectedRowCount} élève(s)</span>.
                Cette action est irréversible. Êtes-vous certain de vouloir continuer ?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteSelection} disabled={isPending} className="bg-red-600 hover:bg-red-700">
              {isPending ? 'Suppression...' : 'Oui, supprimer la sélection'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog de confirmation de suppression individuelle */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
           <AlertDialogHeader>
            <AlertDialogTitle className="text-red-600 dark:text-red-400">⚠️ Suppression définitive</AlertDialogTitle>
            <div className="space-y-3 text-sm text-muted-foreground">
              <p className="font-semibold text-gray-900 dark:text-white">
                Vous êtes sur le point de supprimer définitivement l'élève <span className="text-red-600 dark:text-red-400">{eleveToDelete?.nom}</span>.
              </p>
              <p className="font-semibold text-red-600 dark:text-red-400">
                Êtes-vous absolument certain de vouloir continuer ? Cette action est irréversible.
              </p>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} disabled={isPending} className="bg-red-600 hover:bg-red-700">
              {isPending ? 'Suppression...' : 'Oui, supprimer définitivement'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}