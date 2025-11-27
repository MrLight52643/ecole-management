'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { EleveForm } from '../eleve-form';
import type { Tables } from '@/types/database.types';

type Eleve = Tables<'eleves'>;

export function EditEleveButton({ eleve }: { eleve: Eleve }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          Modifier
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Modifier l'Élève</DialogTitle>
        </DialogHeader>
        <EleveForm eleve={eleve} onSuccess={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
