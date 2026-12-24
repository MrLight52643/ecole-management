'use client';

import { Fragment, useEffect, useMemo, useState, useTransition } from 'react';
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
import { BookOpen, Calendar, User, Search, ChevronDown, ChevronUp, ChevronLeft, ChevronRight } from 'lucide-react';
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
import { getRecitationsClasse, type RecitationAvecDetails, type TypeSeance } from '@/lib/actions/recitations';
import type { ClasseProfesseur } from '@/lib/actions/professeur-classes';
import { useRouter } from 'next/navigation';
import { VuChecks } from '@/components/shared/vu-checks';
import RecitationActions from './recitation-actions';
import { NavigateurEleves } from '@/components/shared/navigateur-eleves';
import { formaterNoteSur20 } from '@/lib/utils/note-sur-20';

type Props = {
  classes: ClasseProfesseur[];
  initialRecitations: RecitationAvecDetails[];
  type?: TypeSeance;
};

const NOTE_CONFIG: Record<string, { label: string; color: string }> = {
  a_refaire: { label: 'À refaire', color: 'bg-red-100 text-red-800 border-red-300' },
  assez_bien: { label: 'Assez bien', color: 'bg-orange-100 text-orange-800 border-orange-300' },
  bien: { label: 'Bien', color: 'bg-yellow-100 text-yellow-800 border-yellow-300' },
  tres_bien: { label: 'Très bien', color: 'bg-blue-100 text-blue-800 border-blue-300' },
  excellent: { label: 'Excellent', color: 'bg-green-100 text-green-800 border-green-300' },
};

// Cle de regroupement par journee, calculee en heure locale comme l'affichage
const jour = (valeur: string) => {
  const d = new Date(valeur);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const libelleJour = (valeur: string) =>
  new Date(valeur).toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

// Type pour grouper les récitations par élève
type RecitationsGroupees = {
  eleveId: string;
  eleveNom: string;
  elevePrenom: string;
  recitationAffichee: RecitationAvecDetails;
  toutesRecitations: RecitationAvecDetails[];
  nombreRecitations: number;
};

export default function RecitationsListeClient({ classes, initialRecitations, type = 'recitation' }: Props) {
  const mot = type === 'revision' ? 'révision' : 'récitation';
  // La classe vit dans l'URL : le choix survit au retour arrière et au partage du lien.
  // Défaut = première classe, celle que le serveur charge sans paramètre.
  const [classeId, setClasseId] = useUrlFilter('classe', classes[0]?.id ?? '', 0, true);
  const [recitations, setRecitations] = useState(initialRecitations);
  // Classe restauree depuis la session : le serveur renvoie la liste de cette classe
  useEffect(() => {
    setRecitations(initialRecitations);
  }, [initialRecitations]);
  const [searchQuery, setSearchQuery] = useUrlFilter('q', '', 300, true);
  // '' = derniere recitation de chaque eleve (comportement par defaut)
  const [dateFiltre, setDateFiltre] = useUrlFilter('date', '', 0, true);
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
    setDateFiltre(''); // Les dates de seance changent d'une classe a l'autre
    setExpandedEleves(new Set()); // Reset expanded state

    startTransition(async () => {
      const result = await getRecitationsClasse(value, { type });
      if (result.success && result.data) {
        setRecitations(result.data);
      }
      router.refresh(); // Rafraîchir les données serveur
    });
  };

  // Recharger la liste après modification ou suppression
  const rechargerRecitations = () => {
    startTransition(async () => {
      const result = await getRecitationsClasse(classeId, { type });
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

  // Dates de séance disponibles, de la plus récente à la plus ancienne
  const datesDisponibles = useMemo(() => {
    const parJour = new Map<string, { valeur: string; nombre: number }>();

    recitations.forEach((recitation) => {
      const cle = jour(recitation.date_recitation);
      const existant = parJour.get(cle);
      if (existant) {
        existant.nombre += 1;
      } else {
        parJour.set(cle, { valeur: recitation.date_recitation, nombre: 1 });
      }
    });

    return [...parJour.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([cle, { valeur, nombre }]) => ({ cle, valeur, nombre }));
  }, [recitations]);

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

    // Date choisie : on montre la récitation de ce jour-là, sinon la plus récente
    const affichee = dateFiltre
      ? sorted.find((r) => jour(r.date_recitation) === dateFiltre)
      : sorted[0];

    // Cet élève n'a rien récité le jour demandé : il sort de la liste
    if (!affichee) return;

    recitationsGroupees.push({
      eleveId,
      eleveNom: sorted[0].eleve?.nom || '',
      elevePrenom: sorted[0].eleve?.prenom || '',
      recitationAffichee: affichee,
      toutesRecitations: sorted,
      nombreRecitations: sorted.length,
    });
  });

  // Trier les groupes par nom d'élève
  recitationsGroupees.sort((a, b) =>
    `${a.elevePrenom} ${a.eleveNom}`.localeCompare(`${b.elevePrenom} ${b.eleveNom}`)
  );

  // Une date choisie n'affiche qu'une recitation par eleve
  const nombreRecitationsAffichees = dateFiltre
    ? recitationsGroupees.length
    : filteredRecitations.length;

  const indexDateCourante = datesDisponibles.findIndex((d) => d.cle === dateFiltre);
  // Sans date choisie, les fleches partent de la seance la plus recente
  const departDate = indexDateCourante === -1 ? 0 : indexDateCourante;

  // Les dates sont triees du plus recent au plus ancien : +1 recule dans le temps
  const allerDate = (pas: number) => {
    const cible = datesDisponibles[departDate + pas];
    if (cible) {
      setDateFiltre(cible.cle);
      setExpandedEleves(new Set());
    }
  };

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
            Aucune {mot} enregistrée
          </h3>
          <p className="text-gray-600">
            Commencez à noter les {mot}s de vos élèves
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

        {/* Date de seance : revoir la liste des eleves d'un jour passe */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
          <label htmlFor="date-select" className="text-sm font-medium">
            Date :
          </label>
          <Select
            value={datesDisponibles.some((date) => date.cle === dateFiltre) ? dateFiltre : 'derniere'}
            onValueChange={(value) => {
              setDateFiltre(value === 'derniere' ? '' : value);
              setExpandedEleves(new Set());
            }}
            disabled={isPending}
          >
            <SelectTrigger id="date-select" className="w-full sm:w-[250px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="derniere">Dernière {mot}</SelectItem>
              {datesDisponibles.map((date) => (
                <SelectItem key={date.cle} value={date.cle}>
                  {libelleJour(date.valeur)} ({date.nombre})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => allerDate(1)}
              disabled={isPending || departDate + 1 >= datesDisponibles.length}
              title="Séance plus ancienne"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => allerDate(-1)}
              disabled={isPending || !dateFiltre || departDate - 1 < 0}
              title="Séance plus récente"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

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
            {recitationsGroupees.length} élève{recitationsGroupees.length > 1 ? 's' : ''} ({nombreRecitationsAffichees} {mot}{nombreRecitationsAffichees > 1 ? 's' : ''})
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

      {/* Sauter a un eleve sans parcourir toute la liste */}
      <NavigateurEleves
        entrees={recitationsGroupees.map((groupe) => ({
          id: groupe.eleveId,
          label: `${groupe.elevePrenom} ${groupe.eleveNom}`,
        }))}
      />

      {/* Tableau */}
      <div className="rounded-xl border border-border overflow-hidden bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="min-w-[80px]">Date</TableHead>
              <TableHead className="min-w-[120px]">Élève</TableHead>
              <TableHead className="min-w-[100px]">Sourate</TableHead>
              <TableHead className="hidden sm:table-cell">Versets</TableHead>
              <TableHead className="min-w-[100px]">Note</TableHead>
              <TableHead className="min-w-[80px]">Remarque</TableHead>
              <TableHead className="w-[90px] text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {recitationsGroupees.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  {searchQuery || dateFiltre ? `Aucune ${mot} trouvée` : `Aucune ${mot} enregistrée`}
                </TableCell>
              </TableRow>
            ) : (
              recitationsGroupees.map((groupe) => {
                const isExpanded = expandedEleves.has(groupe.eleveId);
                const recitation = groupe.recitationAffichee;
                const noteConfig = NOTE_CONFIG[recitation.note];

                return (
                  <Fragment key={groupe.eleveId}>
                    {/* Ligne principale - Récitation de la date affichée */}
                    <TableRow
                      data-eleve-id={groupe.eleveId}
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
                          <VuChecks vu={recitation.vu_parent} />
                          {groupe.nombreRecitations > 1 && (
                            <Badge variant="secondary" className="ml-2 text-xs">
                              {groupe.nombreRecitations} {mot}s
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
                        {recitation.note_sur_20 != null && (
                          <span className="ml-2 text-sm font-semibold">{formaterNoteSur20(recitation.note_sur_20)}</span>
                        )}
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
                      <TableCell className="text-right">
                        <RecitationActions recitation={recitation} onDone={rechargerRecitations} />
                      </TableCell>
                    </TableRow>

                    {/* Lignes expandées - Historique */}
                    {isExpanded && groupe.toutesRecitations
                      .map((rec, index) => ({ rec, rang: groupe.nombreRecitations - index }))
                      .filter(({ rec }) => rec.id !== recitation.id)
                      .map(({ rec, rang }) => {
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
                              <span>↳ {mot.charAt(0).toUpperCase() + mot.slice(1)} #{rang}</span>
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
                            {rec.note_sur_20 != null && (
                              <span className="ml-2 text-sm font-semibold">{formaterNoteSur20(rec.note_sur_20)}</span>
                            )}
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
                          <TableCell className="text-right">
                            <RecitationActions recitation={rec} onDone={rechargerRecitations} />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </Fragment>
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
