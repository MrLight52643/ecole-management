'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Mail, Phone } from 'lucide-react';
import type { Tables } from '@/types/database.types';
import { EditProfesseurButton } from './edit-professeur-button';
import { DeleteProfesseurButton } from './delete-professeur-button';

type Professeur = Tables<'professeurs'>;

interface ProfesseursTableProps {
  professeurs: Professeur[];
}

export function ProfesseursTable({ professeurs }: ProfesseursTableProps) {
  const [searchQuery, setSearchQuery] = useState('');

  // Filtrer les professeurs selon la recherche
  const filteredProfesseurs = professeurs.filter((prof) => {
    const query = searchQuery.toLowerCase();
    return (
      prof.nom.toLowerCase().includes(query) ||
      prof.prenom.toLowerCase().includes(query) ||
      prof.email.toLowerCase().includes(query) ||
      (prof.telephone && prof.telephone.toLowerCase().includes(query))
    );
  });

  return (
    <div className="space-y-4">
      {/* Barre de recherche */}
      <div className="flex items-center gap-4">
        <Input
          placeholder="Rechercher un professeur..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="max-w-sm"
        />
        <div className="text-sm text-muted-foreground">
          {filteredProfesseurs.length} résultat{filteredProfesseurs.length > 1 ? 's' : ''}
        </div>
      </div>

      {/* Tableau */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nom & Prénom</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Téléphone</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredProfesseurs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                  {searchQuery ? 'Aucun professeur trouvé' : 'Aucun professeur enregistré'}
                </TableCell>
              </TableRow>
            ) : (
              filteredProfesseurs.map((prof) => (
                <TableRow key={prof.id}>
                  <TableCell className="font-medium">
                    <div className="font-semibold">
                      {prof.prenom} {prof.nom}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2 text-sm">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      <a
                        href={`mailto:${prof.email}`}
                        className="hover:underline text-blue-600"
                      >
                        {prof.email}
                      </a>
                    </div>
                  </TableCell>
                  <TableCell>
                    {prof.telephone ? (
                      <div className="flex items-center gap-2 text-sm font-mono">
                        <Phone className="h-4 w-4 text-muted-foreground" />
                        {prof.telephone}
                      </div>
                    ) : (
                      <span className="text-muted-foreground text-sm">Non renseigné</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={prof.actif ? 'default' : 'secondary'}>
                      {prof.actif ? 'Actif' : 'Inactif'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <EditProfesseurButton professeur={prof} />
                      <DeleteProfesseurButton professeurId={prof.id} professeurNom={`${prof.prenom} ${prof.nom}`} />
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
