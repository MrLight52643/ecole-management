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
import { UserPlus, AlertCircle } from 'lucide-react';
import { assignerPriseEnCharge } from '@/lib/actions/prises-en-charge';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

type Eleve = {
  id: string;
  nom: string;
  prenom: string;
  date_naissance: string;
  formule_inscription: string;
  classe_id: string | null;
  classe: { nom: string; niveau: string | null } | null;
  a_prise_en_charge_active: boolean;
};

type ParentDisponible = {
  inscription_id: string;
  eleve_id: string;
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  nombre_prises_en_charge: number;
};

type Props = {
  eleves: Eleve[];
  parentsDisponibles: ParentDisponible[];
};

export function ElevesNecessitantPriseEnChargeTable({ eleves, parentsDisponibles }: Props) {
  const router = useRouter();
  const [loadingEleve, setLoadingEleve] = useState<string | null>(null);
  const [selectedParents, setSelectedParents] = useState<Record<string, string>>({});

  const handleAssigner = async (eleveId: string) => {
    const parentEleveId = selectedParents[eleveId];
    if (!parentEleveId) {
      toast.error('Veuillez sélectionner un parent volontaire');
      return;
    }

    setLoadingEleve(eleveId);
    try {
      const result = await assignerPriseEnCharge({
        eleveId,
        parentEleveId,
      });

      if (result.success) {
        toast.success('Prise en charge assignée avec succès');
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur lors de l\'assignation');
      }
    } catch (error) {
      toast.error('Erreur lors de l\'assignation');
    } finally {
      setLoadingEleve(null);
    }
  };

  return (
    <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Élève à prendre en charge</TableHead>
            <TableHead>Date de naissance</TableHead>
            <TableHead>Classe</TableHead>
            <TableHead>Formule</TableHead>
            <TableHead>Statut</TableHead>
            <TableHead>Parent volontaire</TableHead>
            <TableHead>Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {eleves.length === 0 ? (
            <TableRow>
              <TableCell colSpan={7} className="text-center text-gray-500 dark:text-gray-400">
                Aucun élève nécessitant une prise en charge
              </TableCell>
            </TableRow>
          ) : (
            eleves.map((eleve) => (
              <TableRow key={eleve.id}>
                <TableCell className="font-medium">
                  {eleve.prenom} {eleve.nom}
                </TableCell>
                <TableCell>
                  {format(new Date(eleve.date_naissance), 'dd MMM yyyy', { locale: fr })}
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
                  {eleve.a_prise_en_charge_active ? (
                    <Badge variant="outline" className="border-orange-300 dark:border-orange-700 bg-orange-50 dark:bg-orange-950 text-orange-700 dark:text-orange-300">
                      En attente réponse
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300">
                      <AlertCircle className="mr-1 h-3 w-3" />
                      À assigner
                    </Badge>
                  )}
                </TableCell>
                <TableCell>
                  {!eleve.a_prise_en_charge_active && (
                    <Select
                      value={selectedParents[eleve.id] || ''}
                      onValueChange={(value) =>
                        setSelectedParents({ ...selectedParents, [eleve.id]: value })
                      }
                    >
                      <SelectTrigger className="w-56">
                        <SelectValue placeholder="Choisir un parent" />
                      </SelectTrigger>
                      <SelectContent>
                        {parentsDisponibles.length === 0 ? (
                          <div className="p-2 text-center text-sm text-gray-500 dark:text-gray-400">
                            Aucun parent volontaire
                          </div>
                        ) : (
                          parentsDisponibles.map((parent) => (
                            <SelectItem key={parent.eleve_id} value={parent.eleve_id}>
                              {parent.prenom} {parent.nom}
                              {parent.nombre_prises_en_charge > 0 &&
                                ` (${parent.nombre_prises_en_charge})`}
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                  )}
                </TableCell>
                <TableCell>
                  {!eleve.a_prise_en_charge_active && (
                    <Button
                      size="sm"
                      onClick={() => handleAssigner(eleve.id)}
                      disabled={loadingEleve === eleve.id || !selectedParents[eleve.id]}
                    >
                      {loadingEleve === eleve.id ? (
                        'Assignation...'
                      ) : (
                        <>
                          <UserPlus className="mr-1 h-4 w-4" />
                          Assigner
                        </>
                      )}
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
