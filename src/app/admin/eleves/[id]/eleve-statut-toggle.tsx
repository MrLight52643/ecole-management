'use client';

import { useState, useTransition, useEffect } from 'react';
import { Switch } from '@/components/ui/switch';
import { updateEleve } from '@/lib/actions/eleves';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';

interface EleveStatutToggleProps {
  eleveId: string;
  actifInitial: boolean;
}

export function EleveStatutToggle({ eleveId, actifInitial }: EleveStatutToggleProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [actif, setActif] = useState(actifInitial);

  // Synchroniser actif avec actifInitial quand il change (après revalidation)
  useEffect(() => {
    setActif(actifInitial);
  }, [actifInitial]);

  const handleToggle = (checked: boolean) => {
    startTransition(async () => {
      const result = await updateEleve(eleveId, { actif: checked });

      if (result.success) {
        toast({
          title: 'Statut mis à jour',
          description: checked
            ? 'L\'élève a été activé avec succès'
            : 'L\'élève a été désactivé avec succès',
        });
        // Le useEffect synchronisera automatiquement l'état après revalidatePath
      } else {
        toast({
          title: 'Erreur',
          description: result.error || 'Impossible de modifier le statut',
          variant: 'destructive',
        });
      }
    });
  };

  return (
    <div className="flex items-center space-x-2">
      {isPending ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Switch
          checked={actif}
          onCheckedChange={handleToggle}
          disabled={isPending}
        />
      )}
      <span className="text-sm text-muted-foreground">
        {actif ? 'Actif' : 'Inactif'}
      </span>
    </div>
  );
}
