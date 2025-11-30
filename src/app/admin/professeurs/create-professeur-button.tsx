'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Plus } from 'lucide-react';
import { ProfesseurForm } from './professeur-form';

export function CreateProfesseurButton() {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Nouveau Professeur
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Nouveau Professeur</DialogTitle>
          <DialogDescription>
            Créer un nouveau professeur dans le système
          </DialogDescription>
        </DialogHeader>
        <ProfesseurForm onSuccess={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
