'use client';

import { useState, useTransition } from 'react';
import { Users, AlertCircle, CalendarClock, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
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
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { creerDevoirsRecitationClasse, getDevoirsRecitationClasse, type PlageSourate } from '@/lib/actions/recitations';
import { getClassesProfesseur, getElevesClasse, type ClasseProfesseur, type EleveClasse } from '@/lib/actions/professeur-classes';
import { SOURATES, getNombreVersets } from '@/lib/data/sourates';
import { useRouter } from 'next/navigation';
import { dateLocale } from '@/lib/utils/dates';

type SourateSupplementaire = { sourateNumero: string; versetDebut: string; versetFin: string };

function dansSeptJours(): string {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return dateLocale(d);
}

export default function DevoirClasseButton() {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const [classes, setClasses] = useState<ClasseProfesseur[]>([]);
  const [eleves, setEleves] = useState<EleveClasse[]>([]);
  const [elevesAvecDevoir, setElevesAvecDevoir] = useState<Set<string>>(new Set());
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [loadingEleves, setLoadingEleves] = useState(false);

  const [classeId, setClasseId] = useState('');
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [sourateDebutNumero, setSourateDebutNumero] = useState('');
  const [sourateFinNumero, setSourateFinNumero] = useState('');
  const [versetDebut, setVersetDebut] = useState('');
  const [versetFin, setVersetFin] = useState('');
  const [souratesSupp, setSouratesSupp] = useState<SourateSupplementaire[]>([]);
  const [datePrevue, setDatePrevue] = useState(dansSeptJours());
  const [consignes, setConsignes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const chargerClasses = async () => {
    setLoadingClasses(true);
    const result = await getClassesProfesseur();
    setLoadingClasses(false);

    if (result.success && result.data) {
      setClasses(result.data);
    } else {
      setError(result.error || 'Erreur lors du chargement des classes');
    }
  };

  // Élèves de la classe + repérage de ceux qui ont déjà un devoir en attente
  const handleClasseChange = async (value: string) => {
    setClasseId(value);
    setEleves([]);
    setSelection(new Set());
    setElevesAvecDevoir(new Set());
    setError(null);

    if (!value) return;

    setLoadingEleves(true);
    const [elevesResult, devoirsResult] = await Promise.all([
      getElevesClasse(value),
      getDevoirsRecitationClasse(value),
    ]);
    setLoadingEleves(false);

    if (!elevesResult.success || !elevesResult.data) {
      setError(elevesResult.error || 'Erreur lors du chargement des élèves');
      return;
    }

    const dejaServis = new Set(
      (devoirsResult.success && devoirsResult.data ? devoirsResult.data : [])
        .filter((d) => d.statut === 'a_faire')
        .map((d) => d.eleve_id)
    );

    setEleves(elevesResult.data);
    setElevesAvecDevoir(dejaServis);
    // Tout le monde est coché, sauf ceux qui ont déjà un devoir à faire
    setSelection(new Set(elevesResult.data.filter((e) => !dejaServis.has(e.id)).map((e) => e.id)));

    if (elevesResult.data.length === 0) {
      setError('Aucun élève dans cette classe');
    }
  };

  const toggleEleve = (eleveId: string) => {
    setSelection((prev) => {
      const next = new Set(prev);
      if (next.has(eleveId)) {
        next.delete(eleveId);
      } else {
        next.add(eleveId);
      }
      return next;
    });
  };

  const ajouterSourate = () => {
    setSouratesSupp((prev) => [...prev, { sourateNumero: '', versetDebut: '', versetFin: '' }]);
  };

  const majSourate = (index: number, valeurs: Partial<SourateSupplementaire>) => {
    setSouratesSupp((prev) => prev.map((ligne, i) => (i === index ? { ...ligne, ...valeurs } : ligne)));
  };

  const supprimerSourate = (index: number) => {
    setSouratesSupp((prev) => prev.filter((_, i) => i !== index));
  };

  const resetForm = () => {
    setClasseId('');
    setEleves([]);
    setElevesAvecDevoir(new Set());
    setSelection(new Set());
    setSourateDebutNumero('');
    setSourateFinNumero('');
    setVersetDebut('');
    setVersetFin('');
    setSouratesSupp([]);
    setDatePrevue(dansSeptJours());
    setConsignes('');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!classeId || selection.size === 0) {
      setError('Sélectionnez une classe et au moins un élève');
      return;
    }

    if (!sourateDebutNumero || !sourateFinNumero || !versetDebut || !versetFin || !datePrevue) {
      setError('Tous les champs du devoir sont obligatoires');
      return;
    }

    const sDebutNum = parseInt(sourateDebutNumero);
    const sFinNum = parseInt(sourateFinNumero);
    const vDebut = parseInt(versetDebut);
    const vFin = parseInt(versetFin);

    const sourateDebut = SOURATES.find((s) => s.numero === sDebutNum);
    const sourateFin = SOURATES.find((s) => s.numero === sFinNum);

    if (!sourateDebut || !sourateFin) {
      setError('Sourate invalide');
      return;
    }

    if (sFinNum < sDebutNum) {
      setError('La sourate de fin doit être >= à la sourate de début');
      return;
    }

    if (sDebutNum === sFinNum && vFin < vDebut) {
      setError('Verset de fin doit être >= verset de début pour une même sourate');
      return;
    }

    if (vDebut > sourateDebut.nombre_versets) {
      setError(`${sourateDebut.nom_francais} ne contient que ${sourateDebut.nombre_versets} versets`);
      return;
    }

    if (vFin > sourateFin.nombre_versets) {
      setError(`${sourateFin.nom_francais} ne contient que ${sourateFin.nombre_versets} versets`);
      return;
    }

    const plages: PlageSourate[] = [
      {
        sourateDebutNumero: sDebutNum,
        sourateDebutNom: sourateDebut.nom_francais,
        sourateFinNumero: sFinNum,
        sourateFinNom: sourateFin.nom_francais,
        versetDebut: vDebut,
        versetFin: vFin,
      },
    ];

    // Sourates supplementaires : une plage par sourate, elles n'ont pas besoin de se suivre
    for (const ligne of souratesSupp) {
      if (!ligne.sourateNumero || !ligne.versetDebut || !ligne.versetFin) {
        setError('Complétez les sourates supplémentaires, ou supprimez les lignes vides');
        return;
      }

      const numero = parseInt(ligne.sourateNumero);
      const sourate = SOURATES.find((s) => s.numero === numero);

      if (!sourate) {
        setError('Sourate supplémentaire invalide');
        return;
      }

      const lvDebut = parseInt(ligne.versetDebut);
      const lvFin = parseInt(ligne.versetFin);

      if (lvFin < lvDebut) {
        setError(`${sourate.nom_francais} : verset de fin doit être >= verset de début`);
        return;
      }

      if (lvFin > sourate.nombre_versets) {
        setError(`${sourate.nom_francais} ne contient que ${sourate.nombre_versets} versets`);
        return;
      }

      plages.push({
        sourateDebutNumero: numero,
        sourateDebutNom: sourate.nom_francais,
        sourateFinNumero: numero,
        sourateFinNom: sourate.nom_francais,
        versetDebut: lvDebut,
        versetFin: lvFin,
      });
    }

    startTransition(async () => {
      const result = await creerDevoirsRecitationClasse({
        eleveIds: Array.from(selection),
        classeId,
        plages,
        datePrevue,
        consignes: consignes.trim() || undefined,
      });

      if (!result.success) {
        setError(result.error || 'Erreur lors de la création des devoirs');
        return;
      }

      setOpen(false);
      resetForm();
      router.refresh();
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (isOpen) {
          chargerClasses();
        } else {
          resetForm();
        }
      }}
    >
      <DialogTrigger asChild>
        <Button size="lg" variant="outline">
          <Users className="h-5 w-5 mr-2" />
          Devoir pour la classe
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarClock className="h-6 w-6" />
            Devoir de récitation pour la classe
          </DialogTitle>
          <DialogDescription>
            Donnez le même devoir à toute la classe pour la semaine prochaine — décochez les élèves à exclure
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Sélection Classe */}
          <div>
            <Label htmlFor="devoir-classe">Classe *</Label>
            {loadingClasses ? (
              <p className="text-sm text-gray-500 py-2">Chargement de vos classes...</p>
            ) : classes.length === 0 ? (
              <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3">
                <p className="text-sm text-yellow-800">Aucune classe affectée</p>
              </div>
            ) : (
              <Select value={classeId} onValueChange={handleClasseChange} disabled={isPending}>
                <SelectTrigger id="devoir-classe">
                  <SelectValue placeholder="Sélectionnez une classe" />
                </SelectTrigger>
                <SelectContent>
                  {classes.map((classe) => (
                    <SelectItem key={classe.id} value={classe.id}>
                      {classe.nom}
                      {classe.niveau && ` - ${classe.niveau}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Sélection des élèves */}
          {classeId && (
            <div>
              <div className="flex items-center justify-between">
                <Label>
                  Élèves ({selection.size}/{eleves.length})
                </Label>
                <div className="flex gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelection(new Set(eleves.map((el) => el.id)))}
                    disabled={isPending || eleves.length === 0}
                  >
                    Tout cocher
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelection(new Set())}
                    disabled={isPending || selection.size === 0}
                  >
                    Tout décocher
                  </Button>
                </div>
              </div>

              {loadingEleves ? (
                <p className="text-sm text-gray-500">Chargement des élèves...</p>
              ) : (
                <div className="max-h-[220px] overflow-y-auto border rounded-md divide-y">
                  {eleves.map((eleve) => (
                    <label
                      key={eleve.id}
                      className="flex items-center gap-3 p-2 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800"
                    >
                      <Checkbox
                        checked={selection.has(eleve.id)}
                        onCheckedChange={() => toggleEleve(eleve.id)}
                        disabled={isPending}
                      />
                      <span className="text-sm flex-1">
                        {eleve.prenom} {eleve.nom}
                      </span>
                      {elevesAvecDevoir.has(eleve.id) && (
                        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                          Devoir déjà donné
                        </Badge>
                      )}
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Date */}
          <div>
            <Label htmlFor="devoir-classe-date">Pour le *</Label>
            <Input
              id="devoir-classe-date"
              type="date"
              value={datePrevue}
              onChange={(e) => setDatePrevue(e.target.value)}
              disabled={isPending}
              required
            />
          </div>

          {/* Sourates */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="devoir-classe-sourate-debut">Sourate de début *</Label>
              <Select
                value={sourateDebutNumero}
                onValueChange={(value) => {
                  setSourateDebutNumero(value);
                  if (!sourateFinNumero || parseInt(sourateFinNumero) < parseInt(value)) {
                    setSourateFinNumero(value);
                  }
                }}
                disabled={isPending}
              >
                <SelectTrigger id="devoir-classe-sourate-debut">
                  <SelectValue placeholder="Sourate" />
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
              <Label htmlFor="devoir-classe-sourate-fin">Sourate de fin *</Label>
              <Select
                value={sourateFinNumero}
                onValueChange={setSourateFinNumero}
                disabled={isPending || !sourateDebutNumero}
              >
                <SelectTrigger id="devoir-classe-sourate-fin">
                  <SelectValue placeholder="Sourate" />
                </SelectTrigger>
                <SelectContent className="max-h-[300px]">
                  {SOURATES.filter((s) => s.numero >= parseInt(sourateDebutNumero || '1')).map((sourate) => (
                    <SelectItem key={sourate.numero} value={sourate.numero.toString()}>
                      {sourate.numero}. {sourate.nom_arabe} - {sourate.nom_francais}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Versets */}
          {sourateDebutNumero && sourateFinNumero && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="devoir-classe-verset-debut">Verset début *</Label>
                <Input
                  id="devoir-classe-verset-debut"
                  type="number"
                  min="1"
                  max={getNombreVersets(parseInt(sourateDebutNumero))}
                  value={versetDebut}
                  onChange={(e) => setVersetDebut(e.target.value)}
                  disabled={isPending}
                  required
                  placeholder="1"
                />
              </div>
              <div>
                <Label htmlFor="devoir-classe-verset-fin">Verset fin *</Label>
                <Input
                  id="devoir-classe-verset-fin"
                  type="number"
                  min="1"
                  max={getNombreVersets(parseInt(sourateFinNumero))}
                  value={versetFin}
                  onChange={(e) => setVersetFin(e.target.value)}
                  disabled={isPending}
                  required
                  placeholder={getNombreVersets(parseInt(sourateFinNumero)).toString()}
                />
              </div>
            </div>
          )}

          {/* Sourates supplémentaires : pour les sourates qui ne se suivent pas */}
          <div>
            <div className="flex items-center justify-between">
              <Label>Autres sourates (optionnel)</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={ajouterSourate}
                disabled={isPending}
              >
                <Plus className="h-4 w-4 mr-1" />
                Ajouter une sourate
              </Button>
            </div>

            {souratesSupp.length === 0 ? (
              <p className="text-xs text-gray-500">
                Pour donner en plus des sourates qui ne se suivent pas
              </p>
            ) : (
              <div className="space-y-2 mt-1">
                {souratesSupp.map((ligne, index) => (
                  <div key={index} className="flex items-end gap-2">
                    <div className="flex-1 min-w-0">
                      <Select
                        value={ligne.sourateNumero}
                        onValueChange={(value) =>
                          majSourate(index, {
                            sourateNumero: value,
                            versetDebut: '1',
                            versetFin: getNombreVersets(parseInt(value)).toString(),
                          })
                        }
                        disabled={isPending}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Sourate" />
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
                    <Input
                      type="number"
                      min="1"
                      max={ligne.sourateNumero ? getNombreVersets(parseInt(ligne.sourateNumero)) : undefined}
                      value={ligne.versetDebut}
                      onChange={(e) => majSourate(index, { versetDebut: e.target.value })}
                      disabled={isPending || !ligne.sourateNumero}
                      className="w-20"
                      placeholder="v. dèb"
                    />
                    <Input
                      type="number"
                      min="1"
                      max={ligne.sourateNumero ? getNombreVersets(parseInt(ligne.sourateNumero)) : undefined}
                      value={ligne.versetFin}
                      onChange={(e) => majSourate(index, { versetFin: e.target.value })}
                      disabled={isPending || !ligne.sourateNumero}
                      className="w-20"
                      placeholder="v. fin"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => supprimerSourate(index)}
                      disabled={isPending}
                    >
                      <Trash2 className="h-4 w-4 text-red-600" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Consignes */}
          <div>
            <Label htmlFor="devoir-classe-consignes">Consignes (optionnel)</Label>
            <Textarea
              id="devoir-classe-consignes"
              placeholder="Ex: revoir le tajwid, s'entraîner à voix haute..."
              value={consignes}
              onChange={(e) => setConsignes(e.target.value)}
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
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isPending}>
              Annuler
            </Button>
            <Button
              type="submit"
              disabled={
                isPending ||
                selection.size === 0 ||
                !sourateDebutNumero ||
                !sourateFinNumero ||
                !versetDebut ||
                !versetFin
              }
            >
              {isPending
                ? 'Enregistrement...'
                : souratesSupp.length > 0
                  ? `Donner le devoir (${selection.size} élèves x ${souratesSupp.length + 1} sourates)`
                  : `Donner le devoir (${selection.size})`}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
