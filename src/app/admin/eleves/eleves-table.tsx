'use client';

import { useState, useTransition, useRef, useEffect, useCallback } from 'react';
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Checkbox } from '@/components/ui/checkbox';
import { Search, Trash2, Loader2, Download, MoreHorizontal, Eye, Archive, RotateCcw, LayoutGrid, LayoutList, User } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { Tables } from '@/types/database.types';
import { archiveMultipleEleves, archiverEleve, desarchiverEleve } from '@/lib/actions/eleves';
import { toast } from 'sonner';
import { WhatsAppButton } from '@/components/ui/whatsapp-button';
import NoterRecitationButton from '@/app/prof/recitations/noter-recitation-button';
import DevoirRecitationDialog from '@/app/prof/recitations/devoir-recitation-dialog';

type Eleve = Tables<'eleves'>;

interface ElevesTableProps {
  eleves: Eleve[];
}

export function ElevesTable({ eleves }: ElevesTableProps) {
  // États filtres synchronisés avec l'URL
  const [searchQuery, setSearchQuery] = useUrlFilter('q', '');
  const [classeFilter, setClasseFilter] = useUrlFilter('classe', 'all');
  const [statutFilter, setStatutFilter] = useUrlFilter('statut', 'all');
  const [formuleFilter, setFormuleFilter] = useUrlFilter('formule', 'all');
  const statutEleveFilter: string = 'actif';
  const [viewMode, setViewMode] = useUrlFilter<'table' | 'grid'>('view', 'table');
  const resetFilters = useFiltersReset(['q', 'classe', 'statut', 'formule']);

  // State pour la sélection de lignes
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});

  // State pour la transition de l'action
  const [isPending, startTransition] = useTransition();

  // State pour la boîte de dialogue de confirmation
  const [showArchiveDialog, setShowArchiveDialog] = useState(false);

  // Extraire les données uniques pour les filtres
  const classesUniques = Array.from(new Set(eleves.map((e: any) => e.classe?.nom).filter(Boolean))).sort();
  const formulesUniques = Array.from(new Set(eleves.map((e) => e.formule_inscription))).sort();

  // Filtrer les élèves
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
    const matchesFormule = formuleFilter === 'all' || eleve.formule_inscription === formuleFilter;
    const matchesStatutEleve =
      statutEleveFilter === 'all' ||
      (statutEleveFilter === 'actif' && ((eleve as any).statut_eleve === 'actif' || !(eleve as any).statut_eleve)) ||
      (statutEleveFilter === 'ancien_eleve' && (eleve as any).statut_eleve === 'ancien_eleve');
    return matchesSearch && matchesClasse && matchesStatut && matchesFormule && matchesStatutEleve;
  });

  // Fonctions utilitaires
  const getAgeFromBirthDate = (dateStr: string) => {
    const birthDate = new Date(dateStr);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) age--;
    return age;
  };
  
  const getFormuleBadgeColor = (formule: string) => {
    switch (formule) {
      case 'Coran Homme': return 'bg-blue-500';
      case 'Coran Femme': return 'bg-purple-500';
      case 'Coran Enfant': return 'bg-green-500';
      case 'Arabe': return 'bg-orange-500';
      default: return 'bg-gray-500';
    }
  };

  const selectedRowCount = Object.keys(rowSelection).length;

  // Refs pour le double-scroll (scrollbar sticky en haut)
  const tableContainerRef = useRef<HTMLDivElement>(null);
  const topScrollRef = useRef<HTMLDivElement>(null);
  const phantomRef = useRef<HTMLDivElement>(null);
  const isSyncing = useRef(false);

  useEffect(() => {
    const el = tableContainerRef.current;
    if (!el || viewMode !== 'table') return;
    const update = () => {
      if (phantomRef.current) phantomRef.current.style.width = el.scrollWidth + 'px';
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewMode, filteredEleves.length]);

  const handleTopScroll = useCallback(() => {
    if (isSyncing.current || !tableContainerRef.current || !topScrollRef.current) return;
    isSyncing.current = true;
    tableContainerRef.current.scrollLeft = topScrollRef.current.scrollLeft;
    requestAnimationFrame(() => { isSyncing.current = false; });
  }, []);

  const handleTableScroll = useCallback(() => {
    if (isSyncing.current || !topScrollRef.current || !tableContainerRef.current) return;
    isSyncing.current = true;
    topScrollRef.current.scrollLeft = tableContainerRef.current.scrollLeft;
    requestAnimationFrame(() => { isSyncing.current = false; });
  }, []);

  // Export CSV
  const exportToCSV = () => {
    const headers = ['Nom', 'Prénom', 'Date Naissance', 'Âge', 'Sexe', 'Formule', 'Classe', 'Tuteur', 'Téléphone Père', 'Téléphone Maman', 'Actif'];
    const rows = filteredEleves.map((eleve) => [
      eleve.nom,
      eleve.prenom,
      eleve.date_naissance,
      getAgeFromBirthDate(eleve.date_naissance),
      eleve.sexe === 'M' ? 'Garçon' : 'Fille',
      eleve.formule_inscription,
      (eleve as any).classe?.nom || 'Non affecté',
      `${eleve.prenom_tuteur} ${eleve.nom_tuteur}`,
      eleve.telephone_tuteur || '',
      eleve.telephone_maman || '',
      eleve.actif ? 'Oui' : 'Non',
    ]);

    const csvContent = [
      headers.join(';'),
      ...rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(';')),
    ].join('\n');

    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `eleves_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
    toast.success(`${filteredEleves.length} élève(s) exporté(s)`);
  };

  const handleArchive = () => {
    const idsToArchive = Object.keys(rowSelection);
    startTransition(async () => {
      const result = await archiveMultipleEleves(idsToArchive);
      if (result.success) {
        toast.success(`${idsToArchive.length} élève(s) désactivé(s) avec succès.`);
        setRowSelection({});
        setShowArchiveDialog(false);
      } else {
        toast.error(result.error || "Une erreur est survenue lors de la désactivation.");
      }
    });
  };

  const handleSingleArchive = (eleveId: string, nom: string) => {
    startTransition(async () => {
      const result = await archiverEleve(eleveId);
      if (result.success) {
        toast.success(`${nom} a été archivé`);
      } else {
        toast.error(result.error || "Erreur lors de l'archivage");
      }
    });
  };

  const handleSingleUnarchive = (eleveId: string, nom: string) => {
    startTransition(async () => {
      const result = await desarchiverEleve(eleveId);
      if (result.success) {
        toast.success(`${nom} a été réactivé`);
      } else {
        toast.error(result.error || "Erreur lors de la réactivation");
      }
    });
  };

  return (
    <div className="space-y-4">
      {/* Barre d'outils et filtres */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex flex-1 items-center gap-2">
            <div className="relative max-w-sm">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher un élève ou tuteur..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            {selectedRowCount > 0 && (
              <Button variant="destructive" size="sm" onClick={() => setShowArchiveDialog(true)}>
                <Trash2 className="mr-2 h-4 w-4" />
                Désactiver la sélection ({selectedRowCount})
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <div className="flex border border-[#e5e7eb] rounded-lg overflow-hidden">
              <Button
                variant={viewMode === 'table' ? 'secondary' : 'ghost'}
                size="sm"
                className="rounded-r-none"
                onClick={() => setViewMode('table')}
              >
                <LayoutList className="h-4 w-4" />
              </Button>
              <Button
                variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
                size="sm"
                className="rounded-l-none"
                onClick={() => setViewMode('grid')}
              >
                <LayoutGrid className="h-4 w-4" />
              </Button>
            </div>
            <Button variant="outline" size="sm" onClick={exportToCSV}>
              <Download className="mr-2 h-4 w-4" />
              Exporter
            </Button>
            <span className="text-sm text-muted-foreground whitespace-nowrap">
              {filteredEleves.length} résultat{filteredEleves.length > 1 ? 's' : ''}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Select value={classeFilter} onValueChange={setClasseFilter}>
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="Classe" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes les classes</SelectItem>
              <SelectItem value="non-affecte">Non affectés</SelectItem>
              {classesUniques.map((classe) => (
                <SelectItem key={classe} value={classe!}>{classe}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={formuleFilter} onValueChange={setFormuleFilter}>
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="Formule" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes formules</SelectItem>
              {formulesUniques.map((formule) => (
                <SelectItem key={formule} value={formule}>{formule}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={statutFilter} onValueChange={setStatutFilter}>
            <SelectTrigger className="w-[130px]">
              <SelectValue placeholder="Statut" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous</SelectItem>
              <SelectItem value="actif">Actifs</SelectItem>
              <SelectItem value="inactif">Inactifs</SelectItem>
            </SelectContent>
          </Select>

          {(classeFilter !== 'all' || formuleFilter !== 'all' || statutFilter !== 'all' || searchQuery) && (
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

      {/* Vue Tableau ou Grille */}
      {viewMode === 'table' ? (
        <>
          {/* Scrollbar sticky — visible quelle que soit la position de scroll vertical */}
          <div
            ref={topScrollRef}
            className="sticky top-0 z-10 overflow-x-auto overflow-y-hidden rounded-t-xl border border-b-0 border-[#e5e7eb] bg-gray-50"
            style={{ height: 14 }}
            onScroll={handleTopScroll}
          >
            <div ref={phantomRef} style={{ height: 1 }} />
          </div>

          <div
            ref={tableContainerRef}
            className="rounded-b-xl border border-[#e5e7eb] overflow-x-auto bg-white"
            onScroll={handleTableScroll}
          >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>
                  <Checkbox
                    checked={selectedRowCount > 0 && selectedRowCount === filteredEleves.length}
                    onCheckedChange={(value) => {
                      const newSelection: Record<string, boolean> = {};
                      if (value) {
                        filteredEleves.forEach((row) => { newSelection[row.id] = true; });
                      }
                      setRowSelection(newSelection);
                    }}
                    aria-label="Select all"
                  />
                </TableHead>
                <TableHead>Nom de famille & Prénom</TableHead>
                <TableHead>Âge</TableHead>
                <TableHead>Formule</TableHead>
                <TableHead>Classe</TableHead>
                <TableHead>Tuteur</TableHead>
                <TableHead>Téléphone Père</TableHead>
                <TableHead>Téléphone Maman</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredEleves.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                    {searchQuery ? 'Aucun élève trouvé' : 'Aucun élève inscrit'}
                  </TableCell>
                </TableRow>
              ) : (
                filteredEleves.map((eleve) => (
                  <TableRow key={eleve.id} data-state={rowSelection[eleve.id] && 'selected'}>
                    <TableCell>
                      <Checkbox
                        checked={rowSelection[eleve.id] || false}
                        onCheckedChange={(value) => {
                          const newSelection = { ...rowSelection };
                          if (value) { newSelection[eleve.id] = true; }
                          else { delete newSelection[eleve.id]; }
                          setRowSelection(newSelection);
                        }}
                        aria-label="Select row"
                      />
                    </TableCell>
                    <TableCell className="font-medium">
                      <div>
                        <div className="font-semibold">{eleve.nom} {eleve.prenom}</div>
                        {eleve.sexe && (<div className="text-xs text-muted-foreground">{eleve.sexe === 'M' ? '♂ Garçon' : '♀ Fille'}</div>)}
                      </div>
                    </TableCell>
                    <TableCell>{getAgeFromBirthDate(eleve.date_naissance)} ans</TableCell>
                    <TableCell>
                      <Badge className={getFormuleBadgeColor(eleve.formule_inscription)}>{eleve.formule_inscription}</Badge>
                    </TableCell>
                    <TableCell>{(eleve as any).classe?.nom || <span className="text-muted-foreground text-sm">Non affecté</span>}</TableCell>
                    <TableCell>
                      <div className="text-sm"><div>{eleve.prenom_tuteur} {eleve.nom_tuteur}</div></div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-mono">{eleve.telephone_tuteur}</span>
                        {eleve.telephone_tuteur && (
                          <WhatsAppButton
                            phoneNumber={eleve.telephone_tuteur}
                            message={`السلام عليكم ورحمة الله وبركاته ${eleve.prenom_tuteur} ${eleve.nom_tuteur},\n\nNous vous contactons concernant ${eleve.prenom} ${eleve.nom}.\n\nCordialement,\nMosquée Omar`}
                            variant="ghost"
                            size="sm"
                            showText={false}
                            className="h-8 w-8 p-0"
                          />
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {eleve.telephone_maman ? (
                          <>
                            <span className="text-sm font-mono">{eleve.telephone_maman}</span>
                            <WhatsAppButton
                              phoneNumber={eleve.telephone_maman}
                              message={`السلام عليكم ورحمة الله وبركاته ${eleve.prenom_tuteur} ${eleve.nom_tuteur},\n\nNous vous contactons concernant ${eleve.prenom} ${eleve.nom}.\n\nCordialement,\nMosquée Omar`}
                              variant="ghost"
                              size="sm"
                              showText={false}
                              className="h-8 w-8 p-0"
                            />
                          </>
                        ) : (
                          <span className="text-muted-foreground italic text-xs">Non renseigné</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        {eleve.classe_id && (
                          <>
                            <NoterRecitationButton
                              eleveId={eleve.id}
                              eleveNom={`${eleve.prenom} ${eleve.nom}`}
                              classeId={eleve.classe_id}
                              classeNom={(eleve as any).classe?.nom}
                              triggerVariant="row"
                            />
                            <DevoirRecitationDialog
                              mode="create"
                              eleveId={eleve.id}
                              eleveNom={`${eleve.prenom} ${eleve.nom}`}
                              classeId={eleve.classe_id}
                              classeNom={(eleve as any).classe?.nom}
                            />
                          </>
                        )}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                              <Link href={`/admin/eleves/${eleve.id}`}>
                                <Eye className="mr-2 h-4 w-4" />
                                Voir détails
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {eleve.actif ? (
                              <DropdownMenuItem
                                onClick={() => handleSingleArchive(eleve.id, `${eleve.prenom} ${eleve.nom}`)}
                                className="text-orange-600"
                              >
                                <Archive className="mr-2 h-4 w-4" />
                                Archiver
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem
                                onClick={() => handleSingleUnarchive(eleve.id, `${eleve.prenom} ${eleve.nom}`)}
                                className="text-green-600"
                              >
                                <RotateCcw className="mr-2 h-4 w-4" />
                                Réactiver
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredEleves.length === 0 ? (
            <div className="col-span-full text-center py-8 text-muted-foreground">
              {searchQuery ? 'Aucun élève trouvé' : 'Aucun élève inscrit'}
            </div>
          ) : (
            filteredEleves.map((eleve) => (
              <div
                key={eleve.id}
                className={`relative border rounded-lg p-4 hover:shadow-md transition-shadow ${
                  !eleve.actif ? 'opacity-60 bg-gray-50' : 'bg-white'
                }`}
              >
                <div className="absolute top-2 right-2">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild>
                        <Link href={`/admin/eleves/${eleve.id}`}>
                          <Eye className="mr-2 h-4 w-4" />
                          Voir détails
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      {eleve.actif ? (
                        <DropdownMenuItem
                          onClick={() => handleSingleArchive(eleve.id, `${eleve.prenom} ${eleve.nom}`)}
                          className="text-orange-600"
                        >
                          <Archive className="mr-2 h-4 w-4" />
                          Archiver
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem
                          onClick={() => handleSingleUnarchive(eleve.id, `${eleve.prenom} ${eleve.nom}`)}
                          className="text-green-600"
                        >
                          <RotateCcw className="mr-2 h-4 w-4" />
                          Réactiver
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <div className="flex flex-col items-center text-center mb-3">
                  <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mb-2">
                    <User className="w-8 h-8 text-gray-400" />
                  </div>
                  <h3 className="font-semibold text-lg">{eleve.nom} {eleve.prenom}</h3>
                  <p className="text-sm text-muted-foreground">
                    {eleve.sexe === 'M' ? '♂' : '♀'} {getAgeFromBirthDate(eleve.date_naissance)} ans
                  </p>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-center">
                    <Badge className={getFormuleBadgeColor(eleve.formule_inscription)}>
                      {eleve.formule_inscription}
                    </Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Classe:</span>
                    <span className="font-medium">{(eleve as any).classe?.nom || 'Non affecté'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Tuteur:</span>
                    <span className="font-medium truncate max-w-[150px]">{eleve.prenom_tuteur} {eleve.nom_tuteur}</span>
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t flex justify-center gap-2">
                  {eleve.classe_id && (
                    <>
                      <NoterRecitationButton
                        eleveId={eleve.id}
                        eleveNom={`${eleve.prenom} ${eleve.nom}`}
                        classeId={eleve.classe_id}
                        classeNom={(eleve as any).classe?.nom}
                        triggerVariant="row"
                      />
                      <DevoirRecitationDialog
                        mode="create"
                        eleveId={eleve.id}
                        eleveNom={`${eleve.prenom} ${eleve.nom}`}
                        classeId={eleve.classe_id}
                        classeNom={(eleve as any).classe?.nom}
                      />
                    </>
                  )}
                  {eleve.telephone_tuteur && (
                    <WhatsAppButton
                      phoneNumber={eleve.telephone_tuteur}
                      message={`السلام عليكم ورحمة الله وبركاته ${eleve.prenom_tuteur} ${eleve.nom_tuteur},\n\nNous vous contactons concernant ${eleve.prenom} ${eleve.nom}.\n\nCordialement,\nMosquée Omar`}
                      variant="outline"
                      size="sm"
                      showText={false}
                    />
                  )}
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/admin/eleves/${eleve.id}`}>
                      Voir profil
                    </Link>
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
      
      {/* Boîte de dialogue de confirmation */}
      <Dialog open={showArchiveDialog} onOpenChange={setShowArchiveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Désactiver les élèves sélectionnés ?</DialogTitle>
            <DialogDescription>
              Êtes-vous sûr de vouloir désactiver{' '}
              <strong className="text-red-600">{selectedRowCount} élève(s)</strong> ?
              Cette action les marquera comme archivés et les masquera de la liste principale.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowArchiveDialog(false)}>Annuler</Button>
            <Button onClick={handleArchive} disabled={isPending} variant="destructive">
              {isPending ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Désactivation...</>
              ) : (
                <><Trash2 className="mr-2 h-4 w-4" />Confirmer la désactivation</>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
