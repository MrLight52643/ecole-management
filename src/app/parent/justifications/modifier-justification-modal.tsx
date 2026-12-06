'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { modifierJustification, rejustifierJustification } from '@/lib/actions/parent';
import { useRouter } from 'next/navigation';
import { AlertCircle } from 'lucide-react';

type Justification = {
  id: string;
  motif: string;
  pieces_jointes: any;
};

export default function ModifierJustificationModal({
  justification,
  onClose,
  mode = 'modifier',
}: {
  justification: Justification;
  onClose: () => void;
  mode?: 'modifier' | 'rejustifier';
}) {
  const rejustifier = mode === 'rejustifier';
  const [motif, setMotif] = useState(justification.motif);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!motif.trim()) {
      setError('Le motif est obligatoire');
      return;
    }

    if (!rejustifier && motif === justification.motif) {
      // Aucune modification
      onClose();
      return;
    }

    startTransition(async () => {
      const result = rejustifier
        ? await rejustifierJustification(justification.id, motif.trim())
        : await modifierJustification(justification.id, {
            motif: motif.trim(),
          });

      if (!result.success) {
        setError(result.error || 'Erreur lors de la modification');
        return;
      }

      // Succès
      onClose();
      router.refresh();
    });
  };

  return (
    <Dialog open={true} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>{rejustifier ? 'Rejustifier l\'absence' : 'Modifier la justification'}</DialogTitle>
          <DialogDescription>
            {rejustifier
              ? 'Complétez votre motif en tenant compte de la raison du refus. La demande sera de nouveau examinée.'
              : 'Vous pouvez modifier le motif tant que la justification n\'a pas été traitée'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="motif">Motif de l&apos;absence *</Label>
            <Textarea
              id="motif"
              value={motif}
              onChange={(e) => setMotif(e.target.value)}
              rows={4}
              disabled={isPending}
              required
              className="resize-none"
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
              onClick={onClose}
              disabled={isPending}
            >
              Annuler
            </Button>
            <Button type="submit" disabled={isPending || !motif.trim()}>
              {isPending ? 'Enregistrement...' : rejustifier ? 'Renvoyer' : 'Enregistrer'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
