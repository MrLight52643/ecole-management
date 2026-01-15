'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Mail, Phone, Search } from 'lucide-react';
import type { Tables } from '@/types/database.types';
import { EditProfesseurButton } from './edit-professeur-button';
import { DeleteProfesseurButton } from './delete-professeur-button';

type Professeur = Tables<'professeurs'>;

interface ProfesseursTableProps {
  professeurs: Professeur[];
}

export function ProfesseursTable({ professeurs }: ProfesseursTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statutFilter, setStatutFilter] = useState<string>('all');

  // Filtrer les professeurs selon tous les critères
  const filteredProfesseurs = professeurs.filter((prof) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      prof.nom.toLowerCase().includes(query) ||
      prof.prenom.toLowerCase().includes(query) ||
      prof.email.toLowerCase().includes(query) ||
      (prof.telephone && prof.telephone.toLowerCase().includes(query));

    const matchesStatut =
      statutFilter === 'all' ||
      (statutFilter === 'actif' && prof.actif) ||
      (statutFilter === 'inactif' && !prof.actif);

    return matchesSearch && matchesStatut;
  });

  return (
    <div className="space-y-4">
      {/* Barre de recherche et filtres */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Rechercher un professeur..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="text-sm text-muted-foreground whitespace-nowrap">
            {filteredProfesseurs.length} résultat{filteredProfesseurs.length > 1 ? 's' : ''}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Select value={statutFilter} onValueChange={setStatutFilter}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Tous les statuts" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les statuts</SelectItem>
              <SelectItem value="actif">Actifs uniquement</SelectItem>
              <SelectItem value="inactif">Inactifs uniquement</SelectItem>
            </SelectContent>
          </Select>

          {(searchQuery || statutFilter !== 'all') && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchQuery('');
                setStatutFilter('all');
              }}
            >
              Réinitialiser
            </Button>
          )}
        </div>
      </div>

      {/* Tableau */}
      <div className="rounded-md border overflow-x-auto">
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
                    <Link
                      href={`/admin/professeurs/${prof.id}`}
                      className="font-semibold hover:underline text-blue-600"
                    >
                      {prof.prenom} {prof.nom}
                    </Link>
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
