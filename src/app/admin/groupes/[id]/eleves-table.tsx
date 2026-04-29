'use client';

import { useRouter } from 'next/navigation';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

interface Eleve {
  id: string;
  nom: string;
  prenom: string;
  date_naissance: string | null;
  sexe: string | null;
  formule_inscription: string | null;
  actif: boolean | null;
}

interface ElevesTableProps {
  eleves: Eleve[];
}

export function ElevesTable({ eleves }: ElevesTableProps) {
  const router = useRouter();

  const calculateAge = (dateNaissance: string | null) => {
    if (!dateNaissance) return null;
    const today = new Date();
    const birthDate = new Date(dateNaissance);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  if (eleves.length === 0) {
    return (
      <p className="text-muted-foreground text-center py-8">
        Aucun élève inscrit dans ce groupe
      </p>
    );
  }

  return (
    <div className="rounded-xl border border-[#e5e7eb] overflow-hidden bg-white">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nom</TableHead>
            <TableHead>Prénom</TableHead>
            <TableHead>Âge</TableHead>
            <TableHead>Sexe</TableHead>
            <TableHead>Formule</TableHead>
            <TableHead>Statut</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {eleves.map((eleve) => (
            <TableRow
              key={eleve.id}
              className="cursor-pointer hover:bg-muted/50"
              onClick={() => router.push(`/admin/eleves/${eleve.id}`)}
            >
              <TableCell className="font-medium">{eleve.nom}</TableCell>
              <TableCell>{eleve.prenom}</TableCell>
              <TableCell>
                {eleve.date_naissance
                  ? `${calculateAge(eleve.date_naissance)} ans`
                  : '-'}
              </TableCell>
              <TableCell>
                <Badge variant="outline" className="capitalize">
                  {eleve.sexe || '-'}
                </Badge>
              </TableCell>
              <TableCell>
                <Badge variant="secondary">
                  {eleve.formule_inscription || '-'}
                </Badge>
              </TableCell>
              <TableCell>
                <Badge variant={eleve.actif ? 'default' : 'destructive'}>
                  {eleve.actif ? 'Actif' : 'Inactif'}
                </Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
