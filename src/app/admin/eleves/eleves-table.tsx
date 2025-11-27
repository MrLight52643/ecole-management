'use client';

import { useState } from 'react';
import Link from 'next/link';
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
import type { Tables } from '@/types/database.types';

type Eleve = Tables<'eleves'>;

interface ElevesTableProps {
  eleves: Eleve[];
}

export function ElevesTable({ eleves }: ElevesTableProps) {
  const [searchQuery, setSearchQuery] = useState('');

  // Filtrer les élèves selon la recherche
  const filteredEleves = eleves.filter((eleve) => {
    const query = searchQuery.toLowerCase();
    return (
      eleve.nom.toLowerCase().includes(query) ||
      eleve.prenom.toLowerCase().includes(query) ||
      eleve.nom_tuteur.toLowerCase().includes(query) ||
      eleve.prenom_tuteur.toLowerCase().includes(query)
    );
  });

  const getAgeFromBirthDate = (dateStr: string) => {
    const birthDate = new Date(dateStr);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  const getFormuleBadgeColor = (formule: string) => {
    switch (formule) {
      case 'Coran Homme':
        return 'bg-blue-500';
      case 'Coran Femme':
        return 'bg-purple-500';
      case 'Coran Enfant':
        return 'bg-green-500';
      case 'Arabe':
        return 'bg-orange-500';
      default:
        return 'bg-gray-500';
    }
  };

  return (
    <div className="space-y-4">
      {/* Barre de recherche */}
      <div className="flex items-center gap-4">
        <Input
          placeholder="Rechercher un élève ou tuteur..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="max-w-sm"
        />
        <div className="text-sm text-muted-foreground">
          {filteredEleves.length} résultat{filteredEleves.length > 1 ? 's' : ''}
        </div>
      </div>

      {/* Tableau */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nom & Prénom</TableHead>
              <TableHead>Âge</TableHead>
              <TableHead>Formule</TableHead>
              <TableHead>Classe</TableHead>
              <TableHead>Tuteur</TableHead>
              <TableHead>Téléphone</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredEleves.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  {searchQuery ? 'Aucun élève trouvé' : 'Aucun élève inscrit'}
                </TableCell>
              </TableRow>
            ) : (
              filteredEleves.map((eleve) => (
                <TableRow key={eleve.id}>
                  <TableCell className="font-medium">
                    <div>
                      <div className="font-semibold">
                        {eleve.prenom} {eleve.nom}
                      </div>
                      {eleve.sexe && (
                        <div className="text-xs text-muted-foreground">
                          {eleve.sexe === 'M' ? '♂ Garçon' : '♀ Fille'}
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {getAgeFromBirthDate(eleve.date_naissance)} ans
                  </TableCell>
                  <TableCell>
                    <Badge className={getFormuleBadgeColor(eleve.formule_inscription)}>
                      {eleve.formule_inscription}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {(eleve as any).classe?.nom || (
                      <span className="text-muted-foreground text-sm">Non affecté</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">
                      <div>{eleve.prenom_tuteur} {eleve.nom_tuteur}</div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm font-mono">
                      {eleve.telephone_tuteur}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      asChild
                    >
                      <Link href={`/admin/eleves/${eleve.id}`}>
                        Détails
                      </Link>
                    </Button>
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
