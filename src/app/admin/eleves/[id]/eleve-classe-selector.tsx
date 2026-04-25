'use client';

import { useState, useTransition, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { updateEleve } from '@/lib/actions/eleves';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import type { GroupeAvecDetails } from '@/lib/actions/groupes';

interface EleveClasseSelectorProps {
  eleveId: string;
  classeIdActuel: string | null;
  nomClasseActuel: string | null;
  classes: GroupeAvecDetails[];
}

export function EleveClasseSelector({ eleveId, classeIdActuel, nomClasseActuel, classes }: EleveClasseSelectorProps) {
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [selectedClasseId, setSelectedClasseId] = useState<string>(classeIdActuel || 'non-affecte');

  // Synchroniser selectedClasseId avec classeIdActuel quand il change (après revalidation)
  useEffect(() => {
    setSelectedClasseId(classeIdActuel || 'non-affecte');
  }, [classeIdActuel]);

  const handleClasseChange = (value: string) => {
    const newClasseId = value === 'non-affecte' ? null : value;

    startTransition(async () => {
      const result = await updateEleve(eleveId, { classe_id: newClasseId });

      if (result.success) {
        setSelectedClasseId(value);
        toast({
          title: 'Classe mise à jour',
          description: value === 'non-affecte'
            ? 'L\'élève n\'est plus affecté à une classe'
            : 'La classe de l\'élève a été modifiée avec succès',
        });
      } else {
        toast({
          title: 'Erreur',
          description: result.error || 'Impossible de modifier la classe',
          variant: 'destructive',
        });
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Affectation Groupe/Classe</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          <div className="text-sm font-medium text-muted-foreground">Classe actuelle</div>
          <Select
            value={selectedClasseId}
            onValueChange={handleClasseChange}
            disabled={isPending}
          >
            <SelectTrigger className="w-full">
              <SelectValue>
                {isPending ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Mise à jour...
                  </span>
                ) : (
                  selectedClasseId === 'non-affecte'
                    ? 'Non affecté'
                    : classes.find(c => c.id === selectedClasseId)?.nom || nomClasseActuel || 'Sélectionner une classe'
                )}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="non-affecte">
                <span className="text-muted-foreground">Non affecté</span>
              </SelectItem>
              {classes.map((classe) => (
                <SelectItem key={classe.id} value={classe.id}>
                  <div className="flex items-center justify-between w-full">
                    <span>{classe.nom}</span>
                    {classe.niveau && (
                      <span className="text-xs text-muted-foreground ml-2">
                        {classe.niveau}
                      </span>
                    )}
                    <span className="text-xs text-muted-foreground ml-2">
                      ({classe.eleves_actifs}/{classe.capacite_max || '∞'})
                    </span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Modifiez la classe de l'élève en sélectionnant une nouvelle option
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
