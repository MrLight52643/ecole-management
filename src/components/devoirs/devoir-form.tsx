'use client';

import { useState, useEffect } from 'react';
import { effacerPersistance, ecrirePersistance, lirePersistance } from '@/hooks/use-persisted-state';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { devoirSchema, type DevoirFormData, devoirDefaultValues } from '@/lib/validations/devoir';
import { createDevoir, updateDevoir } from '@/lib/actions/devoirs';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import type { Tables } from '@/types/database.types';

type Eleve = Tables<'eleves'> & { classe_nom?: string | null };
type Classe = Tables<'classes'>;

interface DevoirFormProps {
  devoir?: any; // Devoir existant pour édition
  eleves: Eleve[];
  classes: Classe[];
  onSuccess?: () => void;
  onCancel?: () => void;
  // Cle de session : la saisie survit 5 min a un rafraichissement ou une mise a jour
  persistKey?: string;
}

export function DevoirForm({
  devoir,
  eleves,
  classes,
  onSuccess,
  onCancel,
  persistKey,
}: DevoirFormProps) {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<DevoirFormData>({
    resolver: zodResolver(devoirSchema),
    defaultValues: devoir
      ? {
          titre: devoir.titre,
          description: devoir.description || '',
          note: devoir.note || '',
          deadline: devoir.deadline ? new Date(devoir.deadline).toISOString().slice(0, 16) : '',
          assignation_type: devoir.eleve_id ? 'eleve' : 'classe',
          eleve_id: devoir.eleve_id || null,
          classe_id: devoir.classe_id || null,
        }
      : devoirDefaultValues,
  });

  const assignationType = watch('assignation_type');

  // Préparer les options pour les Combobox
  // La classe leve l'ambiguite entre homonymes (des groupes portent le meme nom d'une filiere a l'autre)
  const elevesOptions: ComboboxOption[] = eleves.map((eleve) => ({
    value: eleve.id,
    label: eleve.classe_nom
      ? `${eleve.prenom} ${eleve.nom} — ${eleve.classe_nom}`
      : `${eleve.prenom} ${eleve.nom}`,
  }));

  const classesOptions: ComboboxOption[] = classes.map((classe) => ({
    value: classe.id,
    label: classe.nom,
  }));

  // Réinitialiser l'assignation quand le type change
  useEffect(() => {
    if (assignationType === 'eleve') {
      setValue('classe_id', null);
    } else {
      setValue('eleve_id', null);
    }
  }, [assignationType, setValue]);

  useEffect(() => {
    if (!persistKey) return;
    const brouillon = lirePersistance<DevoirFormData>(persistKey);
    if (brouillon) reset(brouillon);
    const { unsubscribe } = watch((valeurs) => ecrirePersistance(persistKey, valeurs));
    return unsubscribe;
  }, [persistKey, reset, watch]);

  const onSubmit = async (data: DevoirFormData) => {
    setIsSubmitting(true);

    try {
      const result = devoir
        ? await updateDevoir(devoir.id, data)
        : await createDevoir(data);

      if (result.success) {
        toast({
          title: 'Succès',
          description: devoir
            ? 'Le devoir a été modifié'
            : 'Le devoir a été créé',
        });
        if (persistKey) effacerPersistance(persistKey);
        onSuccess?.();
      } else {
        toast({
          title: 'Erreur',
          description: result.error || 'Une erreur est survenue',
          variant: 'destructive',
        });
      }
    } catch (error) {
      toast({
        title: 'Erreur',
        description: 'Une erreur inattendue est survenue',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Titre */}
      <div>
        <Label htmlFor="titre">Titre du devoir *</Label>
        <Input
          id="titre"
          {...register('titre')}
          placeholder="Ex: Apprendre Sourate Al-Fatiha"
        />
        {errors.titre && (
          <p className="text-sm text-red-600 mt-1">{errors.titre.message}</p>
        )}
      </div>

      {/* Description */}
      <div>
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          {...register('description')}
          placeholder="Détails du devoir (optionnel)"
          rows={4}
        />
        {errors.description && (
          <p className="text-sm text-red-600 mt-1">{errors.description.message}</p>
        )}
      </div>

      {/* Note */}
      <div>
        <Label htmlFor="note">Note / Commentaire</Label>
        <Textarea
          id="note"
          {...register('note')}
          placeholder="Note ou commentaire sur le devoir (optionnel)"
          rows={3}
        />
        {errors.note && (
          <p className="text-sm text-red-600 mt-1">{errors.note.message}</p>
        )}
      </div>

      {/* Deadline */}
      <div>
        <Label htmlFor="deadline">Date limite (optionnelle)</Label>
        <Input
          id="deadline"
          type="datetime-local"
          {...register('deadline')}
        />
        {errors.deadline && (
          <p className="text-sm text-red-600 mt-1">{errors.deadline.message}</p>
        )}
      </div>

      {/* Type d'assignation */}
      <div>
        <Label htmlFor="assignation_type">Assigner à *</Label>
        <Select
          value={assignationType}
          onValueChange={(value: 'eleve' | 'classe') =>
            setValue('assignation_type', value)
          }
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="classe">Toute une classe</SelectItem>
            <SelectItem value="eleve">Un élève individuel</SelectItem>
          </SelectContent>
        </Select>
        {errors.assignation_type && (
          <p className="text-sm text-red-600 mt-1">
            {errors.assignation_type.message}
          </p>
        )}
      </div>

      {/* Sélection classe */}
      {assignationType === 'classe' && (
        <div>
          <Label htmlFor="classe_id">Classe *</Label>
          <Combobox
            options={classesOptions}
            value={watch('classe_id') || ''}
            onValueChange={(value) => setValue('classe_id', value)}
            placeholder="Sélectionner une classe"
            searchPlaceholder="Rechercher une classe..."
            emptyText="Aucune classe trouvée."
          />
          {errors.classe_id && (
            <p className="text-sm text-red-600 mt-1">{errors.classe_id.message}</p>
          )}
        </div>
      )}

      {/* Sélection élève */}
      {assignationType === 'eleve' && (
        <div>
          <Label htmlFor="eleve_id">Élève *</Label>
          <Combobox
            options={elevesOptions}
            value={watch('eleve_id') || ''}
            onValueChange={(value) => setValue('eleve_id', value)}
            placeholder="Sélectionner un élève"
            searchPlaceholder="Rechercher un élève (nom ou prénom)..."
            emptyText="Aucun élève trouvé."
          />
          {errors.eleve_id && (
            <p className="text-sm text-red-600 mt-1">{errors.eleve_id.message}</p>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-3 justify-end">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            Annuler
          </Button>
        )}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? 'En cours...'
            : devoir
            ? 'Modifier'
            : 'Créer le devoir'}
        </Button>
      </div>
    </form>
  );
}
