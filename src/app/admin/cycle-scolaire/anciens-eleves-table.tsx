'use client';

import { useState } from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Search, RotateCcw } from 'lucide-react';
import { reactiverAncienEleve } from '@/lib/actions/cycle-scolaire';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

type EleveAvecClasse = {
  id: string;
  nom: string;
  prenom: string;
  formule_inscription: string;
  date_changement_statut: string | null;
  classe?: { nom: string } | null;
};

type Props = {
  anciens: EleveAvecClasse[];
};

export function AnciensElevesTable({ anciens }: Props) {
  const router = useRouter();
  const [recherche, setRecherche] = useState('');
  const [loadingIds, setLoadingIds] = useState<Set<string>>(new Set());

  const handleReactiver = async (eleveId: string, nom: string, prenom: string) => {
    if (!confirm(`Voulez-vous réactiver ${prenom} ${nom} ?`)) return;

    setLoadingIds(prev => new Set(prev).add(eleveId));
    try {
      const result = await reactiverAncienEleve(eleveId, `Réactivation manuelle par admin`);
      if (result.success) {
        toast.success(`${prenom} ${nom} a été réactivé avec succès`);
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur lors de la réactivation');
      }
    } finally {
      setLoadingIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(eleveId);
        return newSet;
      });
    }
  };

  const anciensFiltres = anciens.filter(a => {
    if (!recherche) return true;
    const search = recherche.toLowerCase();
    return `${a.prenom} ${a.nom}`.toLowerCase().includes(search);
  });

  if (anciens.length === 0) {
    return (
      <div className="rounded-lg border p-8 text-center text-gray-500">
        Aucun ancien élève
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Search className="h-4 w-4 text-gray-400" />
        <Input
          placeholder="Rechercher un ancien élève..."
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
        />
      </div>

      <div className="rounded-xl border border-[#e5e7eb] overflow-hidden bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Élève</TableHead>
              <TableHead>Dernière classe</TableHead>
              <TableHead>Formule</TableHead>
              <TableHead>Date archivage</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {anciensFiltres.map((ancien) => (
              <TableRow key={ancien.id}>
                <TableCell className="font-medium">
                  {ancien.prenom} {ancien.nom}
                </TableCell>
                <TableCell>{ancien.classe?.nom || '-'}</TableCell>
                <TableCell><span className="text-sm">{ancien.formule_inscription}</span></TableCell>
                <TableCell>
                  {ancien.date_changement_statut
                    ? format(new Date(ancien.date_changement_statut), 'dd MMM yyyy', { locale: fr })
                    : '-'}
                </TableCell>
                <TableCell>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleReactiver(ancien.id, ancien.nom, ancien.prenom)}
                    disabled={loadingIds.has(ancien.id)}
                  >
                    <RotateCcw className="mr-2 h-4 w-4" />
                    Réactiver
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
