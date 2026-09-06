'use client';

import { useState, useTransition } from 'react';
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
import { Textarea } from '@/components/ui/textarea';
import { declarerAbsencePrevue, getProchainesSeances, type SeanceDisponible } from '@/lib/actions/absences-prevues';
import { useRouter } from 'next/navigation';
import { Plus, AlertCircle } from 'lucide-react';

type Enfant = {
  id: string;
  prenom: string;
  nom: string;
};

export default function DeclarerAbsenceButton({ enfants }: { enfants: Enfant[] }) {
  const [open, setOpen] = useState(false);
  const [enfantId, setEnfantId] = useState<string>('');
  const [seances, setSeances] = useState<SeanceDisponible[]>([]);
  const [date, setDate] = useState<string>('');
  const [motif, setMotif] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loadingSeances, setLoadingSeances] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const handleEnfantChange = async (value: string) => {
    setEnfantId(value);
    setDate('');
    setSeances([]);
    setError(null);

    if (!value) return;

    setLoadingSeances(true);
    const result = await getProchainesSeances(value);
    setLoadingSeances(false);

    if (!result.success || !result.data) {
      setError(result.error || 'Erreur lors du chargement des séances');
      return;
    }

    setSeances(result.data);

    if (result.data.length === 0) {
      setError('Aucune séance disponible pour cet enfant');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!enfantId || !date || !motif.trim()) {
      setError('Tous les champs sont obligatoires');
      return;
    }

    startTransition(async () => {
      const result = await declarerAbsencePrevue({
        eleve_id: enfantId,
        date,
        motif: motif.trim(),
      });

      if (!result.success) {
        setError(result.error || 'Erreur lors de la déclaration');
        return;
      }

      setOpen(false);
      resetForm();
      router.refresh();
    });
  };

  const resetForm = () => {
    setEnfantId('');
    setDate('');
    setMotif('');
    setSeances([]);
    setError(null);
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
      setOpen(isOpen);
      if (!isOpen) resetForm();
    }}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Annoncer une absence
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Annoncer une absence</DialogTitle>
          <DialogDescription>
            L&apos;absence ne sera effective qu&apos;après validation par le professeur ou l&apos;administration
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="enfant">Enfant *</Label>
            <Select value={enfantId} onValueChange={handleEnfantChange} disabled={isPending}>
              <SelectTrigger id="enfant">
                <SelectValue placeholder="Sélectionnez un enfant" />
              </SelectTrigger>
              <SelectContent>
                {enfants.map((enfant) => (
                  <SelectItem key={enfant.id} value={enfant.id}>
                    {enfant.prenom} {enfant.nom}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {enfantId && (
            <div>
              <Label htmlFor="seance">Séance concernée *</Label>
              {loadingSeances ? (
                <p className="text-sm text-gray-500">Chargement des séances...</p>
              ) : seances.length === 0 ? (
                <p className="text-sm text-orange-600">Aucune séance disponible</p>
              ) : (
                <Select value={date} onValueChange={setDate} disabled={isPending}>
                  <SelectTrigger id="seance">
                    <SelectValue placeholder="Sélectionnez une séance" />
                  </SelectTrigger>
                  <SelectContent>
                    {seances.map((seance) => (
                      <SelectItem key={seance.date} value={seance.date}>
                        {new Date(`${seance.date}T00:00:00`).toLocaleDateString('fr-FR', {
                          weekday: 'long',
                          day: 'numeric',
                          month: 'long',
                        })}
                        {seance.heure_debut && ` - ${seance.heure_debut.slice(0, 5)}`}
                        {seance.heure_fin && `/${seance.heure_fin.slice(0, 5)}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}

          <div>
            <Label htmlFor="motif">Motif de l&apos;absence *</Label>
            <Textarea
              id="motif"
              placeholder="Ex: Rendez-vous médical, voyage familial..."
              value={motif}
              onChange={(e) => setMotif(e.target.value)}
              rows={4}
              disabled={isPending}
              required
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-md bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isPending}>
              Annuler
            </Button>
            <Button type="submit" disabled={isPending || !date}>
              {isPending ? 'Envoi...' : 'Envoyer la demande'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
