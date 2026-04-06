'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { deleteEleve } from '@/lib/actions/eleves';

export function DeleteEleveButtonOp({
  eleveId,
  eleveNom,
  redirectUrl,
}: {
  eleveId: string;
  eleveNom: string;
  redirectUrl: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const handleDelete = () => {
    setError(null);

    startTransition(async () => {
      const result = await deleteEleve(eleveId);

      if (result.success) {
        setOpen(false);
        router.push(redirectUrl);
        router.refresh();
      } else {
        setError(result.error || 'Une erreur est survenue');
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="destructive">
          Désactiver
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Désactiver l&apos;élève</DialogTitle>
          <DialogDescription>
            Êtes-vous sûr de vouloir désactiver <strong>{eleveNom}</strong> ?
            <br />
            <br />
            L&apos;élève sera marqué comme inactif et n&apos;apparaîtra plus dans la liste principale.
            Cette action peut être annulée en réactivant l&apos;élève.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-md text-sm">
            {error}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={isPending}>
            Annuler
          </Button>
          <Button variant="destructive" onClick={handleDelete} disabled={isPending}>
            {isPending ? 'Désactivation...' : 'Désactiver'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
