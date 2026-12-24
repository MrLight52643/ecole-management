'use client';

import { useState, useEffect } from 'react';
import { format, addDays, subDays } from 'date-fns';
import { fr } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, Calendar, Plus, BookOpen, FileText, Pencil, Trash2, Eye, EyeOff, Loader2, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import {
  getRecitationsParDate,
  creerRecitation,
  modifierRecitation,
  supprimerRecitation,
  creerEvaluationArabe,
  modifierEvaluationArabe,
  supprimerEvaluationArabe,
  supprimerToutesRecitationsParDate,
  getClasses,
  getElevesParClasse,
  getProfesseurs,
  getOrganisationType,
  type RecitationOuEvaluation,
  type NoteRecitation,
} from '@/lib/actions/recitations';
import { VuChecks } from '@/components/shared/vu-checks';
import { formaterNoteSur20 } from '@/lib/utils/note-sur-20';

const NOTES_OPTIONS: { value: NoteRecitation; label: string; color: string }[] = [
  { value: 'a_refaire', label: 'À refaire', color: 'bg-red-600' },
  { value: 'assez_bien', label: 'Assez bien', color: 'bg-orange-500' },
  { value: 'bien', label: 'Bien', color: 'bg-blue-500' },
  { value: 'tres_bien', label: 'Très bien', color: 'bg-green-600' },
  { value: 'excellent', label: 'Excellent', color: 'bg-purple-600' },
];

export default function AdminRecitationsPage() {
  const [dateSelectionnee, setDateSelectionnee] = useState<Date>(new Date());
  const [recitationsParClasse, setRecitationsParClasse] = useState<Record<string, RecitationOuEvaluation[]>>({});
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState<Record<string, boolean>>({});

  // Type d'organisation (coran ou arabe)
  const [organisationType, setOrganisationType] = useState<'coran' | 'arabe' | null>(null);

  // Données pour les modals
  const [classes, setClasses] = useState<{ id: string; nom: string }[]>([]);
  const [eleves, setEleves] = useState<{ id: string; prenom: string; nom: string }[]>([]);
  const [professeurs, setProfesseurs] = useState<{ id: string; prenom: string; nom: string }[]>([]);

  // Modals states
  const [openCreateCoran, setOpenCreateCoran] = useState(false);
  const [openCreateArabe, setOpenCreateArabe] = useState(false);
  const [openEditCoran, setOpenEditCoran] = useState(false);
  const [openEditArabe, setOpenEditArabe] = useState(false);
  const [selectedItem, setSelectedItem] = useState<RecitationOuEvaluation | null>(null);
  const [showDeleteAllDialog, setShowDeleteAllDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Form states
  const [formCoran, setFormCoran] = useState({
    eleveId: '',
    classeId: '',
    professeurId: '',
    sourateDebutNumero: '',
    sourateDebutNom: '',
    sourateFinNumero: '',
    sourateFinNom: '',
    versetDebut: '',
    versetFin: '',
    note: '' as NoteRecitation | '',
    remarque: '',
  });

  const [formArabe, setFormArabe] = useState({
    eleveId: '',
    classeId: '',
    professeurId: '',
    appreciation: '',
    commentaire: '',
  });

  // Charger les données initiales
  useEffect(() => {
    chargerDonneesInitiales();
  }, []);

  // Charger les récitations quand la date change
  useEffect(() => {
    chargerRecitations();
  }, [dateSelectionnee]);

  async function chargerDonneesInitiales() {
    const [resultClasses, resultProfs, resultOrgType] = await Promise.all([
      getClasses(),
      getProfesseurs(),
      getOrganisationType(),
    ]);

    if (resultClasses.success && resultClasses.data) {
      setClasses(resultClasses.data);
    }

    if (resultProfs.success && resultProfs.data) {
      setProfesseurs(resultProfs.data);
    }

    if (resultOrgType.success && resultOrgType.data !== undefined) {
      setOrganisationType(resultOrgType.data);
    }
  }

  async function chargerRecitations() {
    setLoading(true);
    const dateStr = format(dateSelectionnee, 'yyyy-MM-dd');
    const result = await getRecitationsParDate(dateStr);
    setLoading(false);

    if (result.success && result.data) {
      setRecitationsParClasse(result.data);
    } else {
      toast.error(result.error || 'Erreur de chargement');
      setRecitationsParClasse({});
    }
  }

  async function handleClasseChange(classeId: string, formType: 'coran' | 'arabe') {
    if (!classeId) {
      setEleves([]);
      return;
    }

    const result = await getElevesParClasse(classeId);
    if (result.success && result.data) {
      setEleves(result.data);
    }
  }

  function handlePreviousDay() {
    setDateSelectionnee(subDays(dateSelectionnee, 1));
  }

  function handleNextDay() {
    setDateSelectionnee(addDays(dateSelectionnee, 1));
  }

  function toggleShowAll(classeNom: string) {
    setShowAll(prev => ({ ...prev, [classeNom]: !prev[classeNom] }));
  }

  function resetFormCoran() {
    setFormCoran({
      eleveId: '',
      classeId: '',
      professeurId: '',
      sourateDebutNumero: '',
      sourateDebutNom: '',
      sourateFinNumero: '',
      sourateFinNom: '',
      versetDebut: '',
      versetFin: '',
      note: '',
      remarque: '',
    });
    setEleves([]);
  }

  function resetFormArabe() {
    setFormArabe({
      eleveId: '',
      classeId: '',
      professeurId: '',
      appreciation: '',
      commentaire: '',
    });
    setEleves([]);
  }

  async function handleCreateCoran(e: React.FormEvent) {
    e.preventDefault();

    if (!formCoran.eleveId || !formCoran.classeId || !formCoran.note) {
      toast.error('Veuillez remplir tous les champs obligatoires');
      return;
    }

    const result = await creerRecitation({
      eleveId: formCoran.eleveId,
      classeId: formCoran.classeId,
      sourateDebutNumero: parseInt(formCoran.sourateDebutNumero),
      sourateDebutNom: formCoran.sourateDebutNom,
      sourateFinNumero: parseInt(formCoran.sourateFinNumero),
      sourateFinNom: formCoran.sourateFinNom,
      versetDebut: parseInt(formCoran.versetDebut),
      versetFin: parseInt(formCoran.versetFin),
      note: formCoran.note as NoteRecitation,
      remarque: formCoran.remarque || undefined,
    });

    if (result.success) {
      toast.success('Récitation créée');
      setOpenCreateCoran(false);
      resetFormCoran();
      chargerRecitations();
    } else {
      toast.error(result.error || 'Erreur');
    }
  }

  async function handleCreateArabe(e: React.FormEvent) {
    e.preventDefault();

    if (!formArabe.eleveId || !formArabe.classeId || !formArabe.appreciation) {
      toast.error('Veuillez remplir tous les champs obligatoires');
      return;
    }

    const result = await creerEvaluationArabe({
      eleveId: formArabe.eleveId,
      classeId: formArabe.classeId,
      appreciation: formArabe.appreciation,
      commentaire: formArabe.commentaire || undefined,
      dateEvaluation: format(dateSelectionnee, 'yyyy-MM-dd'),
    });

    if (result.success) {
      toast.success('Évaluation créée');
      setOpenCreateArabe(false);
      resetFormArabe();
      chargerRecitations();
    } else {
      toast.error(result.error || 'Erreur');
    }
  }

  function openEdit(item: RecitationOuEvaluation) {
    setSelectedItem(item);

    if (item.type === 'coran') {
      setFormCoran({
        eleveId: item.eleve_id,
        classeId: item.classe_id,
        professeurId: item.professeur_id,
        sourateDebutNumero: item.sourate_debut_numero.toString(),
        sourateDebutNom: item.sourate_debut_nom,
        sourateFinNumero: item.sourate_fin_numero.toString(),
        sourateFinNom: item.sourate_fin_nom,
        versetDebut: item.verset_debut.toString(),
        versetFin: item.verset_fin.toString(),
        note: item.note,
        remarque: item.remarque || '',
      });
      setOpenEditCoran(true);
    } else {
      setFormArabe({
        eleveId: item.eleve_id,
        classeId: item.classe_id,
        professeurId: item.professeur_id,
        appreciation: item.appreciation,
        commentaire: item.commentaire || '',
      });
      setOpenEditArabe(true);
    }
  }

  async function handleEditCoran(e: React.FormEvent) {
    e.preventDefault();

    if (!selectedItem) return;

    if (!formCoran.note) {
      toast.error('Veuillez remplir tous les champs obligatoires');
      return;
    }

    const result = await modifierRecitation(selectedItem.id, {
      sourateDebutNumero: parseInt(formCoran.sourateDebutNumero),
      sourateDebutNom: formCoran.sourateDebutNom,
      sourateFinNumero: parseInt(formCoran.sourateFinNumero),
      sourateFinNom: formCoran.sourateFinNom,
      versetDebut: parseInt(formCoran.versetDebut),
      versetFin: parseInt(formCoran.versetFin),
      note: formCoran.note as NoteRecitation,
      remarque: formCoran.remarque,
    });

    if (result.success) {
      toast.success('Récitation modifiée');
      setOpenEditCoran(false);
      setSelectedItem(null);
      resetFormCoran();
      chargerRecitations();
    } else {
      toast.error(result.error || 'Erreur');
    }
  }

  async function handleEditArabe(e: React.FormEvent) {
    e.preventDefault();

    if (!selectedItem) return;

    if (!formArabe.appreciation) {
      toast.error('Veuillez remplir tous les champs obligatoires');
      return;
    }

    const result = await modifierEvaluationArabe(selectedItem.id, {
      appreciation: formArabe.appreciation,
      commentaire: formArabe.commentaire,
    });

    if (result.success) {
      toast.success('Évaluation modifiée');
      setOpenEditArabe(false);
      setSelectedItem(null);
      resetFormArabe();
      chargerRecitations();
    } else {
      toast.error(result.error || 'Erreur');
    }
  }

  async function handleDelete(item: RecitationOuEvaluation) {
    const result = item.type === 'coran'
      ? await supprimerRecitation(item.id)
      : await supprimerEvaluationArabe(item.id);

    if (result.success) {
      toast.success('Supprimé avec succès');
      chargerRecitations();
    } else {
      toast.error(result.error || 'Erreur');
    }
  }

  async function handleDeleteAll() {
    setIsDeleting(true);
    const dateStr = format(dateSelectionnee, 'yyyy-MM-dd');
    const result = await supprimerToutesRecitationsParDate(dateStr);
    setIsDeleting(false);

    if (result.success) {
      toast.success(`${result.data?.count || 0} entrée(s) supprimée(s)`);
      setShowDeleteAllDialog(false);
      chargerRecitations();
    } else {
      toast.error(result.error || 'Erreur lors de la suppression');
    }
  }

  const classesNoms = Object.keys(recitationsParClasse);
  const totalRecitations = Object.values(recitationsParClasse).reduce((sum, arr) => sum + arr.length, 0);

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* En-tête avec switcher de date */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-2xl">Récitations & Évaluations</CardTitle>
              <CardDescription>Gestion des récitations Coran et évaluations arabe par date</CardDescription>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="outline" size="icon" onClick={handlePreviousDay}>
                <ChevronLeft className="h-4 w-4" />
              </Button>

              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="min-w-[200px] justify-start">
                    <Calendar className="h-4 w-4 mr-2" />
                    {format(dateSelectionnee, 'dd MMMM yyyy', { locale: fr })}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <CalendarComponent
                    mode="single"
                    selected={dateSelectionnee}
                    onSelect={(date) => date && setDateSelectionnee(date)}
                    locale={fr}
                  />
                </PopoverContent>
              </Popover>

              <Button variant="outline" size="icon" onClick={handleNextDay}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-blue-600" />
              <span className="text-sm font-medium">Total : {totalRecitations} entrées</span>
            </div>
            <div className="flex gap-2 ml-auto">
              {/* Bouton Supprimer tout - visible si des entrées existent */}
              {totalRecitations > 0 && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setShowDeleteAllDialog(true)}
                  disabled={isDeleting}
                >
                  {isDeleting ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4 mr-2" />
                  )}
                  Supprimer tout ({totalRecitations})
                </Button>
              )}
              {/* Bouton Récitation Coran - visible pour tous */}
              <Dialog open={openCreateCoran} onOpenChange={(open) => {
                setOpenCreateCoran(open);
                if (!open) resetFormCoran();
              }}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Récitation Coran
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Créer une récitation Coran</DialogTitle>
                    <DialogDescription>Enregistrer une nouvelle récitation pour un élève</DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleCreateCoran} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label>Classe *</Label>
                        <Select
                          value={formCoran.classeId}
                          onValueChange={(val) => {
                            setFormCoran({ ...formCoran, classeId: val });
                            handleClasseChange(val, 'coran');
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Sélectionner..." />
                          </SelectTrigger>
                          <SelectContent>
                            {classes.map(c => (
                              <SelectItem key={c.id} value={c.id}>{c.nom}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label>Élève *</Label>
                        <Select
                          value={formCoran.eleveId}
                          onValueChange={(val) => setFormCoran({ ...formCoran, eleveId: val })}
                          disabled={!formCoran.classeId}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Sélectionner..." />
                          </SelectTrigger>
                          <SelectContent>
                            {eleves.map(e => (
                              <SelectItem key={e.id} value={e.id}>{e.prenom} {e.nom}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div>
                      <Label>Professeur *</Label>
                      <Select
                        value={formCoran.professeurId}
                        onValueChange={(val) => setFormCoran({ ...formCoran, professeurId: val })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Sélectionner..." />
                        </SelectTrigger>
                        <SelectContent>
                          {professeurs.map(p => (
                            <SelectItem key={p.id} value={p.id}>{p.prenom} {p.nom}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label>Sourate début - N° *</Label>
                        <Input
                          type="number"
                          min="1"
                          max="114"
                          value={formCoran.sourateDebutNumero}
                          onChange={(e) => setFormCoran({ ...formCoran, sourateDebutNumero: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <Label>Sourate début - Nom *</Label>
                        <Input
                          value={formCoran.sourateDebutNom}
                          onChange={(e) => setFormCoran({ ...formCoran, sourateDebutNom: e.target.value })}
                          placeholder="Ex: Al-Fatiha"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label>Sourate fin - N° *</Label>
                        <Input
                          type="number"
                          min="1"
                          max="114"
                          value={formCoran.sourateFinNumero}
                          onChange={(e) => setFormCoran({ ...formCoran, sourateFinNumero: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <Label>Sourate fin - Nom *</Label>
                        <Input
                          value={formCoran.sourateFinNom}
                          onChange={(e) => setFormCoran({ ...formCoran, sourateFinNom: e.target.value })}
                          placeholder="Ex: Al-Fatiha"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label>Verset début *</Label>
                        <Input
                          type="number"
                          min="0"
                          value={formCoran.versetDebut}
                          onChange={(e) => setFormCoran({ ...formCoran, versetDebut: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <Label>Verset fin *</Label>
                        <Input
                          type="number"
                          min="0"
                          value={formCoran.versetFin}
                          onChange={(e) => setFormCoran({ ...formCoran, versetFin: e.target.value })}
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <Label>Note *</Label>
                      <Select
                        value={formCoran.note}
                        onValueChange={(val) => setFormCoran({ ...formCoran, note: val as NoteRecitation })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Sélectionner..." />
                        </SelectTrigger>
                        <SelectContent>
                          {NOTES_OPTIONS.map(opt => (
                            <SelectItem key={opt.value} value={opt.value}>
                              <div className="flex items-center gap-2">
                                <div className={`w-3 h-3 rounded-full ${opt.color}`} />
                                {opt.label}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label>Remarque</Label>
                      <Textarea
                        value={formCoran.remarque}
                        onChange={(e) => setFormCoran({ ...formCoran, remarque: e.target.value })}
                        rows={3}
                        placeholder="Commentaire optionnel..."
                      />
                    </div>

                    <DialogFooter>
                      <Button type="button" variant="outline" onClick={() => setOpenCreateCoran(false)}>
                        Annuler
                      </Button>
                      <Button type="submit">Créer</Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>

              {/* Bouton Évaluation Arabe - visible seulement pour l'organisation "arabe" */}
              {organisationType === 'arabe' && (
              <Dialog open={openCreateArabe} onOpenChange={(open) => {
                setOpenCreateArabe(open);
                if (!open) resetFormArabe();
              }}>
                <DialogTrigger asChild>
                  <Button variant="outline">
                    <Plus className="h-4 w-4 mr-2" />
                    Évaluation Arabe
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Créer une évaluation arabe</DialogTitle>
                    <DialogDescription>Enregistrer une nouvelle évaluation pour un élève</DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleCreateArabe} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label>Classe *</Label>
                        <Select
                          value={formArabe.classeId}
                          onValueChange={(val) => {
                            setFormArabe({ ...formArabe, classeId: val });
                            handleClasseChange(val, 'arabe');
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Sélectionner..." />
                          </SelectTrigger>
                          <SelectContent>
                            {classes.map(c => (
                              <SelectItem key={c.id} value={c.id}>{c.nom}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label>Élève *</Label>
                        <Select
                          value={formArabe.eleveId}
                          onValueChange={(val) => setFormArabe({ ...formArabe, eleveId: val })}
                          disabled={!formArabe.classeId}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Sélectionner..." />
                          </SelectTrigger>
                          <SelectContent>
                            {eleves.map(e => (
                              <SelectItem key={e.id} value={e.id}>{e.prenom} {e.nom}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div>
                      <Label>Professeur *</Label>
                      <Select
                        value={formArabe.professeurId}
                        onValueChange={(val) => setFormArabe({ ...formArabe, professeurId: val })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Sélectionner..." />
                        </SelectTrigger>
                        <SelectContent>
                          {professeurs.map(p => (
                            <SelectItem key={p.id} value={p.id}>{p.prenom} {p.nom}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label>Appréciation *</Label>
                      <Input
                        value={formArabe.appreciation}
                        onChange={(e) => setFormArabe({ ...formArabe, appreciation: e.target.value })}
                        placeholder="Ex: Très bien, Bon, À améliorer..."
                        required
                      />
                    </div>

                    <div>
                      <Label>Commentaire</Label>
                      <Textarea
                        value={formArabe.commentaire}
                        onChange={(e) => setFormArabe({ ...formArabe, commentaire: e.target.value })}
                        rows={3}
                        placeholder="Commentaire optionnel..."
                      />
                    </div>

                    <DialogFooter>
                      <Button type="button" variant="outline" onClick={() => setOpenCreateArabe(false)}>
                        Annuler
                      </Button>
                      <Button type="submit">Créer</Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Affichage par classe */}
      {loading ? (
        <Card>
          <CardContent className="p-6">
            <p className="text-sm text-gray-500">Chargement...</p>
          </CardContent>
        </Card>
      ) : classesNoms.length === 0 ? (
        <Card>
          <CardContent className="p-6">
            <div className="text-center py-8 text-gray-500">
              <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" />
              <p>Aucune récitation pour cette date</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Tabs defaultValue={classesNoms[0]} className="w-full">
          <TabsList className="w-full justify-start overflow-x-auto">
            {classesNoms.map(classeNom => (
              <TabsTrigger key={classeNom} value={classeNom}>
                {classeNom} ({recitationsParClasse[classeNom].length})
              </TabsTrigger>
            ))}
          </TabsList>

          {classesNoms.map(classeNom => {
            const items = recitationsParClasse[classeNom];
            const itemsAffichees = showAll[classeNom] ? items : items.slice(0, 3);

            return (
              <TabsContent key={classeNom} value={classeNom}>
                <Card>
                  <CardContent className="p-6 space-y-4">
                    {itemsAffichees.map(item => (
                      <div
                        key={item.id}
                        className="border rounded-lg p-4 hover:bg-gray-50 transition-colors"
                      >
                        <div className="flex items-start justify-between">
                          <div className="space-y-2 flex-1">
                            <div className="flex items-center gap-2">
                              {item.type === 'coran' ? (
                                <BookOpen className="h-5 w-5 text-blue-600" />
                              ) : (
                                <FileText className="h-5 w-5 text-purple-600" />
                              )}
                              <span className="font-semibold">
                                {(item as any).eleve?.prenom} {(item as any).eleve?.nom}
                              </span>
                              <Badge variant="outline" className="ml-2">
                                {item.type === 'coran' ? 'Coran' : 'Arabe'}
                              </Badge>
                              {item.type === 'coran' && item.type_seance === 'revision' && (
                                <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">
                                  Révision
                                </Badge>
                              )}
                              {item.type === 'coran' && <VuChecks vu={item.vu_parent} />}
                            </div>

                            {item.type === 'coran' ? (
                              <>
                                <p className="text-sm text-gray-700">
                                  <span className="font-medium">Sourate :</span>{' '}
                                  {(item as any).sourate_debut_nom} ({(item as any).sourate_debut_numero}) →{' '}
                                  {(item as any).sourate_fin_nom} ({(item as any).sourate_fin_numero})
                                </p>
                                <p className="text-sm text-gray-700">
                                  <span className="font-medium">Versets :</span>{' '}
                                  {(item as any).verset_debut} → {(item as any).verset_fin}
                                </p>
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-medium">Note :</span>
                                  {(() => {
                                    const noteOpt = NOTES_OPTIONS.find(n => n.value === (item as any).note);
                                    return noteOpt ? (
                                      <Badge className={`${noteOpt.color} text-white`}>
                                        {noteOpt.label}
                                      </Badge>
                                    ) : (
                                      <Badge>{(item as any).note}</Badge>
                                    );
                                  })()}
                                  {(item as any).note_sur_20 != null && (
                                    <span className="text-sm font-semibold">{formaterNoteSur20((item as any).note_sur_20)}</span>
                                  )}
                                </div>
                                {(item as any).remarque && (
                                  <p className="text-sm text-gray-600 italic">
                                    {(item as any).remarque}
                                  </p>
                                )}
                              </>
                            ) : (
                              <>
                                <p className="text-sm text-gray-700">
                                  <span className="font-medium">Appréciation :</span>{' '}
                                  <Badge variant="secondary">{(item as any).appreciation}</Badge>
                                </p>
                                {(item as any).commentaire && (
                                  <p className="text-sm text-gray-600 italic">
                                    {(item as any).commentaire}
                                  </p>
                                )}
                              </>
                            )}

                            <p className="text-xs text-gray-500">
                              Par {(item as any).professeur?.prenom} {(item as any).professeur?.nom}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <Button variant="ghost" size="sm" onClick={() => openEdit(item)}>
                              <Pencil className="h-4 w-4" />
                            </Button>

                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="sm">
                                  <Trash2 className="h-4 w-4 text-red-600" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Confirmer la suppression</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Cette action est irréversible. Voulez-vous vraiment supprimer cette{' '}
                                    {item.type === 'coran' ? 'récitation' : 'évaluation'} ?
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Annuler</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => handleDelete(item)}
                                    className="bg-red-600 hover:bg-red-700"
                                  >
                                    Supprimer
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </div>
                      </div>
                    ))}

                    {items.length > 3 && (
                      <Button
                        variant="outline"
                        onClick={() => toggleShowAll(classeNom)}
                        className="w-full"
                      >
                        {showAll[classeNom] ? (
                          <>
                            <EyeOff className="h-4 w-4 mr-2" />
                            Afficher moins
                          </>
                        ) : (
                          <>
                            <Eye className="h-4 w-4 mr-2" />
                            Afficher tout ({items.length - 3} de plus)
                          </>
                        )}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            );
          })}
        </Tabs>
      )}

      {/* Dialog de confirmation pour supprimer tout */}
      <AlertDialog open={showDeleteAllDialog} onOpenChange={setShowDeleteAllDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100">
                <AlertTriangle className="h-6 w-6 text-red-600" />
              </div>
              <AlertDialogTitle className="text-xl">
                Supprimer toutes les entrées ?
              </AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-base">
              Cette action est irréversible. Voulez-vous vraiment supprimer toutes les récitations et évaluations du{' '}
              <strong>{format(dateSelectionnee, 'dd MMMM yyyy', { locale: fr })}</strong> ?
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="my-4">
            <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded">
              <p className="text-sm font-semibold text-red-800 mb-2">
                Attention :
              </p>
              <ul className="space-y-1.5 text-sm text-red-700">
                <li className="flex items-start gap-2">
                  <span className="text-red-500 font-bold mt-0.5">•</span>
                  <span>Cette action supprimera {totalRecitations} entrée(s)</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-red-500 font-bold mt-0.5">•</span>
                  <span>Toutes les récitations Coran seront supprimées</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-red-500 font-bold mt-0.5">•</span>
                  <span>Toutes les évaluations Arabe seront supprimées</span>
                </li>
              </ul>
            </div>
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteAll}
              disabled={isDeleting}
              className="bg-red-600 hover:bg-red-700"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Suppression...
                </>
              ) : (
                'Supprimer tout'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog édition récitation Coran */}
      <Dialog open={openEditCoran} onOpenChange={(open) => {
        setOpenEditCoran(open);
        if (!open) {
          setSelectedItem(null);
          resetFormCoran();
        }
      }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Modifier la récitation</DialogTitle>
            <DialogDescription>
              {(selectedItem as any)?.eleve?.prenom} {(selectedItem as any)?.eleve?.nom}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditCoran} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Sourate début - N° *</Label>
                <Input
                  type="number"
                  min="1"
                  max="114"
                  value={formCoran.sourateDebutNumero}
                  onChange={(e) => setFormCoran({ ...formCoran, sourateDebutNumero: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label>Sourate début - Nom *</Label>
                <Input
                  value={formCoran.sourateDebutNom}
                  onChange={(e) => setFormCoran({ ...formCoran, sourateDebutNom: e.target.value })}
                  placeholder="Ex: Al-Fatiha"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Sourate fin - N° *</Label>
                <Input
                  type="number"
                  min="1"
                  max="114"
                  value={formCoran.sourateFinNumero}
                  onChange={(e) => setFormCoran({ ...formCoran, sourateFinNumero: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label>Sourate fin - Nom *</Label>
                <Input
                  value={formCoran.sourateFinNom}
                  onChange={(e) => setFormCoran({ ...formCoran, sourateFinNom: e.target.value })}
                  placeholder="Ex: Al-Fatiha"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Verset début *</Label>
                <Input
                  type="number"
                  min="1"
                  value={formCoran.versetDebut}
                  onChange={(e) => setFormCoran({ ...formCoran, versetDebut: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label>Verset fin *</Label>
                <Input
                  type="number"
                  min="1"
                  value={formCoran.versetFin}
                  onChange={(e) => setFormCoran({ ...formCoran, versetFin: e.target.value })}
                  required
                />
              </div>
            </div>

            <div>
              <Label>Note *</Label>
              <Select
                value={formCoran.note}
                onValueChange={(val) => setFormCoran({ ...formCoran, note: val as NoteRecitation })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner..." />
                </SelectTrigger>
                <SelectContent>
                  {NOTES_OPTIONS.map(opt => (
                    <SelectItem key={opt.value} value={opt.value}>
                      <div className="flex items-center gap-2">
                        <div className={`w-3 h-3 rounded-full ${opt.color}`} />
                        {opt.label}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Remarque</Label>
              <Textarea
                value={formCoran.remarque}
                onChange={(e) => setFormCoran({ ...formCoran, remarque: e.target.value })}
                rows={3}
                placeholder="Commentaire optionnel..."
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpenEditCoran(false)}>
                Annuler
              </Button>
              <Button type="submit">Enregistrer</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog édition évaluation Arabe */}
      <Dialog open={openEditArabe} onOpenChange={(open) => {
        setOpenEditArabe(open);
        if (!open) {
          setSelectedItem(null);
          resetFormArabe();
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Modifier l&apos;évaluation arabe</DialogTitle>
            <DialogDescription>
              {(selectedItem as any)?.eleve?.prenom} {(selectedItem as any)?.eleve?.nom}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditArabe} className="space-y-4">
            <div>
              <Label>Appréciation *</Label>
              <Input
                value={formArabe.appreciation}
                onChange={(e) => setFormArabe({ ...formArabe, appreciation: e.target.value })}
                placeholder="Ex: Très bien, Bon, À améliorer..."
                required
              />
            </div>

            <div>
              <Label>Commentaire</Label>
              <Textarea
                value={formArabe.commentaire}
                onChange={(e) => setFormArabe({ ...formArabe, commentaire: e.target.value })}
                rows={3}
                placeholder="Commentaire optionnel..."
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpenEditArabe(false)}>
                Annuler
              </Button>
              <Button type="submit">Enregistrer</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
