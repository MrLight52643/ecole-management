'use client';

import { useState, useTransition } from 'react';
import { useUrlFilter } from '@/hooks/use-url-filter';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { BookOpen, Calendar, User, Search, ChevronDown, ChevronUp } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { getRecitationsClasse, type RecitationAvecDetails } from '@/lib/actions/recitations';
import type { ClasseProfesseur } from '@/lib/actions/professeur-classes';
import { useRouter } from 'next/navigation';
import RecitationActions from './recitation-actions';

type Props = {
  classes: ClasseProfesseur[];
  initialRecitations: RecitationAvecDetails[];
};

const NOTE_CONFIG: Record<string, { label: string; color: string }> = {
  a_refaire: { label: 'À refaire', color: 'bg-red-100 text-red-800 border-red-300' },
  assez_bien: { label: 'Assez bien', color: 'bg-orange-100 text-orange-800 border-orange-300' },
  bien: { label: 'Bien', color: 'bg-yellow-100 text-yellow-800 border-yellow-300' },
  tres_bien: { label: 'Très bien', color: 'bg-blue-100 text-blue-800 border-blue-300' },
  excellent: { label: 'Excellent', color: 'bg-green-100 text-green-800 border-green-300' },
};

// Type pour grouper les récitations par élève
type RecitationsGroupees = {
  eleveId: string;
  eleveNom: string;
  elevePrenom: string;
  derniereRecitation: RecitationAvecDetails;
  toutesRecitations: RecitationAvecDetails[];
  nombreRecitations: number;
};

export default function RecitationsListeClient({ classes, initialRecitations }: Props) {
  // La classe vit dans l'URL : le choix survit au retour arrière et au partage du lien.
  // Défaut = première classe, celle que le serveur charge sans paramètre.
  const [classeId, setClasseId] = useUrlFilter('classe', classes[0]?.id ?? '', 0);
  const [recitations, setRecitations] = useState(initialRecitations);
  const [searchQuery, setSearchQuery] = useUrlFilter('q', '');
  const [expandedEleves, setExpandedEleves] = useState<Set<string>>(new Set());
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  // État pour le dialog de remarque
  const [remarqueDialogOpen, setRemarqueDialogOpen] = useState(false);
  const [remarqueDialogContent, setRemarqueDialogContent] = useState<{
    eleve: string;
    date: string;
    remarque: string;
  } | null>(null);

  const handleClasseChange = async (value: string) => {
    setClasseId(value);
    setSearchQuery(''); // Reset search when changing class
    setExpandedEleves(new Set()); // Reset expanded state

    startTransition(async () => {
      const result = await getRecitationsClasse(value);
      if (result.success && result.data) {
        setRecitations(result.data);
      }
      router.refresh(); // Rafraîchir les données serveur
    });
  };

  // Recharger la liste après modification ou suppression
  const rechargerRecitations = () => {
    startTransition(async () => {
      const result = await getRecitationsClasse(classeId);
      if (result.success && result.data) {
        setRecitations(result.data);
      }
      router.refresh();
    });
  };

  // Toggle expansion d'un élève
  const toggleEleve = (eleveId: string) => {
    setExpandedEleves(prev => {
      const newSet = new Set(prev);
      if (newSet.has(eleveId)) {
        newSet.delete(eleveId);
      } else {
        newSet.add(eleveId);
      }
      return newSet;
    });
  };

  // Ouvrir le dialog de remarque
  const openRemarqueDialog = (eleve: string, date: string, remarque: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Empêcher le toggle de l'élève
    setRemarqueDialogContent({ eleve, date, remarque });
    setRemarqueDialogOpen(true);
  };

  // Filtrer les récitations selon la recherche
  const filteredRecitations = recitations.filter((recitation) => {
    if (!searchQuery) return true;

    const query = searchQuery.toLowerCase();
    const eleveNom = `${recitation.eleve?.prenom || ''} ${recitation.eleve?.nom || ''}`.toLowerCase();
    const sourate = `${recitation.sourate_debut_nom} ${recitation.sourate_fin_nom}`.toLowerCase();

    return eleveNom.includes(query) || sourate.includes(query);
  });

  // Grouper les récitations par élève
  const recitationsGroupees: RecitationsGroupees[] = [];
  const elevesMap = new Map<string, RecitationAvecDetails[]>();

  // Regrouper par élève
  filteredRecitations.forEach((recitation) => {
    if (!recitation.eleve_id) return;

    if (!elevesMap.has(recitation.eleve_id)) {
      elevesMap.set(recitation.eleve_id, []);
    }
    elevesMap.get(recitation.eleve_id)!.push(recitation);
  });

  // Créer les objets groupés
  elevesMap.forEach((recitationsEleve, eleveId) => {
    // Trier par date décroissante (plus récent en premier)
    const sorted = [...recitationsEleve].sort((a, b) =>
      new Date(b.date_recitation).getTime() - new Date(a.date_recitation).getTime()
    );

    recitationsGroupees.push({
      eleveId,
      eleveNom: sorted[0].eleve?.nom || '',
      elevePrenom: sorted[0].eleve?.prenom || '',
      derniereRecitation: sorted[0],
      toutesRecitations: sorted,
      nombreRecitations: sorted.length,
    });
  });

  // Trier les groupes par nom d'élève
  recitationsGroupees.sort((a, b) =>
    `${a.elevePrenom} ${a.eleveNom}`.localeCompare(`${b.elevePrenom} ${b.eleveNom}`)
  );

  if (recitations.length === 0) {
    return (
      <div className="space-y-4">
        {/* Sélecteur de classe */}
        {classes.length > 1 && (
          <div className="flex items-center gap-3">
            <label htmlFor="classe-select" className="text-sm font-medium">
              Classe :
            </label>
            <Select value={classeId} onValueChange={handleClasseChange} disabled={isPending}>
              <SelectTrigger id="classe-select" className="w-[250px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {classes.map((classe) => (
                  <SelectItem key={classe.id} value={classe.id}>
                    {classe.nom} {classe.niveau && `- ${classe.niveau}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="text-center py-12">
          <BookOpen className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            Aucune récitation enregistrée
          </h3>
          <p className="text-gray-600">
            Commencez à noter les récitations de vos élèves
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Sélecteur de classe et barre de recherche */}
      <div className="space-y-3">
        {/* Sélecteur de classe */}
        {classes.length > 1 && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
            <label htmlFor="classe-select" className="text-sm font-medium">
              Classe :
            </label>
            <Select value={classeId} onValueChange={handleClasseChange} disabled={isPending}>
              <SelectTrigger id="classe-select" className="w-full sm:w-[250px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {classes.map((classe) => (
                  <SelectItem key={classe.id} value={classe.id}>
                    {classe.nom} {classe.niveau && `- ${classe.niveau}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {isPending && <span className="text-sm text-gray-500">Chargement...</span>}
          </div>
        )}

        {/* Barre de recherche */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Rechercher un élève ou une sourate..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
              disabled={isPending}
            />
          </div>
          <div className="text-xs sm:text-sm text-muted-foreground whitespace-nowrap">
            {recitationsGroupees.length} élève{recitationsGroupees.length > 1 ? 's' : ''} ({filteredRecitations.length} récitation{filteredRecitations.length > 1 ? 's' : ''})
          </div>
          {searchQuery && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSearchQuery('')}
              className="w-full sm:w-auto"
            >
              Réinitialiser
            </Button>
          )}
        </div>
      </div>

      {/* Tableau */}
      <div className="rounded-xl border border-[#e5e7eb] overflow-hidden bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="min-w-[80px]">Date</TableHead>
              <TableHead className="min-w-[120px]">Élève</TableHead>
              <TableHead className="min-w-[100px]">Sourate</TableHead>
              <TableHead className="hidden sm:table-cell">Versets</TableHead>
              <TableHead className="min-w-[100px]">Note</TableHead>
              <TableHead className="min-w-[80px]">Remarque</TableHead>
              <TableHead className="w-[90px] text-right sticky right-0 bg-[#fafafa] shadow-[-4px_0_6px_-4px_rgba(0,0,0,0.15)]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {recitationsGroupees.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  {searchQuery ? 'Aucune récitation trouvée' : 'Aucune récitation enregistrée'}
                </TableCell>
              </TableRow>
            ) : (
              recitationsGroupees.map((groupe) => {
                const isExpanded = expandedEleves.has(groupe.eleveId);
                const recitation = groupe.derniereRecitation;
                const noteConfig = NOTE_CONFIG[recitation.note];

                return (
                  <>
                    {/* Ligne principale - Dernière récitation */}
                    <TableRow
                      key={groupe.eleveId}
                      className="cursor-pointer hover:bg-gray-50"
                      onClick={() => toggleEleve(groupe.eleveId)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-2 text-sm">
                          <Calendar className="h-4 w-4 text-gray-400" />
                          {new Date(recitation.date_recitation).toLocaleDateString('fr-FR', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 w-6 p-0"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleEleve(groupe.eleveId);
                            }}
                          >
                            {isExpanded ? (
                              <ChevronUp className="h-4 w-4" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </Button>
                          <User className="h-4 w-4 text-gray-400" />
                          <span className="font-medium">
                            {groupe.elevePrenom} {groupe.eleveNom}
                          </span>
                          {groupe.nombreRecitations > 1 && (
                            <Badge variant="secondary" className="ml-2 text-xs">
                              {groupe.nombreRecitations} récitations
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <BookOpen className="h-4 w-4 text-gray-400" />
                          <div className="text-sm">
                            {recitation.sourate_debut_numero === recitation.sourate_fin_numero ? (
                              <span>
                                {recitation.sourate_debut_numero}. {recitation.sourate_debut_nom}
                              </span>
                            ) : (
                              <span>
                                {recitation.sourate_debut_numero}. {recitation.sourate_debut_nom} → {recitation.sourate_fin_numero}. {recitation.sourate_fin_nom}
                              </span>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        {recitation.sourate_debut_numero === recitation.sourate_fin_numero ? (
                          <Badge variant="outline" className="font-mono">
                            v.{recitation.verset_debut}-{recitation.verset_fin}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="font-mono text-xs">
                            v.{recitation.verset_debut} → v.{recitation.verset_fin}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge className={noteConfig.color}>
                          {noteConfig.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-[120px] md:max-w-xs">
                        {recitation.remarque ? (
                          <button
                            onClick={(e) => openRemarqueDialog(
                              `${groupe.elevePrenom} ${groupe.eleveNom}`,
                              new Date(recitation.date_recitation).toLocaleDateString('fr-FR', {
                                day: '2-digit',
                                month: 'long',
                                year: 'numeric',
                              }),
                              recitation.remarque ?? '',
                              e
                            )}
                            className="text-xs md:text-sm text-gray-600 truncate hover:text-blue-600 hover:underline text-left w-full cursor-pointer block"
                            title="Cliquez pour voir la remarque complète"
                          >
                            {recitation.remarque}
                          </button>
                        ) : (
                          <p className="text-xs md:text-sm text-gray-600">-</p>
                        )}
                      </TableCell>
                      <TableCell className="text-right sticky right-0 bg-white shadow-[-4px_0_6px_-4px_rgba(0,0,0,0.15)]">
                        <RecitationActions recitation={recitation} onDone={rechargerRecitations} />
                      </TableCell>
                    </TableRow>

                    {/* Lignes expandées - Historique */}
                    {isExpanded && groupe.toutesRecitations.slice(1).map((rec, index) => {
                      const recNoteConfig = NOTE_CONFIG[rec.note];
                      return (
                        <TableRow
                          key={rec.id}
                          className="bg-gray-50/50"
                        >
                          <TableCell>
                            <div className="flex items-center gap-2 text-sm pl-8">
                              <Calendar className="h-4 w-4 text-gray-400" />
                              {new Date(rec.date_recitation).toLocaleDateString('fr-FR', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2 pl-8 text-sm text-gray-500">
                              <span>↳ Récitation #{groupe.nombreRecitations - index}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <BookOpen className="h-4 w-4 text-gray-400" />
                              <div className="text-sm">
                                {rec.sourate_debut_numero === rec.sourate_fin_numero ? (
                                  <span>
                                    {rec.sourate_debut_numero}. {rec.sourate_debut_nom}
                                  </span>
                                ) : (
                                  <span>
                                    {rec.sourate_debut_numero}. {rec.sourate_debut_nom} → {rec.sourate_fin_numero}. {rec.sourate_fin_nom}
                                  </span>
                                )}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            {rec.sourate_debut_numero === rec.sourate_fin_numero ? (
                              <Badge variant="outline" className="font-mono">
                                v.{rec.verset_debut}-{rec.verset_fin}
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="font-mono text-xs">
                                v.{rec.verset_debut} → v.{rec.verset_fin}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge className={recNoteConfig.color}>
                              {recNoteConfig.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="max-w-[120px] md:max-w-xs">
                            {rec.remarque ? (
                              <button
                                onClick={(e) => openRemarqueDialog(
                                  `${groupe.elevePrenom} ${groupe.eleveNom}`,
                                  new Date(rec.date_recitation).toLocaleDateString('fr-FR', {
                                    day: '2-digit',
                                    month: 'long',
                                    year: 'numeric',
                                  }),
                                  rec.remarque ?? '',
                                  e
                                )}
                                className="text-xs md:text-sm text-gray-600 truncate hover:text-blue-600 hover:underline text-left w-full cursor-pointer block"
                                title="Cliquez pour voir la remarque complète"
                              >
                                {rec.remarque}
                              </button>
                            ) : (
                              <p className="text-xs md:text-sm text-gray-600">-</p>
                            )}
                          </TableCell>
                          <TableCell className="text-right sticky right-0 bg-[#fafafa] shadow-[-4px_0_6px_-4px_rgba(0,0,0,0.15)]">
                            <RecitationActions recitation={rec} onDone={rechargerRecitations} />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Dialog pour afficher la remarque complète */}
      <Dialog open={remarqueDialogOpen} onOpenChange={setRemarqueDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Remarque complète</DialogTitle>
          </DialogHeader>
          {remarqueDialogContent && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-sm text-gray-600">
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4" />
                  <span className="font-medium">{remarqueDialogContent.eleve}</span>
                </div>
                <span className="hidden sm:inline">•</span>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  <span>{remarqueDialogContent.date}</span>
                </div>
              </div>
              <div className="border-t pt-4">
                <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                  {remarqueDialogContent.remarque}
                </p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
