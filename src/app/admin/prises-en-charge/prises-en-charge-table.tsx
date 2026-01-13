'use client';

import { useState } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { X, CheckCircle, Clock, Eye } from 'lucide-react';
import { terminerPriseEnCharge } from '@/lib/actions/prises-en-charge';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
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
import type { Tables } from '@/types/database.types';

type PriseEnCharge = Tables<'prises_en_charge'>;
type Eleve = Tables<'eleves'>;

type PriseEnChargeAvecDetails = PriseEnCharge & {
  eleve: Pick<Eleve, 'id' | 'nom' | 'prenom' | 'date_naissance' | 'formule_inscription' | 'classe_id'> & {
    classe: { nom: string; niveau: string | null } | null;
  };
  parent_eleve?: Pick<Eleve, 'id' | 'nom' | 'prenom'> | null;
};

type Props = {
  prisesEnCharge: PriseEnChargeAvecDetails[];
};

export function PrisesEnChargeTable({ prisesEnCharge }: Props) {
  const router = useRouter();
  const [filtreStatut, setFiltreStatut] = useState<string>('tous');
  const [recherche, setRecherche] = useState('');
  const [priseEnChargeATerminer, setPriseEnChargeATerminer] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Filtrage
  const prisesFiltrees = prisesEnCharge.filter((pc) => {
    // Filtre par statut
    if (filtreStatut !== 'tous' && pc.statut !== filtreStatut) {
      return false;
    }

    // Recherche par nom élève
    if (recherche) {
      const searchLower = recherche.toLowerCase();
      const nomComplet = `${pc.eleve.prenom} ${pc.eleve.nom}`.toLowerCase();
      if (!nomComplet.includes(searchLower)) {
        return false;
      }
    }

    return true;
  });

  const handleTerminer = async () => {
    if (!priseEnChargeATerminer) return;

    setLoading(true);
    try {
      const result = await terminerPriseEnCharge(priseEnChargeATerminer);
      if (result.success) {
        toast.success('Prise en charge supprimée avec succès');
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur lors de la suppression de la prise en charge');
      }
    } catch (error) {
      toast.error('Erreur lors de la suppression de la prise en charge');
    } finally {
      setLoading(false);
      setPriseEnChargeATerminer(null);
    }
  };

  const getStatutBadge = (statut: string) => {
    switch (statut) {
      case 'en_attente':
        return <Badge variant="outline" className="border-orange-300 dark:border-orange-700 bg-orange-50 dark:bg-orange-950 text-orange-700 dark:text-orange-300">En attente</Badge>;
      case 'accepte':
        return <Badge variant="outline" className="border-green-300 dark:border-green-700 bg-green-50 dark:bg-green-950 text-green-700 dark:text-green-300">Prise en charge</Badge>;
      case 'termine':
        return <Badge variant="outline" className="border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300">Terminée</Badge>;
      default:
        return <Badge variant="outline">{statut}</Badge>;
    }
  };

  return (
    <div className="space-y-4">
      {/* Filtres */}
      <div className="flex flex-col gap-4 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 sm:flex-row">
        <div className="flex-1">
          <input
            type="text"
            placeholder="Rechercher un élève..."
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            className="w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder:text-gray-500 dark:placeholder:text-gray-400"
          />
        </div>
        <div className="flex gap-2">
          <Button
            variant={filtreStatut === 'tous' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFiltreStatut('tous')}
          >
            Tous
          </Button>
          <Button
            variant={filtreStatut === 'accepte' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFiltreStatut('accepte')}
          >
            Actives
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Élève</TableHead>
              <TableHead>Classe</TableHead>
              <TableHead>Formule</TableHead>
              <TableHead>Parent volontaire</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead>Date demande</TableHead>
              <TableHead>Date réponse</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {prisesFiltrees.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-gray-500 dark:text-gray-400">
                  Aucune prise en charge trouvée
                </TableCell>
              </TableRow>
            ) : (
              prisesFiltrees.map((pc) => (
                <TableRow key={pc.id}>
                  <TableCell className="font-medium">
                    {pc.eleve.prenom} {pc.eleve.nom}
                  </TableCell>
                  <TableCell>
                    {pc.eleve.classe?.nom || (
                      <span className="text-sm text-gray-400 dark:text-gray-500">Non affecté</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="text-sm">{pc.eleve.formule_inscription}</span>
                  </TableCell>
                  <TableCell>
                    {pc.parent_eleve ? (
                      <span className="text-sm font-medium">
                        Parent de {pc.parent_eleve.prenom} {pc.parent_eleve.nom}
                      </span>
                    ) : (
                      <span className="text-sm text-gray-400 dark:text-gray-500">Non spécifié</span>
                    )}
                  </TableCell>
                  <TableCell>{getStatutBadge(pc.statut)}</TableCell>
                  <TableCell>
                    {format(new Date(pc.date_demande), 'dd MMM yyyy', { locale: fr })}
                  </TableCell>
                  <TableCell>
                    {pc.date_reponse ? (
                      format(new Date(pc.date_reponse), 'dd MMM yyyy', { locale: fr })
                    ) : (
                      <span className="text-sm text-gray-400 dark:text-gray-500">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => router.push(`/admin/eleves/${pc.eleve_id}`)}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      {pc.statut === 'accepte' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setPriseEnChargeATerminer(pc.id)}
                        >
                          <X className="h-4 w-4 text-red-600" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Dialog de confirmation */}
      <AlertDialog open={!!priseEnChargeATerminer} onOpenChange={(open) => !open && setPriseEnChargeATerminer(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer la prise en charge</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir supprimer cette prise en charge ? L'élève sera remis dans la liste des élèves à assigner. Cette action ne peut pas être annulée.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={handleTerminer} disabled={loading}>
              {loading ? 'Suppression...' : 'Supprimer'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
