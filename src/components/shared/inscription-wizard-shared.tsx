'use client';

import { useState, useTransition, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { eleveSchema, type EleveFormData, eleveDefaultValues } from '@/lib/validations/eleve';
import { CheckCircle, ChevronLeft, ChevronRight, Loader2, Home, FileText } from 'lucide-react';
import { UploadPhotoEleve } from '@/components/upload-photo-eleve';
import { UploadAssuranceEleve } from '@/components/upload-assurance-eleve';
import { ReglementInterieur } from '@/components/reglement-interieur';
import { Checkbox } from '@/components/ui/checkbox';
import { getClassesByFormule } from '@/lib/actions/eleves';
import { toast } from 'sonner';

const STEPS = [
  { id: 1, title: 'Identité de l\'élève', description: 'Informations personnelles' },
  { id: 2, title: 'Tuteur légal', description: 'Coordonnées du responsable' },
  { id: 3, title: 'Situation familiale', description: 'Informations complémentaires' },
  { id: 4, title: 'Formule d\'inscription', description: 'Choix du cours' },
  { id: 5, title: 'Règlement intérieur', description: 'Acceptation obligatoire' },
];

type Props = {
  onSubmit: (data: EleveFormData, photoUrl: string, assuranceUrl: string) => Promise<{ success: boolean; error?: string }>;
  onSuccess?: () => void;
  showBackButton?: boolean;
  submitButtonText?: string;
};

export function InscriptionWizardShared({
  onSubmit: handleFormSubmit,
  onSuccess,
  showBackButton = true,
  submitButtonText = "Envoyer l'inscription",
}: Props) {
  const [currentStep, setCurrentStep] = useState(1);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [assuranceUrl, setAssuranceUrl] = useState<string>('');
  const [availableClasses, setAvailableClasses] = useState<any[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<EleveFormData>({
    resolver: zodResolver(eleveSchema),
    defaultValues: eleveDefaultValues,
    mode: 'onSubmit',
    criteriaMode: 'all',
  });

  // Surveiller les erreurs de validation et les afficher
  useEffect(() => {
    console.log('👀 [DEBUG] useEffect errors déclenché, nombre erreurs:', Object.keys(errors).length);
    console.log('👀 [DEBUG] Contenu errors:', errors);
    if (Object.keys(errors).length > 0) {
      console.log('🔴 [VALIDATION] Erreurs détectées dans formState:', errors);
      onError(errors);
    }
  }, [errors]);

  // Charger les classes quand la formule change
  const formuleValue = watch('formule_inscription');

  useEffect(() => {
    if (formuleValue) {
      setLoadingClasses(true);
      console.log('🔍 Formule sélectionnée:', formuleValue);
      getClassesByFormule(formuleValue).then((result) => {
        console.log('📊 Résultat getClassesByFormule:', result);
        if (result.success && result.data) {
          console.log('✅ Classes trouvées:', result.data.length);
          setAvailableClasses(result.data);
        } else {
          console.log('❌ Erreur ou pas de classes:', result.error);
          setAvailableClasses([]);
        }
        setLoadingClasses(false);
      });
    } else {
      setAvailableClasses([]);
    }
  }, [formuleValue]);

  const onSubmit = (data: EleveFormData) => {
    console.log('🔴 [Inscription] onSubmit - assuranceUrl:', assuranceUrl);
    console.log('🔴 [Inscription] onSubmit - photoUrl:', photoUrl);

    // Effacer les erreurs de validation précédentes
    setValidationErrors([]);

    // Vérifier que l'assurance est bien uploadée (obligatoire)
    if (!assuranceUrl || assuranceUrl.trim() === '') {
      setValidationErrors(['Attestation d\'assurance']);
      return;
    }

    startTransition(async () => {
      const result = await handleFormSubmit(data, photoUrl, assuranceUrl);

      if (result.success) {
        setIsSuccess(true);
        onSuccess?.();
      } else {
        toast.error(result.error || 'Erreur lors de l\'inscription');
      }
    });
  };

  // Wrapper pour capturer les erreurs de validation manuellement
  const handleFormValidation = (e: React.FormEvent) => {
    e.preventDefault();
    console.log('🚀 [SUBMIT] Formulaire soumis');

    // Déclencher la validation react-hook-form (SANS await)
    // Catcher la Promise pour éviter "Uncaught in promise"
    handleSubmit(onSubmit, onError)().catch((error) => {
      console.error('❌ [SUBMIT] Promise rejetée catchée:', error);
    });
    console.log('✅ [SUBMIT] handleSubmit appelé');
  };

  const onError = (errors: any) => {
    console.log('🔴 [VALIDATION] onError appelé avec:', errors);

    // Construire la liste des champs manquants
    const champsManquants: string[] = [];
    const labelMap: Record<string, string> = {
      nom: 'Nom de l\'élève',
      prenom: 'Prénom de l\'élève',
      date_naissance: 'Date de naissance',
      sexe: 'Sexe',
      nom_tuteur: 'Nom du tuteur',
      prenom_tuteur: 'Prénom du tuteur',
      telephone_tuteur: 'Téléphone père',
      telephone_maman: 'Téléphone mère',
      email_tuteur: 'Email du tuteur',
      adresse: 'Adresse',
      code_postal: 'Code postal',
      ville: 'Ville',
      formule_inscription: 'Formule d\'inscription',
      classe_id: 'Classe',
      accepte_reglement: 'Règlement intérieur',
      assurance_url: 'Attestation d\'assurance',
    };

    Object.keys(errors).forEach((key) => {
      const label = labelMap[key] || key;
      champsManquants.push(label);
    });

    // Stocker les erreurs dans le state pour affichage dans la page
    console.log('🔴 [VALIDATION] Champs manquants détectés:', champsManquants);
    setValidationErrors(champsManquants);
    console.log('🔴 [VALIDATION] State mis à jour avec', champsManquants.length, 'erreurs');
  };

  const nextStep = () => {
    if (currentStep < STEPS.length) {
      setCurrentStep(currentStep + 1);
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  if (isSuccess) {
    return (
      <Card className="border-green-200 bg-green-50">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
            <CheckCircle className="h-10 w-10 text-green-600" />
          </div>
          <CardTitle className="text-2xl text-green-900">Inscription enregistrée !</CardTitle>
          <CardDescription className="text-green-700">
            L&apos;inscription a été enregistrée avec succès.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center space-y-4">
          <p className="text-gray-700">
            L&apos;élève sera bientôt contacté pour confirmer l&apos;inscription.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <form onSubmit={handleFormValidation}>
      {/* Progress Steps */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          {STEPS.map((step, index) => (
            <div key={step.id} className="flex-1">
              <div className="flex items-center">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-full border-2 font-semibold ${
                    currentStep >= step.id
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-gray-300 bg-white text-gray-500'
                  }`}
                >
                  {step.id}
                </div>
                {index < STEPS.length - 1 && (
                  <div
                    className={`h-1 flex-1 ${
                      currentStep > step.id ? 'bg-blue-600' : 'bg-gray-300'
                    }`}
                  />
                )}
              </div>
              <div className="mt-2 text-xs sm:text-sm">
                <div className="font-medium text-gray-900">{step.title}</div>
                <div className="text-gray-500 hidden sm:block">{step.description}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Step 1: Identité de l'élève */}
      {currentStep === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Identité de l&apos;élève</CardTitle>
            <CardDescription>Informations personnelles de l&apos;élève</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="nom">Nom *</Label>
                <Input id="nom" {...register('nom')} />
                {errors.nom && (
                  <p className="text-sm text-red-600">{errors.nom.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="prenom">Prénom *</Label>
                <Input id="prenom" {...register('prenom')} />
                {errors.prenom && (
                  <p className="text-sm text-red-600">{errors.prenom.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="date_naissance">Date de naissance *</Label>
                <Input
                  id="date_naissance"
                  type="date"
                  {...register('date_naissance')}
                  min="2000-01-01"
                  max={new Date().toISOString().split('T')[0]}
                  className="cursor-pointer"
                />
                <p className="text-xs text-muted-foreground">Cliquez pour ouvrir le calendrier</p>
                {errors.date_naissance && (
                  <p className="text-sm text-red-600">{errors.date_naissance.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="lieu_naissance">Lieu de naissance</Label>
                <Input id="lieu_naissance" {...register('lieu_naissance')} />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="sexe">Sexe *</Label>
              <Select
                value={watch('sexe')}
                onValueChange={(value) => setValue('sexe', value as 'M' | 'F')}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="M">Garçon</SelectItem>
                  <SelectItem value="F">Fille</SelectItem>
                </SelectContent>
              </Select>
              {errors.sexe && (
                <p className="text-sm text-red-600">{errors.sexe.message}</p>
              )}
            </div>

            {/* Module Upload Photo */}
            <div className="pt-4 border-t">
              <UploadPhotoEleve
                onPhotoUploaded={(url) => {
                  setPhotoUrl(url);
                  setValue('photo_url', url || '', { shouldValidate: false });
                }}
                initialPhotoUrl={photoUrl}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Tuteur légal */}
      {currentStep === 2 && (
        <Card>
          <CardHeader>
            <CardTitle>Tuteur légal</CardTitle>
            <CardDescription>Coordonnées du responsable de l&apos;élève</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="nom_tuteur">Nom du tuteur *</Label>
                <Input id="nom_tuteur" {...register('nom_tuteur')} />
                {errors.nom_tuteur && (
                  <p className="text-sm text-red-600">{errors.nom_tuteur.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="prenom_tuteur">Prénom du tuteur *</Label>
                <Input id="prenom_tuteur" {...register('prenom_tuteur')} />
                {errors.prenom_tuteur && (
                  <p className="text-sm text-red-600">{errors.prenom_tuteur.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="telephone_tuteur">Téléphone père *</Label>
                <Input
                  id="telephone_tuteur"
                  type="tel"
                  placeholder="0612345678"
                  {...register('telephone_tuteur')}
                />
                {errors.telephone_tuteur && (
                  <p className="text-sm text-red-600">{errors.telephone_tuteur.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="telephone_maman">Téléphone mère *</Label>
                <Input
                  id="telephone_maman"
                  type="tel"
                  placeholder="0612345678"
                  {...register('telephone_maman')}
                />
                {errors.telephone_maman && (
                  <p className="text-sm text-red-600">{errors.telephone_maman.message}</p>
                )}
              </div>
            </div>

            {/* Sélection numéros WhatsApp */}
            <div className="space-y-3 border-t pt-4">
              <Label className="text-base font-semibold">
                Numéros à inclure dans le groupe WhatsApp * <span className="text-sm font-normal text-muted-foreground">(au moins 1 requis)</span>
              </Label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex items-center space-x-2 rounded-lg border p-3">
                  <input
                    type="checkbox"
                    id="whatsapp_pere"
                    className="h-4 w-4 rounded border-gray-300"
                    {...register('whatsapp_pere')}
                  />
                  <Label htmlFor="whatsapp_pere" className="font-normal cursor-pointer flex-1">
                    Inclure le numéro du père
                  </Label>
                </div>

                <div className="flex items-center space-x-2 rounded-lg border p-3">
                  <input
                    type="checkbox"
                    id="whatsapp_maman"
                    className="h-4 w-4 rounded border-gray-300"
                    {...register('whatsapp_maman')}
                  />
                  <Label htmlFor="whatsapp_maman" className="font-normal cursor-pointer flex-1">
                    Inclure le numéro de la mère
                  </Label>
                </div>
              </div>
              {errors.whatsapp_pere && (
                <p className="text-sm text-red-600">{errors.whatsapp_pere.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="email_tuteur">Email</Label>
              <Input
                id="email_tuteur"
                type="email"
                placeholder="exemple@email.com"
                {...register('email_tuteur')}
              />
              {errors.email_tuteur && (
                <p className="text-sm text-red-600">{errors.email_tuteur.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="adresse">Adresse complète *</Label>
              <Input
                id="adresse"
                placeholder="Numéro et nom de rue"
                {...register('adresse')}
              />
              {errors.adresse && (
                <p className="text-sm text-red-600">{errors.adresse.message}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="code_postal">Code postal</Label>
                <Input
                  id="code_postal"
                  placeholder="75001"
                  maxLength={5}
                  {...register('code_postal')}
                />
                {errors.code_postal && (
                  <p className="text-sm text-red-600">{errors.code_postal.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="ville">Ville</Label>
                <Input id="ville" placeholder="Paris" {...register('ville')} />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Situation familiale */}
      {currentStep === 3 && (
        <Card>
          <CardHeader>
            <CardTitle>Situation familiale</CardTitle>
            <CardDescription>Informations complémentaires sur l&apos;élève</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="situation_parents">Situation des parents</Label>
              <Select
                value={watch('situation_parents') || undefined}
                onValueChange={(value) => setValue('situation_parents', value as any)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner..." />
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
              <Label htmlFor="nombre_freres_soeurs">Nombre de frères et sœurs *</Label>
              <Input
                id="nombre_freres_soeurs"
                type="number"
                min="0"
                max="20"
                {...register('nombre_freres_soeurs', { valueAsNumber: true })}
              />
              {errors.nombre_freres_soeurs && (
                <p className="text-sm text-red-600">{errors.nombre_freres_soeurs.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="handicap">Handicap ou besoins spéciaux</Label>
              <Input
                id="handicap"
                placeholder="Veuillez préciser si nécessaire"
                {...register('handicap')}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="allergies">Allergies</Label>
              <Input
                id="allergies"
                placeholder="Veuillez préciser si nécessaire"
                {...register('allergies')}
              />
            </div>

            <div className="space-y-4 border-t pt-4">
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="autorisation_sortie"
                  className="h-4 w-4 rounded border-gray-300"
                  {...register('autorisation_sortie')}
                />
                <Label htmlFor="autorisation_sortie" className="font-normal cursor-pointer">
                  J&apos;autorise mon enfant à sortir seul(e) de l&apos;établissement
                </Label>
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="autorisation_photo"
                  className="h-4 w-4 rounded border-gray-300"
                  {...register('autorisation_photo')}
                />
                <Label htmlFor="autorisation_photo" className="font-normal cursor-pointer">
                  J&apos;autorise la prise de photos de mon enfant pour les activités de la Mosquée
                </Label>
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="accepte_prise_en_charge"
                  className="h-4 w-4 rounded border-gray-300"
                  {...register('accepte_prise_en_charge')}
                />
                <Label htmlFor="accepte_prise_en_charge" className="font-normal cursor-pointer">
                  J&apos;accepte de prendre en charge un élève si besoin
                </Label>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 4: Formule d'inscription */}
      {currentStep === 4 && (
        <Card>
          <CardHeader>
            <CardTitle>Formule d&apos;inscription</CardTitle>
            <CardDescription>Choix du cours pour l&apos;élève</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="formule_inscription">Formule d&apos;inscription *</Label>
              <Select
                value={watch('formule_inscription') || undefined}
                onValueChange={(value) => setValue('formule_inscription', value as any)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner une formule..." />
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
              {errors.formule_inscription && (
                <p className="text-sm text-red-600">{errors.formule_inscription.message}</p>
              )}
            </div>

            {/* Select classe/groupe optionnel */}
            {formuleValue && availableClasses.length > 0 && (
              <div className="space-y-2 pt-2 border-t">
                <Label htmlFor="classe_id">
                  {formuleValue.toLowerCase().includes('arabe') ? 'Classe (optionnel)' : 'Groupe (optionnel)'}
                </Label>
                <Select
                  value={watch('classe_id') || 'none'}
                  onValueChange={(value) => setValue('classe_id', value === 'none' ? null : value)}
                  disabled={loadingClasses}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={loadingClasses ? 'Chargement...' : 'Nouvel élève'} />
                  </SelectTrigger>
                  <SelectContent className="max-h-[300px] overflow-y-auto">
                    <SelectItem value="none">Nouvel élève</SelectItem>
                    {availableClasses.map((classe) => (
                      <SelectItem key={classe.id} value={classe.id}>
                        {classe.nom} {classe.niveau ? `- ${classe.niveau}` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Sélectionnez "Nouvel élève" si c'est votre première inscription. Sinon, choisissez votre {formuleValue.toLowerCase().includes('arabe') ? 'classe' : 'groupe'}.
                </p>
              </div>
            )}

            <div className="rounded-lg bg-blue-50 p-4 border border-blue-200">
              <p className="text-sm text-blue-900">
                <strong>Note :</strong> L&apos;inscription sera examinée par l&apos;équipe pédagogique.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 5: Règlement intérieur */}
      {currentStep === 5 && (
        <div className="space-y-6">
          <ReglementInterieur />

          {/* Upload Assurance */}
          <Card>
            <CardHeader>
              <CardTitle>Attestation d'assurance</CardTitle>
              <CardDescription>
                Document obligatoire pour finaliser l'inscription
              </CardDescription>
            </CardHeader>
            <CardContent>
              <UploadAssuranceEleve
                onAssuranceUploaded={(url) => {
                  console.log('🔵 [Inscription] Assurance uploadée, URL reçue:', url);
                  setAssuranceUrl(url);
                  // IMPORTANT: Mettre à jour le champ du formulaire pour la validation Zod
                  setValue('assurance_url', url, { shouldValidate: true });
                  console.log('🔵 [Inscription] setValue assurance_url appelé avec:', url);
                }}
                initialAssuranceUrl={assuranceUrl}
              />
            </CardContent>
          </Card>

          <Card className="border-orange-300">
            <CardContent className="p-6">
              <div className="flex items-start space-x-3">
                <Checkbox
                  id="accepte_reglement"
                  checked={watch('accepte_reglement') || false}
                  onCheckedChange={(checked) => setValue('accepte_reglement', checked as boolean)}
                  className="mt-1"
                />
                <div className="flex-1">
                  <Label
                    htmlFor="accepte_reglement"
                    className="text-base font-medium cursor-pointer"
                  >
                    J&apos;ai lu et j&apos;accepte le règlement intérieur de l&apos;établissement *
                  </Label>
                  <p className="text-sm text-gray-600 mt-1">
                    En cochant cette case, vous confirmez avoir pris connaissance du règlement intérieur.
                  </p>
                  {errors.accepte_reglement && (
                    <p className="text-sm text-red-600 mt-2">
                      <FileText className="inline h-4 w-4 mr-1" />
                      {errors.accepte_reglement.message}
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Message d'erreur de validation */}
      {validationErrors.length > 0 && (
        <div className="mt-6 bg-red-50 border-2 border-red-500 text-red-800 px-6 py-4 rounded-lg">
          <div className="flex items-start">
            <div className="flex-shrink-0">
              <svg className="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-lg font-semibold text-red-800">
                {validationErrors.length === 1 ? 'Champ manquant' : 'Champs manquants'}
              </h3>
              <div className="mt-2 text-sm text-red-700">
                <ul className="list-disc list-inside space-y-1">
                  {validationErrors.map((error, index) => (
                    <li key={index}>{error}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Buttons */}
      <div className="mt-8 flex items-center justify-between">
        {currentStep === 1 ? (
          showBackButton ? (
            <Link href="/">
              <Button type="button" variant="outline" disabled={isPending}>
                <Home className="mr-2 h-4 w-4" />
                Retour à l'accueil
              </Button>
            </Link>
          ) : (
            <div />
          )
        ) : (
          <Button
            type="button"
            variant="outline"
            onClick={prevStep}
            disabled={isPending}
          >
            <ChevronLeft className="mr-2 h-4 w-4" />
            Précédent
          </Button>
        )}

        {currentStep < STEPS.length ? (
          <Button type="button" onClick={nextStep}>
            Suivant
            <ChevronRight className="ml-2 h-4 w-4" />
          </Button>
        ) : (
          <Button type="submit" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Envoi en cours...
              </>
            ) : (
              submitButtonText
            )}
          </Button>
        )}
      </div>
    </form>
  );
}
