'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { InlineEdit } from '@/components/ui/inline-edit';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { updateEleve } from '@/lib/actions/eleves';
import { useToast } from '@/hooks/use-toast';
import type { Tables } from '@/types/database.types';
import { useState } from 'react';
import { Edit2 } from 'lucide-react';
import { EleveStatutToggle } from './eleve-statut-toggle';
import { ElevePriseEnChargeToggle } from './eleve-prise-en-charge-toggle';
import { EleveAutorisationSortieToggle } from './eleve-autorisation-sortie-toggle';
import { dateLocale } from '@/lib/utils/dates';

type Eleve = Tables<'eleves'>;

interface EleveInscriptionSectionProps {
  eleve: Eleve;
}

const FORMULES = [
  'Coran Homme',
  'Coran Enfant',
  'Coran Femme Semaine',
  'Coran Femme Weekend',
  'Arabe Enfant',
  'Arabe Adulte'
] as const;

export function EleveInscriptionSection({ eleve }: EleveInscriptionSectionProps) {
  const { toast } = useToast();
  const [isEditingFormule, setIsEditingFormule] = useState(false);
  const [currentFormule, setCurrentFormule] = useState(eleve.formule_inscription);

  const handleUpdate = async (field: string, value: string) => {
    const result = await updateEleve(eleve.id, { [field]: value || null } as any);

    if (result.success) {
      if (field === 'formule_inscription') setCurrentFormule(value);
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
        <CardTitle>Inscription</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <div className="text-sm font-medium text-muted-foreground mb-2">Formule</div>
          {!isEditingFormule ? (
            <div
              className="group flex items-center gap-2 py-1 px-2 rounded cursor-pointer hover:bg-muted/50 transition-colors"
              onClick={() => setIsEditingFormule(true)}
            >
              <Badge className="flex-1">{currentFormule}</Badge>
              <Edit2 className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          ) : (
            <Select
              value={currentFormule ?? undefined}
              onValueChange={async (value) => {
                await handleUpdate('formule_inscription', value);
                setIsEditingFormule(false);
              }}
              onOpenChange={(open) => {
                if (!open) setIsEditingFormule(false);
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FORMULES.map((formule) => (
                  <SelectItem key={formule} value={formule}>
                    {formule}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        {eleve.date_inscription && (
          <div>
            <div className="text-sm font-medium text-muted-foreground">Date d'inscription</div>
            <InlineEdit
              value={formatDateForInput(eleve.date_inscription)}
              onSave={(val) => handleUpdate('date_inscription', val)}
              placeholder="Date d'inscription"
              type="text"
            />
            <div className="text-xs text-muted-foreground mt-1">
              {formatDate(eleve.date_inscription)}
            </div>
          </div>
        )}

        <div>
          <div className="text-sm font-medium text-muted-foreground mb-2">Statut</div>
          <div className="flex items-center gap-3">
            <Badge variant={eleve.actif ? 'default' : 'secondary'}>
              {eleve.actif ? 'Actif' : 'Inactif'}
            </Badge>
            <EleveStatutToggle eleveId={eleve.id} actifInitial={eleve.actif ?? false} />
          </div>
        </div>

        <div className="border-t pt-4 space-y-3">
          <ElevePriseEnChargeToggle
            eleveId={eleve.id}
            besoinPriseEnCharge={eleve.besoin_prise_en_charge || false}
            eleveNom={`${eleve.prenom} ${eleve.nom}`}
          />

          <EleveAutorisationSortieToggle
            eleveId={eleve.id}
            autorisationSortie={eleve.autorisation_sortie || false}
          />
        </div>
      </CardContent>
    </Card>
  );
}
