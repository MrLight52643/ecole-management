'use client';

import { useEffect, useState, useTransition } from 'react';
import { usePersistedState } from '@/hooks/use-persisted-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  getPunitionsClassesProfesseur,
  modifierPunition,
  supprimerPunition,
  validerPunition,
  type PunitionClasse,
} from '@/lib/actions/comportement';
import { useToast } from '@/hooks/use-toast';
import { VuChecks } from '@/components/shared/vu-checks';
import { CheckCircle2, Pencil, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

const STATUTS = [
  { value: 'en_attente', label: 'En attente' },
  { value: 'effectuee', label: 'Effectuées' },
  { value: 'toutes', label: 'Toutes' },
];

export default function PunitionsListe() {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [punitions, setPunitions] = useState<PunitionClasse[]>([]);
  const [loading, setLoading] = useState(true);
  // Filtres et saisie conserves 5 min dans la session (rafraichissement, mise a jour)
  const [statutFilter, setStatutFilter] = usePersistedState('punitions:statut', 'en_attente');
  const [auteurFilter, setAuteurFilter] = usePersistedState('punitions:auteur', 'tous');
  const [monProfesseurId, setMonProfesseurId] = useState<string | null>(null);

  const [punitionActive, setPunitionActive] = usePersistedState<PunitionClasse | null>('punitions:active', null);
  const [modifierOpen, setModifierOpen] = usePersistedState('punitions:modifierOpen', false);
  const [validerOpen, setValiderOpen] = usePersistedState('punitions:validerOpen', false);
  const [supprimerOpen, setSupprimerOpen] = useState(false);
  const [formType, setFormType] = usePersistedState<'petite' | 'grosse'>('punitions:formType', 'petite');
  const [formDescription, setFormDescription] = usePersistedState('punitions:formDescription', '');
  const [noteExecution, setNoteExecution] = usePersistedState('punitions:noteExecution', '');

  const charger = async () => {
    setLoading(true);
    const result = await getPunitionsClassesProfesseur();

    if (result.success && result.data) {
      setPunitions(result.data.punitions);
      setMonProfesseurId(result.data.monProfesseurId);
    } else {
      toast({ title: 'Erreur', description: result.error, variant: 'destructive' });
    }
    setLoading(false);
  };

  useEffect(() => {
    charger();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtrees = punitions.filter((p) => {
    const matchStatut = statutFilter === 'toutes' || p.statut === statutFilter;
    const matchAuteur = auteurFilter === 'tous' || p.professeur_id === monProfesseurId;
    return matchStatut && matchAuteur;
  });

  const nomEleve = (punition: PunitionClasse) =>
    `${punition.eleve?.prenom || ''} ${punition.eleve?.nom || ''}`.trim();

  const ouvrirModification = (punition: PunitionClasse) => {
    setPunitionActive(punition);
    setFormType(punition.type_punition === 'grosse' ? 'grosse' : 'petite');
    setFormDescription(punition.description);
    setModifierOpen(true);
  };

  const confirmerModification = () => {
    if (!punitionActive) return;

    startTransition(async () => {
      const result = await modifierPunition(punitionActive.id, {
        type_punition: formType,
        description: formDescription,
      });

      if (result.success) {
        toast({ title: 'Punition modifiée' });
        setModifierOpen(false);
        charger();
      } else {
        toast({ title: 'Erreur', description: result.error, variant: 'destructive' });
      }
    });
  };

  const ouvrirValidation = (punition: PunitionClasse) => {
    setPunitionActive(punition);
    setNoteExecution('');
    setValiderOpen(true);
  };

  const confirmerValidation = () => {
    if (!punitionActive) return;

    startTransition(async () => {
      const result = await validerPunition(punitionActive.id, noteExecution);

      if (result.success) {
        toast({
          title: 'Punition validée',
          description: `La punition de ${nomEleve(punitionActive)} est marquée comme effectuée.`,
        });
        setValiderOpen(false);
        charger();
      } else {
        toast({ title: 'Erreur', description: result.error, variant: 'destructive' });
      }
    });
  };

  const confirmerSuppression = () => {
    if (!punitionActive) return;

    startTransition(async () => {
      const result = await supprimerPunition(punitionActive.id);

      if (result.success) {
        toast({ title: 'Punition supprimée' });
        setSupprimerOpen(false);
        charger();
      } else {
        toast({ title: 'Erreur', description: result.error, variant: 'destructive' });
      }
    });
  };

  if (loading) {
    return <p className="text-sm text-gray-500 py-8 text-center">Chargement...</p>;
  }

  return (
    <div className="space-y-4">
      {/* Filtres */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Select value={statutFilter} onValueChange={setStatutFilter}>
          <SelectTrigger className="w-full sm:w-[220px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUTS.map((statut) => (
              <SelectItem key={statut.value} value={statut.value}>
                {statut.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {monProfesseurId && (
          <Select value={auteurFilter} onValueChange={setAuteurFilter}>
            <SelectTrigger className="w-full sm:w-[220px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="tous">Tous les professeurs</SelectItem>
              <SelectItem value="moi">Données par moi</SelectItem>
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Liste */}
      {filtrees.length === 0 ? (
        <p className="text-sm text-gray-500 py-8 text-center">Aucune punition</p>
      ) : (
        <div className="space-y-3">
          {filtrees.map((punition) => (
            <div
              key={punition.id}
              className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold flex items-center gap-2">
                    {nomEleve(punition)}
                    <VuChecks vu={punition.vu_parent} />
                  </p>
                  {punition.classe?.nom && (
                    <Badge variant="secondary">{punition.classe.nom}</Badge>
                  )}
                  <Badge variant={punition.type_punition === 'grosse' ? 'destructive' : 'outline'}>
                    {punition.type_punition === 'grosse' ? 'Grosse punition' : 'Petite punition'}
                  </Badge>
                  {punition.statut === 'effectuee' ? (
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                      Effectuée
                    </Badge>
                  ) : punition.statut === 'annulee' ? (
                    <Badge variant="outline">Annulée</Badge>
                  ) : (
                    <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200">
                      En attente
                    </Badge>
                  )}
                  {punition.recitation_id ? (
                    <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
                      Récitation à refaire
                    </Badge>
                  ) : punition.seuil_atteint > 0 ? (
                    <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">
                      Seuil atteint : {punition.seuil_atteint} points
                    </Badge>
                  ) : punition.deduction_id ? (
                    <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                      Retrait de points
                    </Badge>
                  ) : null}
                </div>
                <p className="text-sm text-gray-700 dark:text-gray-300">{punition.description}</p>
                {punition.deduction && (
                  <p className="text-xs text-gray-600">
                    Suite à : {punition.deduction.motif} (−{punition.deduction.points_deduits} points)
                  </p>
                )}
                <p className="text-xs text-gray-500">
                  {punition.professeur && `Par ${punition.professeur.prenom} ${punition.professeur.nom} · `}
                  Donnée le {format(new Date(punition.date_punition), 'dd/MM/yyyy', { locale: fr })}
                  {punition.date_execution &&
                    ` · effectuée le ${format(new Date(punition.date_execution), 'dd/MM/yyyy', { locale: fr })}`}
                </p>
                {punition.note_execution && (
                  <p className="text-xs text-gray-500">Note : {punition.note_execution}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {punition.statut === 'en_attente' && (
                  <Button
                    size="sm"
                    className="bg-green-600 hover:bg-green-700"
                    onClick={() => ouvrirValidation(punition)}
                    disabled={isPending}
                  >
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    Valider
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => ouvrirModification(punition)}
                  disabled={isPending}
                >
                  <Pencil className="h-4 w-4 mr-2" />
                  Modifier
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    setPunitionActive(punition);
                    setSupprimerOpen(true);
                  }}
                  disabled={isPending}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Supprimer
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="text-sm text-muted-foreground">
        {filtrees.length} punition{filtrees.length > 1 ? 's' : ''} sur {punitions.length}
      </p>

      {/* Dialog modification */}
      <Dialog open={modifierOpen} onOpenChange={setModifierOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Modifier la punition</DialogTitle>
            <DialogDescription>{punitionActive && nomEleve(punitionActive)}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label htmlFor="modif-type">Type</Label>
              <Select
                value={formType}
                onValueChange={(value) => setFormType(value as 'petite' | 'grosse')}
                disabled={isPending}
              >
                <SelectTrigger id="modif-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="petite">Petite punition</SelectItem>
                  <SelectItem value="grosse">Grosse punition</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="modif-description">Punition à faire</Label>
              <Textarea
                id="modif-description"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                rows={3}
                disabled={isPending}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setModifierOpen(false)} disabled={isPending}>
              Annuler
            </Button>
            <Button onClick={confirmerModification} disabled={isPending || !formDescription.trim()}>
              {isPending ? 'Enregistrement...' : 'Enregistrer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog validation */}
      <Dialog open={validerOpen} onOpenChange={setValiderOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Valider la punition</DialogTitle>
            <DialogDescription>
              {punitionActive && nomEleve(punitionActive)} — la punition sera marquée comme effectuée aujourd&apos;hui.
            </DialogDescription>
          </DialogHeader>

          <div>
            <Label htmlFor="note-execution">Note (optionnel)</Label>
            <Textarea
              id="note-execution"
              placeholder="Ex: Récitée correctement"
              value={noteExecution}
              onChange={(e) => setNoteExecution(e.target.value)}
              rows={2}
              disabled={isPending}
            />
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setValiderOpen(false)} disabled={isPending}>
              Annuler
            </Button>
            <Button
              onClick={confirmerValidation}
              disabled={isPending}
              className="bg-green-600 hover:bg-green-700"
            >
              {isPending ? 'Validation...' : 'Marquer comme effectuée'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation suppression */}
      <AlertDialog open={supprimerOpen} onOpenChange={setSupprimerOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-red-600">Supprimer cette punition ?</AlertDialogTitle>
            <div className="text-sm text-muted-foreground">
              La punition de {punitionActive && nomEleve(punitionActive)} sera définitivement supprimée et
              n&apos;apparaîtra plus chez les parents.
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmerSuppression}
              disabled={isPending}
              className="bg-red-600 hover:bg-red-700"
            >
              Oui, supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
