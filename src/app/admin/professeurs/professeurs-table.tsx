'use client';

import { useState, useTransition } from 'react';
import { useUrlFilter, useFiltersReset } from '@/hooks/use-url-filter';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Mail, Phone, Search, Download, MoreHorizontal, Eye, Pencil, Archive, RotateCcw, TrendingUp } from 'lucide-react';
import type { ProfesseurAvecStats } from '@/lib/actions/professeurs-admin';
import { deleteProfesseur, reactiverProfesseur } from '@/lib/actions/professeurs-admin';
import { toast } from 'sonner';
import { dateLocale } from '@/lib/utils/dates';

interface ProfesseursTableProps {
  professeurs: ProfesseurAvecStats[];
}

export function ProfesseursTable({ professeurs }: ProfesseursTableProps) {
  const [searchQuery, setSearchQuery] = useUrlFilter('q', '');
  const [statutFilter, setStatutFilter] = useUrlFilter('statut', 'all');
  const [classeFilter, setClasseFilter] = useUrlFilter('classe', 'all');
  const resetFilters = useFiltersReset(['q', 'statut', 'classe']);
  const [isPending, startTransition] = useTransition();

  // Extraire toutes les classes uniques
  const allClasses = Array.from(
    new Set(professeurs.flatMap(p => p.classes.map(c => c.nom)))
  ).sort();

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

    const matchesClasse =
      classeFilter === 'all' ||
      (classeFilter === 'sans-classe' && prof.classes.length === 0) ||
      prof.classes.some(c => c.nom === classeFilter);

    return matchesSearch && matchesStatut && matchesClasse;
  });

  // Export CSV
  const exportToCSV = () => {
    const headers = ['Nom', 'Prénom', 'Email', 'Téléphone', 'Actif', 'Classes', 'Taux Présence', 'Sessions 30j'];
    const rows = filteredProfesseurs.map((prof) => [
      prof.nom,
      prof.prenom,
      prof.email,
      prof.telephone || '',
      prof.actif ? 'Oui' : 'Non',
      prof.classes.map(c => c.nom).join(', ') || 'Aucune',
      `${prof.tauxPresence}%`,
      prof.sessionsCount,
    ]);

    const csvContent = [
      headers.join(';'),
      ...rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(';')),
    ].join('\n');

    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `professeurs_${dateLocale()}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
    toast.success(`${filteredProfesseurs.length} professeur(s) exporté(s)`);
  };

  const handleArchive = (profId: string, nom: string) => {
    startTransition(async () => {
      const result = await deleteProfesseur(profId);
      if (result.success) {
        toast.success(`${nom} a été désactivé`);
      } else {
        toast.error(result.error || 'Erreur lors de la désactivation');
      }
    });
  };

  const handleReactivate = (profId: string, nom: string) => {
    startTransition(async () => {
      const result = await reactiverProfesseur(profId);
      if (result.success) {
        toast.success(`${nom} a été réactivé`);
      } else {
        toast.error(result.error || 'Erreur lors de la réactivation');
      }
    });
  };

  const getTauxColor = (taux: number) => {
    if (taux >= 80) return 'text-green-600';
    if (taux >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  return (
    <div className="space-y-4">
      {/* Barre de recherche et filtres */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Rechercher un professeur..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={exportToCSV}>
              <Download className="mr-2 h-4 w-4" />
              Exporter
            </Button>
            <span className="text-sm text-muted-foreground whitespace-nowrap">
              {filteredProfesseurs.length} résultat{filteredProfesseurs.length > 1 ? 's' : ''}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Select value={statutFilter} onValueChange={setStatutFilter}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Statut" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les statuts</SelectItem>
              <SelectItem value="actif">Actifs</SelectItem>
              <SelectItem value="inactif">Inactifs</SelectItem>
            </SelectContent>
          </Select>

          <Select value={classeFilter} onValueChange={setClasseFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Classe" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes les classes</SelectItem>
              <SelectItem value="sans-classe">Sans classe</SelectItem>
              {allClasses.map((classe) => (
                <SelectItem key={classe} value={classe}>{classe}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {(searchQuery || statutFilter !== 'all' || classeFilter !== 'all') && (
            <Button
              variant="ghost"
              size="sm"
              onClick={resetFilters}
            >
              Réinitialiser
            </Button>
          )}
        </div>
      </div>

      {/* Tableau */}
      <div className="rounded-xl border border-border overflow-hidden bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nom & Prénom</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Classes</TableHead>
              <TableHead>Taux Présence</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredProfesseurs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                  {searchQuery ? 'Aucun professeur trouvé' : 'Aucun professeur enregistré'}
                </TableCell>
              </TableRow>
            ) : (
              filteredProfesseurs.map((prof) => (
                <TableRow key={prof.id} className={!prof.actif ? 'opacity-60' : ''}>
                  <TableCell className="font-medium">
                    <Link
                      href={`/admin/professeurs/${prof.id}`}
                      className="font-semibold hover:underline text-blue-600"
                    >
                      {prof.prenom} {prof.nom}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-sm">
                        <Mail className="h-3 w-3 text-muted-foreground" />
                        <a href={`mailto:${prof.email}`} className="hover:underline text-blue-600 truncate max-w-[180px]">
                          {prof.email}
                        </a>
                      </div>
                      {prof.telephone && (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Phone className="h-3 w-3" />
                          <span className="font-mono text-xs">{prof.telephone}</span>
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1 max-w-[200px]">
                      {prof.classes.length === 0 ? (
                        <span className="text-muted-foreground text-sm italic">Aucune</span>
                      ) : (
                        prof.classes.slice(0, 3).map((classe) => (
                          <Badge key={classe.id} variant="secondary" className="text-xs">
                            {classe.nom}
                          </Badge>
                        ))
                      )}
                      {prof.classes.length > 3 && (
                        <Badge variant="outline" className="text-xs">
                          +{prof.classes.length - 3}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <TrendingUp className={`h-4 w-4 ${getTauxColor(prof.tauxPresence)}`} />
                      <span className={`font-medium ${getTauxColor(prof.tauxPresence)}`}>
                        {prof.tauxPresence}%
                      </span>
                      <span className="text-xs text-muted-foreground">
                        ({prof.sessionsCount} sessions)
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={prof.actif ? 'default' : 'secondary'}>
                      {prof.actif ? 'Actif' : 'Inactif'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8" disabled={isPending}>
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                          <Link href={`/admin/professeurs/${prof.id}`}>
                            <Eye className="mr-2 h-4 w-4" />
                            Voir détails
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link href={`/admin/professeurs/${prof.id}?edit=true`}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Modifier
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        {prof.actif ? (
                          <DropdownMenuItem
                            onClick={() => handleArchive(prof.id, `${prof.prenom} ${prof.nom}`)}
                            className="text-orange-600"
                          >
                            <Archive className="mr-2 h-4 w-4" />
                            Désactiver
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem
                            onClick={() => handleReactivate(prof.id, `${prof.prenom} ${prof.nom}`)}
                            className="text-green-600"
                          >
                            <RotateCcw className="mr-2 h-4 w-4" />
                            Réactiver
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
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
