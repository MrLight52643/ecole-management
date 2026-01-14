'use client';

import { useState } from 'react';
import Link from 'next/link';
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
import { Eye, ArchiveRestore } from 'lucide-react';
import { desarchiverEleve } from '@/lib/actions/eleves';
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

type Eleve = {
  id: string;
  nom: string;
  prenom: string;
  date_naissance: string;
  sexe: string;
  formule_inscription: string;
  classe_id: string | null;
  classe?: { nom: string; niveau: string | null } | null;
  date_inscription: string | null;
};

type Props = {
  eleves: Eleve[];
};

export function ArchivesTable({ eleves }: Props) {
  const router = useRouter();
  const [recherche, setRecherche] = useState('');
  const [eleveADesarchiver, setEleveADesarchiver] = useState<{ id: string; nom: string } | null>(null);
  const [loading, setLoading] = useState(false);

  // Filtrage
  const elevesFiltres = eleves.filter((eleve) => {
    if (recherche) {
      const searchLower = recherche.toLowerCase();
      const nomComplet = `${eleve.prenom} ${eleve.nom}`.toLowerCase();
      if (!nomComplet.includes(searchLower)) {
        return false;
      }
    }
    return true;
  });

  const handleDesarchiver = async () => {
    if (!eleveADesarchiver) return;

    setLoading(true);
    try {
      const result = await desarchiverEleve(eleveADesarchiver.id);
      if (result.success) {
        toast.success(`${eleveADesarchiver.nom} a été désarchivé avec succès`);
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur lors du désarchivage');
      }
    } catch (error) {
      toast.error('Erreur lors du désarchivage');
    } finally {
      setLoading(false);
      setEleveADesarchiver(null);
    }
  };

  const getAge = (dateNaissance: string) => {
    const birthDate = new Date(dateNaissance);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  return (
    <div className="space-y-4">
      {/* Barre de recherche */}
      <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4">
        <input
          type="text"
          placeholder="Rechercher un élève..."
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          className="w-full rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder:text-gray-500 dark:placeholder:text-gray-400"
        />
      </div>

      {/* Table */}
      <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nom complet</TableHead>
              <TableHead>Âge</TableHead>
              <TableHead>Sexe</TableHead>
              <TableHead>Classe</TableHead>
              <TableHead>Formule</TableHead>
              <TableHead>Date d'inscription</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {elevesFiltres.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-gray-500 dark:text-gray-400">
                  {recherche ? 'Aucun élève trouvé' : 'Aucun élève archivé'}
                </TableCell>
              </TableRow>
            ) : (
              elevesFiltres.map((eleve) => (
                <TableRow key={eleve.id}>
                  <TableCell className="font-medium">
                    {eleve.prenom} {eleve.nom}
                  </TableCell>
                  <TableCell>{getAge(eleve.date_naissance)} ans</TableCell>
                  <TableCell>
                    <Badge variant="outline">{eleve.sexe === 'M' ? 'Garçon' : 'Fille'}</Badge>
                  </TableCell>
                  <TableCell>
                    {eleve.classe?.nom || (
                      <span className="text-sm text-gray-400 dark:text-gray-500">Non affecté</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="text-sm">{eleve.formule_inscription}</span>
                  </TableCell>
                  <TableCell>
                    {eleve.date_inscription ? (
                      format(new Date(eleve.date_inscription), 'dd MMM yyyy', { locale: fr })
                    ) : (
                      <span className="text-sm text-gray-400 dark:text-gray-500">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Link href={`/admin/eleves/${eleve.id}`}>
                        <Button variant="ghost" size="sm">
                          <Eye className="h-4 w-4" />
                        </Button>
                      </Link>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setEleveADesarchiver({
                            id: eleve.id,
                            nom: `${eleve.prenom} ${eleve.nom}`,
                          })
                        }
                      >
                        <ArchiveRestore className="h-4 w-4 text-green-600" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Dialog de confirmation */}
      <AlertDialog open={!!eleveADesarchiver} onOpenChange={(open) => !open && setEleveADesarchiver(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Désarchiver cet élève</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir désarchiver {eleveADesarchiver?.nom} ? L'élève sera à nouveau
              marqué comme actif et réapparaîtra dans les listes.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={handleDesarchiver} disabled={loading}>
              {loading ? 'Désarchivage...' : 'Désarchiver'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
