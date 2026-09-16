'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { InlineEdit } from '@/components/ui/inline-edit';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { updateEleve } from '@/lib/actions/eleves';
import { useToast } from '@/hooks/use-toast';
import type { Tables } from '@/types/database.types';
import { useState } from 'react';
import { Edit2 } from 'lucide-react';
import { dateLocale } from '@/lib/utils/dates';

type Eleve = Tables<'eleves'>;

interface EleveIdentiteSectionProps {
  eleve: Eleve;
}

export function EleveIdentiteSection({ eleve }: EleveIdentiteSectionProps) {
  const { toast } = useToast();
  const [isEditingSexe, setIsEditingSexe] = useState(false);
  const [currentSexe, setCurrentSexe] = useState(eleve.sexe);

  const handleUpdate = async (field: string, value: string) => {
    const result = await updateEleve(eleve.id, { [field]: value || null } as any);

    if (result.success) {
      if (field === 'sexe') setCurrentSexe(value);
      toast({
        title: 'Mise à jour réussie',
        description: 'Les informations ont été mises à jour.',
      });
    } else {
      toast({
        title: 'Erreur',
        description: result.error || 'Impossible de mettre à jour.',
        variant: 'destructive',
      });
      throw new Error(result.error);
    }
  };

  const formatDate = (date: string | Date) => {
    const d = date instanceof Date ? date : new Date(date);
    return d.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  };

  const formatDateForInput = (date: string | Date) => {
    if (date instanceof Date) {
      return dateLocale(date);
    }
    return String(date).split('T')[0];
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Identité</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <div className="text-sm font-medium text-muted-foreground">Prénom</div>
          <InlineEdit
            value={eleve.prenom || ''}
            onSave={(val) => handleUpdate('prenom', val)}
            placeholder="Prénom"
          />
        </div>

        <div>
          <div className="text-sm font-medium text-muted-foreground">Nom</div>
          <InlineEdit
            value={eleve.nom || ''}
            onSave={(val) => handleUpdate('nom', val)}
            placeholder="Nom"
          />
        </div>

        <div>
          <div className="text-sm font-medium text-muted-foreground">Date de naissance</div>
          <InlineEdit
            value={formatDateForInput(eleve.date_naissance)}
            onSave={(val) => handleUpdate('date_naissance', val)}
            placeholder="Date de naissance"
            type="text"
          />
          <div className="text-xs text-muted-foreground mt-1">
            {formatDate(eleve.date_naissance)}
          </div>
        </div>

        {eleve.lieu_naissance !== undefined && (
          <div>
            <div className="text-sm font-medium text-muted-foreground">Lieu de naissance</div>
            <InlineEdit
              value={eleve.lieu_naissance || ''}
              onSave={(val) => handleUpdate('lieu_naissance', val)}
              placeholder="Lieu de naissance"
            />
          </div>
        )}

        <div>
          <div className="text-sm font-medium text-muted-foreground mb-2">Sexe</div>
          {!isEditingSexe ? (
            <div
              className="group flex items-center gap-2 py-1 px-2 rounded cursor-pointer hover:bg-muted/50 transition-colors"
              onClick={() => setIsEditingSexe(true)}
            >
              <span className="flex-1">
                {currentSexe === 'M' ? 'Masculin' : 'Féminin'}
              </span>
              <Edit2 className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          ) : (
            <Select
              value={currentSexe || undefined}
              onValueChange={async (value) => {
                await handleUpdate('sexe', value);
                setIsEditingSexe(false);
              }}
              onOpenChange={(open) => {
                if (!open) setIsEditingSexe(false);
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="M">Masculin</SelectItem>
                <SelectItem value="F">Féminin</SelectItem>
              </SelectContent>
            </Select>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
