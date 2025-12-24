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
import { Search, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react'; 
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
  const [classeFilter, setClasseFilter] = useState<string>('all');
  const [statutFilter, setStatutFilter] = useState<string>('all');
  const [formuleFilter, setFormuleFilter] = useState<string>('all');
  const [statutEleveFilter, setStatutEleveFilter] = useState<string>('actif'); // Par défaut: actifs uniquement

  // Extraire les classes uniques pour le filtre
  const classesUniques = Array.from(
    new Set(
      eleves
        .map((e) => (e as any).classe?.nom)
        .filter(Boolean)
    )
  ).sort();

  // Extraire les formules uniques
  const formulesUniques = Array.from(
    new Set(eleves.map((e) => e.formule_inscription))
  ).sort();

  // Filtrer les élèves selon tous les critères
  const filteredEleves = eleves.filter((eleve) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      eleve.nom.toLowerCase().includes(query) ||
      eleve.prenom.toLowerCase().includes(query) ||
      eleve.nom_tuteur.toLowerCase().includes(query) ||
      eleve.prenom_tuteur.toLowerCase().includes(query);

    const matchesClasse =
      classeFilter === 'all' ||
      (classeFilter === 'non-affecte' && !eleve.classe_id) ||
      (eleve as any).classe?.nom === classeFilter;

    const matchesStatut =
      statutFilter === 'all' ||
      (statutFilter === 'actif' && eleve.actif) ||
      (statutFilter === 'inactif' && !eleve.actif);

    const matchesFormule =
      formuleFilter === 'all' || eleve.formule_inscription === formuleFilter;

    const matchesStatutEleve =
      statutEleveFilter === 'all' ||
      (statutEleveFilter === 'actif' && ((eleve as any).statut_eleve === 'actif' || !(eleve as any).statut_eleve)) ||
      (statutEleveFilter === 'ancien_eleve' && (eleve as any).statut_eleve === 'ancien_eleve');

    return matchesSearch && matchesClasse && matchesStatut && matchesFormule && matchesStatutEleve;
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
      {/* Barre de recherche et filtres */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Rechercher un élève ou tuteur..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="text-sm text-muted-foreground whitespace-nowrap">
            {filteredEleves.length} résultat{filteredEleves.length > 1 ? 's' : ''}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Select value={classeFilter} onValueChange={setClasseFilter}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Toutes les classes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes les classes</SelectItem>
              <SelectItem value="non-affecte">Non affectés</SelectItem>
              {classesUniques.map((classe) => (
                <SelectItem key={classe} value={classe}>
                  {classe}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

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

          <Select value={formuleFilter} onValueChange={setFormuleFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Toutes les formules" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes les formules</SelectItem>
              {formulesUniques.map((formule) => (
                <SelectItem key={formule} value={formule}>
                  {formule}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={statutEleveFilter} onValueChange={setStatutEleveFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Statut élève" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous</SelectItem>
              <SelectItem value="actif">Élèves actifs</SelectItem>
              <SelectItem value="ancien_eleve">Anciens élèves</SelectItem>
            </SelectContent>
          </Select>

          {(searchQuery || classeFilter !== 'all' || statutFilter !== 'all' || formuleFilter !== 'all' || statutEleveFilter !== 'actif') && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchQuery('');
                setClasseFilter('all');
                setStatutFilter('all');
                setFormuleFilter('all');
                setStatutEleveFilter('actif');
              }}
            >
              Réinitialiser
            </Button>
          )}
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
              <TableHead>Téléphone Principal</TableHead>
              <TableHead>Téléphone Maman</TableHead>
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
                  <TableCell>
                    <div className="text-sm font-mono">
                      {eleve.telephone_maman || (
                        <span className="text-muted-foreground italic text-xs">Non renseigné</span>
                      )}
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
