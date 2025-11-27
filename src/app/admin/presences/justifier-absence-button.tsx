'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { justifierAbsence } from '@/lib/actions/presences';
import { FileCheck } from 'lucide-react';

interface JustifierAbsenceButtonProps {
  presenceId: string;
  eleveNom: string;
}

export function JustifierAbsenceButton({ presenceId, eleveNom }: JustifierAbsenceButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [motif, setMotif] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!motif.trim()) {
      setError('Veuillez saisir un motif');
      return;
    }

    startTransition(async () => {
      const result = await justifierAbsence(presenceId, motif);

      if (result.success) {
        setOpen(false);
        setMotif('');
        router.refresh();
      } else {
        setError(result.error || 'Une erreur est survenue');
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <FileCheck className="h-4 w-4 mr-2" />
          Justifier
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Justifier l'absence</DialogTitle>
          <DialogDescription>
            Enregistrer le motif de l'absence de <strong>{eleveNom}</strong>
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-md text-sm">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="motif">Motif de l'absence *</Label>
            <Input
              id="motif"
              value={motif}
              onChange={(e) => setMotif(e.target.value)}
              placeholder="Ex: Rendez-vous médical, maladie..."
              disabled={isPending}
            />
          </div>

          <div className="flex items-center justify-end space-x-4 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              Annuler
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Enregistrement...' : 'Justifier'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
