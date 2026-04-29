'use client';

import { useState } from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Search, CheckCircle, XCircle } from 'lucide-react';
import { marquerReinscription } from '@/lib/actions/cycle-scolaire';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

type EleveAvecClasse = {
  id: string;
  nom: string;
  prenom: string;
  formule_inscription: string;
  reinscrit_annee_suivante: boolean;
  classe?: { nom: string } | null;
};

type Props = {
  eleves: EleveAvecClasse[];
  periodeReinscription: boolean;
};

export function ElevesReincriptionTable({ eleves, periodeReinscription }: Props) {
  const router = useRouter();
  const [recherche, setRecherche] = useState('');
  const [loadingIds, setLoadingIds] = useState<Set<string>>(new Set());

  const handleToggle = async (eleveId: string, newValue: boolean) => {
    setLoadingIds(prev => new Set(prev).add(eleveId));
    try {
      const result = await marquerReinscription(eleveId, newValue);
      if (result.success) {
        toast.success(newValue ? 'Élève marqué comme réinscrit' : 'Réinscription annulée');
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur');
      }
    } finally {
      setLoadingIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(eleveId);
        return newSet;
      });
    }
  };

  const elevesFiltres = eleves.filter(e => {
    if (!recherche) return true;
    const search = recherche.toLowerCase();
    return `${e.prenom} ${e.nom}`.toLowerCase().includes(search);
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

      <div className="rounded-xl border border-[#e5e7eb] overflow-hidden bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Élève</TableHead>
              <TableHead>Classe</TableHead>
              <TableHead>Formule</TableHead>
              <TableHead>Statut réinscription</TableHead>
              <TableHead>Réinscrit</TableHead>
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
                  {eleve.reinscrit_annee_suivante ? (
                    <Badge variant="outline" className="border-green-300 bg-green-50 text-green-700">
                      <CheckCircle className="mr-1 h-3 w-3" />
                      Réinscrit
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="border-orange-300 bg-orange-50 text-orange-700">
                      <XCircle className="mr-1 h-3 w-3" />
                      Non réinscrit
                    </Badge>
                  )}
                </TableCell>
                <TableCell>
                  <Switch
                    checked={eleve.reinscrit_annee_suivante}
                    onCheckedChange={(checked) => handleToggle(eleve.id, checked)}
                    disabled={!periodeReinscription || loadingIds.has(eleve.id)}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
