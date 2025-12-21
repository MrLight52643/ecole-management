'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { EleveFormWizard } from './eleve-form-wizard';

export function CreateEleveButton() {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          + Ajouter un Élève
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-5xl max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader className="pb-4 border-b">
          <DialogTitle className="text-2xl">Nouvel Élève</DialogTitle>
          <DialogDescription>Remplissez les informations pour créer un nouvel élève</DialogDescription>
        </DialogHeader>
        <div className="overflow-y-auto flex-1 pr-2">
          <EleveFormWizard onSuccess={() => setOpen(false)} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
