'use client';

import { useState, useTransition } from 'react';
import { CalendarClock, AlertCircle, Pencil } from 'lucide-react';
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
import {
  creerDevoirRecitation,
  modifierDevoirRecitation,
  type DevoirRecitation,
} from '@/lib/actions/recitations';
import { SOURATES, getNombreVersets } from '@/lib/data/sourates';
import { useRouter } from 'next/navigation';

function dansSeptJours(): string {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return d.toISOString().split('T')[0];
}

type Props =
  | {
      mode: 'create';
      eleveId: string;
      eleveNom: string;
      classeId: string;
      classeNom?: string;
    }
  | {
      mode: 'edit';
      devoir: DevoirRecitation;
      eleveNom: string;
    };

export default function DevoirRecitationDialog(props: Props) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const initial =
    props.mode === 'edit'
      ? {
          sourateDebutNumero: props.devoir.sourate_debut_numero.toString(),
          sourateFinNumero: props.devoir.sourate_fin_numero.toString(),
          versetDebut: props.devoir.verset_debut.toString(),
          versetFin: props.devoir.verset_fin.toString(),
          datePrevue: props.devoir.date_prevue,
          consignes: props.devoir.consignes || '',
        }
      : {
          sourateDebutNumero: '',
          sourateFinNumero: '',
          versetDebut: '',
          versetFin: '',
          datePrevue: dansSeptJours(),
          consignes: '',
        };

  const [sourateDebutNumero, setSourateDebutNumero] = useState(initial.sourateDebutNumero);
  const [sourateFinNumero, setSourateFinNumero] = useState(initial.sourateFinNumero);
  const [versetDebut, setVersetDebut] = useState(initial.versetDebut);
  const [versetFin, setVersetFin] = useState(initial.versetFin);
  const [datePrevue, setDatePrevue] = useState(initial.datePrevue);
  const [consignes, setConsignes] = useState(initial.consignes);
  const [error, setError] = useState<string | null>(null);

  const resetForm = () => {
    setSourateDebutNumero(initial.sourateDebutNumero);
    setSourateFinNumero(initial.sourateFinNumero);
    setVersetDebut(initial.versetDebut);
    setVersetFin(initial.versetFin);
    setDatePrevue(initial.datePrevue);
    setConsignes(initial.consignes);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!sourateDebutNumero || !sourateFinNumero || !versetDebut || !versetFin || !datePrevue) {
      setError('Tous les champs sont obligatoires');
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

    startTransition(async () => {
      const result =
        props.mode === 'create'
          ? await creerDevoirRecitation({
              eleveId: props.eleveId,
              classeId: props.classeId,
              sourateDebutNumero: sDebutNum,
              sourateDebutNom: sourateDebut.nom_francais,
              sourateFinNumero: sFinNum,
              sourateFinNom: sourateFin.nom_francais,
              versetDebut: vDebut,
              versetFin: vFin,
              datePrevue,
              consignes: consignes.trim() || undefined,
            })
          : await modifierDevoirRecitation(props.devoir.id, {
              sourateDebutNumero: sDebutNum,
              sourateDebutNom: sourateDebut.nom_francais,
              sourateFinNumero: sFinNum,
              sourateFinNom: sourateFin.nom_francais,
              versetDebut: vDebut,
              versetFin: vFin,
              datePrevue,
              consignes: consignes.trim() || undefined,
            });

      if (!result.success) {
        setError(result.error || 'Erreur lors de l\'enregistrement');
        return;
      }

      setOpen(false);
      router.refresh();
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) resetForm();
      }}
    >
      <DialogTrigger asChild>
        {props.mode === 'create' ? (
          <Button variant="outline" size="sm">
            <CalendarClock className="h-4 w-4 mr-2" />
            Donner un devoir
          </Button>
        ) : (
          <Button variant="ghost" size="sm">
            <Pencil className="h-4 w-4" />
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[550px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5" />
            {props.mode === 'create' ? 'Donner un devoir de récitation' : 'Modifier le devoir'}
          </DialogTitle>
          <DialogDescription>
            {props.eleveNom} — indiquez ce que l&apos;élève doit réciter pour la prochaine séance
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="date-prevue">Pour le *</Label>
            <Input
              id="date-prevue"
              type="date"
              value={datePrevue}
              onChange={(e) => setDatePrevue(e.target.value)}
              disabled={isPending}
              required
            />
          </div>

          <div>
            <Label htmlFor="devoir-sourate-debut">Sourate de début *</Label>
            <Select
              value={sourateDebutNumero}
              onValueChange={(value) => {
                setSourateDebutNumero(value);
                if (!sourateFinNumero) setSourateFinNumero(value);
              }}
              disabled={isPending}
            >
              <SelectTrigger id="devoir-sourate-debut">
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

          {sourateDebutNumero && (
            <div>
              <Label htmlFor="devoir-sourate-fin">Sourate de fin *</Label>
              <Select value={sourateFinNumero} onValueChange={setSourateFinNumero} disabled={isPending}>
                <SelectTrigger id="devoir-sourate-fin">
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
          )}

          {sourateDebutNumero && sourateFinNumero && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="devoir-verset-debut">Verset début *</Label>
                <Input
                  id="devoir-verset-debut"
                  type="number"
                  min="1"
                  max={getNombreVersets(parseInt(sourateDebutNumero))}
                  value={versetDebut}
                  onChange={(e) => setVersetDebut(e.target.value)}
                  disabled={isPending}
                  required
                />
              </div>
              <div>
                <Label htmlFor="devoir-verset-fin">Verset fin *</Label>
                <Input
                  id="devoir-verset-fin"
                  type="number"
                  min="1"
                  max={getNombreVersets(parseInt(sourateFinNumero))}
                  value={versetFin}
                  onChange={(e) => setVersetFin(e.target.value)}
                  disabled={isPending}
                  required
                />
              </div>
            </div>
          )}

          <div>
            <Label htmlFor="devoir-consignes">Consignes (optionnel)</Label>
            <Textarea
              id="devoir-consignes"
              placeholder="Ex: revoir le tajwid du verset 5, s'entraîner à voix haute..."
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
              disabled={isPending || !sourateDebutNumero || !sourateFinNumero || !versetDebut || !versetFin}
            >
              {isPending ? 'Enregistrement...' : props.mode === 'create' ? 'Assigner le devoir' : 'Enregistrer'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
