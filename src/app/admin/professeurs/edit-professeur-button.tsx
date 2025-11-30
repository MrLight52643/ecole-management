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
import { Edit2 } from 'lucide-react';
import { ProfesseurForm } from './professeur-form';
import type { Tables } from '@/types/database.types';

type Professeur = Tables<'professeurs'>;

interface EditProfesseurButtonProps {
  professeur: Professeur;
}

export function EditProfesseurButton({ professeur }: EditProfesseurButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <Edit2 className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Modifier Professeur</DialogTitle>
          <DialogDescription>
            Modifier les informations de {professeur.prenom} {professeur.nom}
          </DialogDescription>
        </DialogHeader>
        <ProfesseurForm professeur={professeur} onSuccess={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
