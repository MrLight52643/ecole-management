'use client';

import { useState, useTransition } from 'react';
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
import { Checkbox } from '@/components/ui/checkbox';
import { Search, Trash2, Loader2 } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { Tables } from '@/types/database.types';
import { archiveMultipleEleves } from '@/lib/actions/eleves';
import { toast } from 'sonner';
import { WhatsAppButton } from '@/components/ui/whatsapp-button';

type Eleve = Tables<'eleves'>;

interface ElevesTableProps {
  eleves: Eleve[];
}

export function ElevesTable({ eleves }: ElevesTableProps) {
  // States pour les filtres
  const [searchQuery, setSearchQuery] = useState('');
  const [classeFilter, setClasseFilter] = useState<string>('all');
  const [statutFilter, setStatutFilter] = useState<string>('all');
  const [formuleFilter, setFormuleFilter] = useState<string>('all');
  const [statutEleveFilter, setStatutEleveFilter] = useState<string>('actif');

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
          <div className="text-sm text-muted-foreground whitespace-nowrap">
            {filteredEleves.length} résultat{filteredEleves.length > 1 ? 's' : ''}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {/* Les filtres restent ici */}
        </div>
      </div>

      {/* Tableau */}
      <div className="rounded-md border overflow-x-auto">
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
              <TableHead>Nom & Prénom</TableHead>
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
                      <div className="font-semibold">{eleve.prenom} {eleve.nom}</div>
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
                    <Button variant="ghost" size="sm" asChild>
                      <Link href={`/admin/eleves/${eleve.id}`}>Détails</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      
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
