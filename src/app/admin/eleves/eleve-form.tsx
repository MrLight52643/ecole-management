'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PhotoUpload } from '@/components/ui/photo-upload';
import { eleveSchema, eleveDefaultValues, type EleveFormData } from '@/lib/validations/eleve';
import { createEleve, updateEleve, getClasses } from '@/lib/actions/eleves';
import type { Tables } from '@/types/database.types';

type Eleve = Tables<'eleves'>;

interface EleveFormProps {
  eleve?: Eleve;
  onSuccess?: () => void;
}

export function EleveForm({ eleve, onSuccess }: EleveFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [classes, setClasses] = useState<any[]>([]);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<EleveFormData>({
    resolver: zodResolver(eleveSchema),
    defaultValues: eleve ? {
      nom: eleve.nom,
      prenom: eleve.prenom,
      date_naissance: eleve.date_naissance,
      lieu_naissance: eleve.lieu_naissance,
      sexe: eleve.sexe as 'M' | 'F',
      nom_tuteur: eleve.nom_tuteur,
      prenom_tuteur: eleve.prenom_tuteur,
      telephone_tuteur: eleve.telephone_tuteur,
      telephone_maman: eleve.telephone_maman || '',
      telephone_tuteur_2: eleve.telephone_tuteur_2,
      email_tuteur: eleve.email_tuteur,
      adresse: eleve.adresse,
      code_postal: eleve.code_postal,
      ville: eleve.ville,
      situation_parents: eleve.situation_parents as 'Mariés' | 'Divorcés' | 'Veuf/Veuve' | 'Autre' | null,
      nombre_freres_soeurs: eleve.nombre_freres_soeurs ?? 0,
      handicap: eleve.handicap,
      allergies: eleve.allergies,
      autorisation_sortie: eleve.autorisation_sortie ?? false,
      autorisation_photo: eleve.autorisation_photo ?? false,
      besoin_prise_en_charge: eleve.besoin_prise_en_charge ?? false,
      formule_inscription: eleve.formule_inscription as 'Coran Homme' | 'Coran Enfant' | 'Coran Femme Semaine' | 'Coran Femme Weekend' | 'Arabe Enfant' | 'Arabe Adulte',
      classe_id: eleve.classe_id,
      actif: eleve.actif ?? true,
      accepte_reglement: true, // Toujours true dans l'interface admin
      accepte_prise_en_charge: eleve.accepte_prise_en_charge ?? false,
      photo_url: eleve.photo_url || null,
    } : {
      ...eleveDefaultValues,
      accepte_reglement: true, // Toujours true dans l'interface admin
    },
  });

  // Charger les classes
  useEffect(() => {
    getClasses().then((result) => {
      if (result.success && result.data) {
        setClasses(result.data);
      }
    });
  }, []);

  const onSubmit = (data: EleveFormData) => {
    console.log('🎯 [EleveForm] onSubmit called with data:', data);
    setError(null);

    startTransition(async () => {
      console.log('🚀 [EleveForm] Starting transition...');
      const result = eleve
        ? await updateEleve(eleve.id, data)
        : await createEleve(data);

      console.log('📋 [EleveForm] Result:', result);

      if (result.success) {
        console.log('✅ [EleveForm] Success, refreshing...');
        router.refresh();
        onSuccess?.();
      } else {
        console.error('❌ [EleveForm] Error:', result.error);
        setError(result.error || 'Une erreur est survenue');
      }
    });
  };

  const onError = (errors: any) => {
    console.error('❌ [EleveForm] Validation errors:', errors);

    // Extraire les messages d'erreurs
    const errorMessages = Object.entries(errors)
      .map(([field, err]: [string, any]) => `${field}: ${err.message}`)
      .join('\n');

    console.error('❌ [EleveForm] Error messages:\n', errorMessages);
    setError(`Erreurs de validation:\n${errorMessages}`);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit, onError)} className="space-y-6 py-4">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-md text-sm">
          {error}
        </div>
      )}

      {/* Identité Élève */}
      <div className="space-y-4 bg-gray-50 p-4 rounded-lg">
        <h3 className="text-lg font-semibold text-gray-900 border-b border-gray-300 pb-2">Identité de l'Élève</h3>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="nom">Nom *</Label>
            <Input id="nom" {...register('nom')} disabled={isPending} />
            {errors.nom && <p className="text-sm text-red-600">{errors.nom.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="prenom">Prénom *</Label>
            <Input id="prenom" {...register('prenom')} disabled={isPending} />
            {errors.prenom && <p className="text-sm text-red-600">{errors.prenom.message}</p>}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="date_naissance">Date de Naissance *</Label>
            <Input id="date_naissance" type="date" {...register('date_naissance')} disabled={isPending} />
            {errors.date_naissance && <p className="text-sm text-red-600">{errors.date_naissance.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="lieu_naissance">Lieu de Naissance</Label>
            <Input id="lieu_naissance" {...register('lieu_naissance')} disabled={isPending} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="sexe">Sexe *</Label>
            <Select
              value={watch('sexe') || ''}
              onValueChange={(value) => setValue('sexe', value as 'M' | 'F')}
              disabled={isPending}
            >
              <SelectTrigger>
                <SelectValue placeholder="Sélectionner" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="M">Garçon</SelectItem>
                <SelectItem value="F">Fille</SelectItem>
              </SelectContent>
            </Select>
            {errors.sexe && <p className="text-sm text-red-600">{errors.sexe.message}</p>}
          </div>
        </div>

        <PhotoUpload
          value={watch('photo_url')}
          onChange={(url) => setValue('photo_url', url)}
          disabled={isPending}
        />
      </div>

      {/* Tuteur Légal */}
      <div className="space-y-4 bg-blue-50 p-4 rounded-lg">
        <h3 className="text-lg font-semibold text-gray-900 border-b border-blue-300 pb-2">Tuteur Légal</h3>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="nom_tuteur">Nom du Tuteur *</Label>
            <Input id="nom_tuteur" {...register('nom_tuteur')} disabled={isPending} />
            {errors.nom_tuteur && <p className="text-sm text-red-600">{errors.nom_tuteur.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="prenom_tuteur">Prénom du Tuteur *</Label>
            <Input id="prenom_tuteur" {...register('prenom_tuteur')} disabled={isPending} />
            {errors.prenom_tuteur && <p className="text-sm text-red-600">{errors.prenom_tuteur.message}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="telephone_tuteur">Téléphone Principal *</Label>
            <Input id="telephone_tuteur" type="tel" {...register('telephone_tuteur')} disabled={isPending} placeholder="+33612345678" />
            {errors.telephone_tuteur && <p className="text-sm text-red-600">{errors.telephone_tuteur.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="telephone_maman">Téléphone Maman *</Label>
            <Input id="telephone_maman" type="tel" {...register('telephone_maman')} disabled={isPending} placeholder="+33612345678" />
            {errors.telephone_maman && <p className="text-sm text-red-600">{errors.telephone_maman.message}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="telephone_tuteur_2">Téléphone Secondaire</Label>
            <Input id="telephone_tuteur_2" type="tel" {...register('telephone_tuteur_2')} disabled={isPending} placeholder="+33612345678" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email_tuteur">Email</Label>
            <Input id="email_tuteur" type="email" {...register('email_tuteur')} disabled={isPending} />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="adresse">Adresse Complète *</Label>
          <Input id="adresse" {...register('adresse')} disabled={isPending} placeholder="12 rue de la Paix" />
          {errors.adresse && <p className="text-sm text-red-600">{errors.adresse.message}</p>}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="code_postal">Code Postal</Label>
            <Input id="code_postal" {...register('code_postal')} disabled={isPending} placeholder="75001" maxLength={5} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="ville">Ville</Label>
            <Input id="ville" {...register('ville')} disabled={isPending} placeholder="Paris" />
          </div>
        </div>
      </div>

      {/* Situation Familiale */}
      <div className="space-y-4 bg-green-50 p-4 rounded-lg">
        <h3 className="text-lg font-semibold text-gray-900 border-b border-green-300 pb-2">Situation Familiale</h3>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="situation_parents">Situation des Parents</Label>
            <Select
              value={watch('situation_parents') || ''}
              onValueChange={(value) => setValue('situation_parents', value as any)}
              disabled={isPending}
            >
              <SelectTrigger>
                <SelectValue placeholder="Sélectionner" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Mariés">Mariés</SelectItem>
                <SelectItem value="Divorcés">Divorcés</SelectItem>
                <SelectItem value="Veuf/Veuve">Veuf/Veuve</SelectItem>
                <SelectItem value="Autre">Autre</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="nombre_freres_soeurs">Nombre de Frères/Sœurs</Label>
            <Input
              id="nombre_freres_soeurs"
              type="number"
              min="0"
              {...register('nombre_freres_soeurs', { valueAsNumber: true })}
              disabled={isPending}
            />
          </div>
        </div>
      </div>

      {/* Informations Spécifiques */}
      <div className="space-y-4 bg-yellow-50 p-4 rounded-lg">
        <h3 className="text-lg font-semibold text-gray-900 border-b border-yellow-300 pb-2">Informations Spécifiques</h3>

        <div className="space-y-2">
          <Label htmlFor="handicap">Handicap ou Besoins Spéciaux</Label>
          <Input id="handicap" {...register('handicap')} disabled={isPending} placeholder="Aucun" />
        </div>

        <div className="space-y-2">
          <Label htmlFor="allergies">Allergies</Label>
          <Input id="allergies" {...register('allergies')} disabled={isPending} placeholder="Aucune" />
        </div>

        <div className="flex items-center space-x-2">
          <input
            type="checkbox"
            id="autorisation_sortie"
            {...register('autorisation_sortie')}
            disabled={isPending}
            className="rounded border-gray-300"
          />
          <Label htmlFor="autorisation_sortie" className="font-normal cursor-pointer">
            Autorisation de sortie seul(e)
          </Label>
        </div>

        <div className="flex items-center space-x-2">
          <input
            type="checkbox"
            id="autorisation_photo"
            {...register('autorisation_photo')}
            disabled={isPending}
            className="rounded border-gray-300"
          />
          <Label htmlFor="autorisation_photo" className="font-normal cursor-pointer">
            Autorisation de prise de photos
          </Label>
        </div>
      </div>

      {/* Inscription */}
      <div className="space-y-4 bg-purple-50 p-4 rounded-lg">
        <h3 className="text-lg font-semibold text-gray-900 border-b border-purple-300 pb-2">Inscription</h3>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="formule_inscription">Formule d'Inscription *</Label>
            <Select
              value={watch('formule_inscription') || ''}
              onValueChange={(value) => setValue('formule_inscription', value as any)}
              disabled={isPending}
            >
              <SelectTrigger>
                <SelectValue placeholder="Sélectionner" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Coran Homme">Coran Homme</SelectItem>
                <SelectItem value="Coran Enfant">Coran Enfant</SelectItem>
                <SelectItem value="Coran Femme Semaine">Coran Femme Semaine</SelectItem>
                <SelectItem value="Coran Femme Weekend">Coran Femme Weekend</SelectItem>
                <SelectItem value="Arabe Enfant">Arabe Enfant</SelectItem>
                <SelectItem value="Arabe Adulte">Arabe Adulte</SelectItem>
              </SelectContent>
            </Select>
            {errors.formule_inscription && <p className="text-sm text-red-600">{errors.formule_inscription.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="classe_id">Classe Affectée</Label>
            <Select
              value={watch('classe_id') || ''}
              onValueChange={(value) => setValue('classe_id', value === 'none' ? null : value)}
              disabled={isPending}
            >
              <SelectTrigger>
                <SelectValue placeholder="Non affecté" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Non affecté</SelectItem>
                {classes.map((classe) => (
                  <SelectItem key={classe.id} value={classe.id}>
                    {classe.nom}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end space-x-4 pt-6 border-t-2 border-gray-200 mt-6 bg-white sticky bottom-0">
        <Button type="button" variant="outline" onClick={() => onSuccess?.()} disabled={isPending} className="px-6">
          Annuler
        </Button>
        <Button type="submit" disabled={isPending} className="px-6 bg-blue-600 hover:bg-blue-700">
          {isPending ? 'Enregistrement...' : eleve ? 'Mettre à jour' : 'Créer l\'élève'}
        </Button>
      </div>
    </form>
  );
}
