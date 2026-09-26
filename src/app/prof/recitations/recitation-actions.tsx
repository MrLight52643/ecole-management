'use client';

import { useEffect, useState, useTransition } from 'react';
import { effacerPersistance, usePersistedState } from '@/hooks/use-persisted-state';
import { Pencil, Trash2, BookOpen, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  getElevesParClasse,
  modifierRecitation,
  supprimerRecitation,
  type NoteRecitation,
  type RecitationAvecDetails,
} from '@/lib/actions/recitations';
import { SOURATES, getNombreVersets } from '@/lib/data/sourates';

const NOTES: { value: NoteRecitation; label: string; color: string }[] = [
  { value: 'a_refaire', label: 'À refaire', color: 'bg-red-500 hover:bg-red-600' },
  { value: 'assez_bien', label: 'Assez bien', color: 'bg-orange-500 hover:bg-orange-600' },
  { value: 'bien', label: 'Bien', color: 'bg-yellow-500 hover:bg-yellow-600' },
  { value: 'tres_bien', label: 'Très bien', color: 'bg-blue-500 hover:bg-blue-600' },
  { value: 'excellent', label: 'Excellent', color: 'bg-green-500 hover:bg-green-600' },
];

type Props = {
  recitation: RecitationAvecDetails;
  onDone: () => void;
};

const CHAMPS = ['eleve', 'sourateDebut', 'sourateFin', 'versetDebut', 'versetFin', 'note', 'remarque'];

export default function RecitationActions({ recitation, onDone }: Props) {
  // Saisie conservee 5 min dans la session : un rafraichissement rouvre le formulaire rempli
  const cle = (champ: string) => `recitation-edit:${recitation.id}:${champ}`;
  const [open, setOpen] = usePersistedState(cle('open'), false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [eleveId, setEleveId] = usePersistedState(cle('eleve'), recitation.eleve_id);
  const [eleves, setEleves] = useState<{ id: string; prenom: string; nom: string }[]>([]);
  const [sourateDebutNumero, setSourateDebutNumero] = usePersistedState(cle('sourateDebut'), recitation.sourate_debut_numero.toString());
  const [sourateFinNumero, setSourateFinNumero] = usePersistedState(cle('sourateFin'), recitation.sourate_fin_numero.toString());
  const [versetDebut, setVersetDebut] = usePersistedState(cle('versetDebut'), recitation.verset_debut.toString());
  const [versetFin, setVersetFin] = usePersistedState(cle('versetFin'), recitation.verset_fin.toString());
  const [note, setNote] = usePersistedState<NoteRecitation>(cle('note'), recitation.note);
  const [remarque, setRemarque] = usePersistedState(cle('remarque'), recitation.remarque || '');

  useEffect(() => {
    if (!open) return;

    getElevesParClasse(recitation.classe_id).then((result) => {
      if (result.success && result.data) {
        setEleves(result.data);
      }
    });
  }, [open, recitation.classe_id]);

  const resetForm = () => {
    setEleveId(recitation.eleve_id);
    setSourateDebutNumero(recitation.sourate_debut_numero.toString());
    setSourateFinNumero(recitation.sourate_fin_numero.toString());
    setVersetDebut(recitation.verset_debut.toString());
    setVersetFin(recitation.verset_fin.toString());
    setNote(recitation.note);
    setRemarque(recitation.remarque || '');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!sourateDebutNumero || !sourateFinNumero || !versetDebut || !versetFin) {
      setError('Tous les champs sont obligatoires');
      return;
    }

    const vDebut = parseInt(versetDebut);
    const vFin = parseInt(versetFin);
    const sDebutNum = parseInt(sourateDebutNumero);
    const sFinNum = parseInt(sourateFinNumero);

    if (vDebut < 0 || vFin < 0) {
      setError('Versets invalides');
      return;
    }

    if (sFinNum < sDebutNum) {
      setError('La sourate de fin doit être >= à la sourate de début');
      return;
    }

    const sourateDebut = SOURATES.find(s => s.numero === sDebutNum);
    const sourateFin = SOURATES.find(s => s.numero === sFinNum);

    if (!sourateDebut || !sourateFin) {
      setError('Sourate invalide');
      return;
    }

    if (sDebutNum === sFinNum) {
      if (vFin < vDebut) {
        setError('Verset de fin doit être >= verset de début pour une même sourate');
        return;
      }
      if (vFin > sourateDebut.nombre_versets) {
        setError(`Cette sourate ne contient que ${sourateDebut.nombre_versets} versets`);
        return;
      }
    }

    if (vDebut > sourateDebut.nombre_versets) {
      setError(`${sourateDebut.nom_francais} ne contient que ${sourateDebut.nombre_versets} versets`);
      return;
    }

    if (vFin > sourateFin.nombre_versets) {
      setError(`${sourateFin.nom_francais} ne contient que ${sourateFin.nombre_versets} versets`);
      return;
    }

    startTransition(async () => {
      const result = await modifierRecitation(recitation.id, {
        eleveId,
        sourateDebutNumero: sDebutNum,
        sourateDebutNom: sourateDebut.nom_francais,
        sourateFinNumero: sFinNum,
        sourateFinNom: sourateFin.nom_francais,
        versetDebut: vDebut,
        versetFin: vFin,
        note,
        remarque: remarque.trim(),
      });

      if (!result.success) {
        setError(result.error || 'Erreur lors de la modification');
        return;
      }

      setOpen(false);
      CHAMPS.forEach((champ) => effacerPersistance(cle(champ)));
      onDone();
    });
  };

  const handleDelete = () => {
    startTransition(async () => {
      const result = await supprimerRecitation(recitation.id);

      if (result.success) {
        onDone();
      }
    });
  };

  return (
    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
      <Dialog open={open} onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) resetForm();
      }}>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0"
          onClick={() => setOpen(true)}
          title="Modifier"
        >
          <Pencil className="h-4 w-4" />
        </Button>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BookOpen className="h-6 w-6" />
              Modifier la récitation
            </DialogTitle>
            <DialogDescription>
              {recitation.eleve?.prenom} {recitation.eleve?.nom}
              {recitation.classe?.nom && ` — ${recitation.classe.nom}`}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="edit-eleve">Élève *</Label>
              <Select value={eleveId} onValueChange={setEleveId} disabled={isPending || eleves.length === 0}>
                <SelectTrigger id="edit-eleve">
                  <SelectValue placeholder="Sélectionnez l'élève" />
                </SelectTrigger>
                <SelectContent className="max-h-[300px]">
                  {eleves.map((eleve) => (
                    <SelectItem key={eleve.id} value={eleve.id}>
                      {eleve.prenom} {eleve.nom}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="edit-sourate-debut">Sourate de début *</Label>
              <Select
                value={sourateDebutNumero}
                onValueChange={(value) => {
                  setSourateDebutNumero(value);
                  if (parseInt(sourateFinNumero) < parseInt(value)) {
                    setSourateFinNumero(value);
                  }
                }}
                disabled={isPending}
              >
                <SelectTrigger id="edit-sourate-debut">
                  <SelectValue placeholder="Sélectionnez la sourate de début" />
                </SelectTrigger>
                <SelectContent className="max-h-[300px]">
                  {SOURATES.map((sourate) => (
                    <SelectItem key={sourate.numero} value={sourate.numero.toString()}>
                      {sourate.numero}. {sourate.nom_arabe} - {sourate.nom_francais}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="edit-sourate-fin">Sourate de fin *</Label>
              <Select value={sourateFinNumero} onValueChange={setSourateFinNumero} disabled={isPending}>
                <SelectTrigger id="edit-sourate-fin">
                  <SelectValue placeholder="Sélectionnez la sourate de fin" />
                </SelectTrigger>
                <SelectContent className="max-h-[300px]">
                  {SOURATES.filter((s) => s.numero >= parseInt(sourateDebutNumero)).map((sourate) => (
                    <SelectItem key={sourate.numero} value={sourate.numero.toString()}>
                      {sourate.numero}. {sourate.nom_arabe} - {sourate.nom_francais}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-verset-debut">Verset début *</Label>
                <Input
                  id="edit-verset-debut"
                  type="number"
                  min="0"
                  max={getNombreVersets(parseInt(sourateDebutNumero))}
                  value={versetDebut}
                  onChange={(e) => setVersetDebut(e.target.value)}
                  disabled={isPending}
                  required
                />
                <p className="text-xs text-gray-500 mt-1">
                  Dans {SOURATES.find(s => s.numero === parseInt(sourateDebutNumero))?.nom_francais} (
                  {getNombreVersets(parseInt(sourateDebutNumero))} versets)
                </p>
              </div>
              <div>
                <Label htmlFor="edit-verset-fin">Verset fin *</Label>
                <Input
                  id="edit-verset-fin"
                  type="number"
                  min="0"
                  max={getNombreVersets(parseInt(sourateFinNumero))}
                  value={versetFin}
                  onChange={(e) => setVersetFin(e.target.value)}
                  disabled={isPending}
                  required
                />
                <p className="text-xs text-gray-500 mt-1">
                  Dans {SOURATES.find(s => s.numero === parseInt(sourateFinNumero))?.nom_francais} (
                  {getNombreVersets(parseInt(sourateFinNumero))} versets)
                </p>
              </div>
            </div>

            <div>
              <Label>Note *</Label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mt-2">
                {NOTES.map((n) => (
                  <Button
                    key={n.value}
                    type="button"
                    variant={note === n.value ? 'default' : 'outline'}
                    className={note === n.value ? `${n.color} text-white` : ''}
                    onClick={() => setNote(n.value)}
                    disabled={isPending}
                  >
                    {n.label}
                  </Button>
                ))}
              </div>
            </div>

            <div>
              <Label htmlFor="edit-remarque">Remarque (optionnel)</Label>
              <Textarea
                id="edit-remarque"
                placeholder="Ex: Très bonne prononciation, à travailler le tajwid..."
                value={remarque}
                onChange={(e) => setRemarque(e.target.value)}
                rows={3}
                disabled={isPending}
              />
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-md p-3 flex items-start">
                <AlertCircle className="h-5 w-5 text-red-600 mr-2 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-red-800">{error}</p>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={isPending}
              >
                Annuler
              </Button>
              <Button
                type="submit"
                disabled={isPending || !sourateDebutNumero || !sourateFinNumero || !versetDebut || !versetFin}
              >
                {isPending ? 'Enregistrement...' : 'Enregistrer les modifications'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0" title="Supprimer">
            <Trash2 className="h-4 w-4 text-red-600" />
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmer la suppression</AlertDialogTitle>
            <AlertDialogDescription>
              Cette action est irréversible. Voulez-vous vraiment supprimer cette récitation ?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-red-600 hover:bg-red-700"
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
