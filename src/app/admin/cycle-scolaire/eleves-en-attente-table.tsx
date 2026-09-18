'use client';

import { useState } from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import { Search, UserCheck } from 'lucide-react';
import { reinscrireEleve } from '@/lib/actions/cycle-scolaire';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

type EleveEnAttente = {
  id: string;
  nom: string;
  prenom: string;
  formule_inscription: string;
  date_changement_statut: string | null;
  classe?: { nom: string } | null;
};

type Props = {
  eleves: EleveEnAttente[];
};

export function ElevesEnAttenteTable({ eleves }: Props) {
  const router = useRouter();
  const [recherche, setRecherche] = useState('');
  const [eleveAConfirmer, setEleveAConfirmer] = useState<EleveEnAttente | null>(null);
  const [loading, setLoading] = useState(false);

  const handleReinscrire = async () => {
    if (!eleveAConfirmer) return;
    setLoading(true);
    try {
      const result = await reinscrireEleve(eleveAConfirmer.id);
      if (result.success) {
        toast.success(`${eleveAConfirmer.prenom} ${eleveAConfirmer.nom} a été réinscrit(e)`);
        router.refresh();
        setEleveAConfirmer(null);
      } else {
        toast.error(result.error || 'Erreur lors de la réinscription');
      }
    } finally {
      setLoading(false);
    }
  };

  const elevesFiltres = eleves.filter(e => {
    if (!recherche) return true;
    return `${e.prenom} ${e.nom}`.toLowerCase().includes(recherche.toLowerCase());
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Search className="h-4 w-4 text-gray-400" />
        <Input
          placeholder="Rechercher un élève..."
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
        />
      </div>

      <div className="rounded-xl border border-border overflow-hidden bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Élève</TableHead>
              <TableHead>Groupe d&apos;origine</TableHead>
              <TableHead>Formule</TableHead>
              <TableHead>En attente depuis</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {elevesFiltres.map((eleve) => (
              <TableRow key={eleve.id}>
                <TableCell className="font-medium">
                  {eleve.prenom} {eleve.nom}
                </TableCell>
                <TableCell>{eleve.classe?.nom || '-'}</TableCell>
                <TableCell><span className="text-sm">{eleve.formule_inscription}</span></TableCell>
                <TableCell>
                  {eleve.date_changement_statut
                    ? new Date(eleve.date_changement_statut).toLocaleDateString('fr-FR')
                    : '-'}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    size="sm"
                    className="bg-green-600 hover:bg-green-700"
                    onClick={() => setEleveAConfirmer(eleve)}
                  >
                    <UserCheck className="mr-2 h-4 w-4" />
                    Réinscrire
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <AlertDialog
        open={eleveAConfirmer !== null}
        onOpenChange={(open) => !open && setEleveAConfirmer(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Réinscrire l&apos;élève</AlertDialogTitle>
            <AlertDialogDescription>
              {eleveAConfirmer?.prenom} {eleveAConfirmer?.nom} redevient actif(ve) et retrouve son
              groupe d&apos;origine{eleveAConfirmer?.classe?.nom ? ` (${eleveAConfirmer.classe.nom})` : ''}.
              La demande de réinscription correspondante sera validée.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              className="bg-green-600 hover:bg-green-700"
              onClick={(e) => {
                e.preventDefault();
                handleReinscrire();
              }}
              disabled={loading}
            >
              {loading ? 'Réinscription...' : 'Confirmer la réinscription'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
