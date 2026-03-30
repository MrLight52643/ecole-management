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
import { Phone, Mail, Search } from 'lucide-react';

type ParentVolontaire = {
  inscription_id: string;
  eleve_id: string;
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  nombre_prises_en_charge: number;
};

type PriseEnChargeActive = {
  parent_eleve_id: string | null;
  eleve_nom: string;
  eleve_prenom: string;
  statut: string;
};

type Props = {
  parentsDisponibles: ParentVolontaire[];
  prisesEnChargeActives: PriseEnChargeActive[];
};

export function ParentsVolontairesTable({ parentsDisponibles, prisesEnChargeActives }: Props) {
  const [recherche, setRecherche] = useState('');

  const parentsFiltres = parentsDisponibles.filter((parent) => {
    if (!recherche) return true;
    const searchLower = recherche.toLowerCase();
    const nomComplet = `${parent.prenom} ${parent.nom}`.toLowerCase();
    return nomComplet.includes(searchLower);
  });

  const getElevesPrisEnCharge = (parentEleveId: string) => {
    return prisesEnChargeActives.filter(
      (pc) => pc.parent_eleve_id === parentEleveId && pc.statut === 'accepte'
    );
  };

  return (
    <div className="space-y-4">
      {/* Recherche */}
      <div className="flex items-center gap-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4">
        <Search className="h-4 w-4 text-gray-400" />
        <input
          type="text"
          placeholder="Rechercher un parent..."
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          className="w-full bg-transparent text-gray-900 dark:text-white text-sm focus:outline-none placeholder:text-gray-500 dark:placeholder:text-gray-400"
        />
      </div>

      {/* Table */}
      <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Parent (tuteur)</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Prises en charge actives</TableHead>
              <TableHead>Élève(s) pris en charge</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {parentsFiltres.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-gray-500 dark:text-gray-400">
                  Aucun parent volontaire trouvé
                </TableCell>
              </TableRow>
            ) : (
              parentsFiltres.map((parent) => {
                const elevesPrisEnCharge = getElevesPrisEnCharge(parent.eleve_id);
                return (
                  <TableRow key={parent.inscription_id}>
                    <TableCell className="font-medium">
                      {parent.prenom} {parent.nom}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1 text-sm">
                        {parent.telephone && (
                          <span className="flex items-center gap-1 text-gray-600 dark:text-gray-400">
                            <Phone className="h-3 w-3" />
                            {parent.telephone}
                          </span>
                        )}
                        {parent.email && (
                          <span className="flex items-center gap-1 text-gray-600 dark:text-gray-400">
                            <Mail className="h-3 w-3" />
                            {parent.email}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          parent.nombre_prises_en_charge > 0
                            ? 'border-green-300 dark:border-green-700 bg-green-50 dark:bg-green-950 text-green-700 dark:text-green-300'
                            : 'border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300'
                        }
                      >
                        {parent.nombre_prises_en_charge}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {elevesPrisEnCharge.length > 0 ? (
                        <div className="flex flex-col gap-1">
                          {elevesPrisEnCharge.map((eleve, idx) => (
                            <span key={idx} className="text-sm">
                              {eleve.eleve_prenom} {eleve.eleve_nom}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-sm text-gray-400 dark:text-gray-500">Aucun</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
