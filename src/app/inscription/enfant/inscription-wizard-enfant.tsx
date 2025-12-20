'use client';

import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { eleveSchema, type EleveFormData, eleveDefaultValues } from '@/lib/validations/eleve';
import { createInscription } from '@/lib/actions/inscriptions';
import { CheckCircle, ChevronLeft, ChevronRight, Loader2, Home, FileText } from 'lucide-react';
import { UploadPhotoEleve } from '@/components/upload-photo-eleve';
import { UploadAssuranceEleve } from '@/components/upload-assurance-eleve';
import { ReglementInterieur } from '@/components/reglement-interieur';
import { Checkbox } from '@/components/ui/checkbox';

const STEPS = [
  { id: 1, title: 'Identité de l\'élève', description: 'Informations personnelles' },
  { id: 2, title: 'Tuteur légal', description: 'Coordonnées du responsable' },
  { id: 3, title: 'Situation familiale', description: 'Informations complémentaires' },
  { id: 4, title: 'Formule d\'inscription', description: 'Choix du cours' },
  { id: 5, title: 'Règlement intérieur', description: 'Acceptation obligatoire' },
];

export function InscriptionWizardEnfant() {
  const [currentStep, setCurrentStep] = useState(1);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [assuranceUrl, setAssuranceUrl] = useState<string>('');

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<EleveFormData>({
    resolver: zodResolver(eleveSchema),
    defaultValues: eleveDefaultValues,
  });

  const onSubmit = (data: EleveFormData) => {
    startTransition(async () => {
      const result = await createInscription({
        // Identité élève
        nom: data.nom,
        prenom: data.prenom,
        date_naissance: data.date_naissance,
        lieu_naissance: data.lieu_naissance || null,
        sexe: data.sexe,
        // Tuteur
        nom_tuteur: data.nom_tuteur,
        prenom_tuteur: data.prenom_tuteur,
        telephone_tuteur: data.telephone_tuteur,
        telephone_maman: data.telephone_maman,
        email_tuteur: data.email_tuteur || null,
        adresse: data.adresse,
        code_postal: data.code_postal || null,
        ville: data.ville || null,
        // Situation familiale
        situation_parents: data.situation_parents || null,
        nombre_freres_soeurs: data.nombre_freres_soeurs,
        // Informations spécifiques
        handicap: data.handicap || null,
        allergies: data.allergies || null,
        autorisation_sortie: data.autorisation_sortie,
        autorisation_photo: data.autorisation_photo,
        accepte_prise_en_charge: data.accepte_prise_en_charge,
        // Inscription
        formule_inscription: data.formule_inscription,
        // Photo
        photo_url: photoUrl || null,
        // Assurance
        assurance_url: assuranceUrl || null,
      });

      if (result.success) {
        setIsSuccess(true);
      } else {
        alert(result.error || 'Erreur lors de l\'inscription');
      }
    });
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
            Votre demande d&apos;inscription a été enregistrée avec succès.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center space-y-4">
          <p className="text-gray-700">
            Vous serez bientôt contacté par notre équipe pour confirmer l&apos;inscription
            et fixer un rendez-vous.
          </p>
          <div className="pt-4 flex gap-3 justify-center">
            <Button asChild variant="outline">
              <Link href="/">
                <Home className="mr-2 h-4 w-4" />
                Retour à l&apos;accueil
              </Link>
            </Button>
            <Button onClick={() => window.location.reload()}>
              Nouvelle inscription
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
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
                onPhotoUploaded={(url) => setPhotoUrl(url)}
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
                <Label htmlFor="telephone_tuteur">Téléphone principal *</Label>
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
                <Label htmlFor="telephone_maman">Téléphone maman *</Label>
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
                  J&apos;autorise la prise de photos de mon enfant pour les activités de l&apos;école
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
                  <SelectItem value="Coran Enfant">Coran Enfant</SelectItem>
                  <SelectItem value="Arabe Enfant">Arabe Enfant</SelectItem>
                </SelectContent>
              </Select>
              {errors.formule_inscription && (
                <p className="text-sm text-red-600">{errors.formule_inscription.message}</p>
              )}
            </div>

            <div className="rounded-lg bg-blue-50 p-4 border border-blue-200">
              <p className="text-sm text-blue-900">
                <strong>Note :</strong> Votre inscription sera examinée par notre équipe.
                Vous serez bientôt contacté par l'équipe pédagogique pour confirmer l&apos;inscription
                et fixer un rendez-vous.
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
                onAssuranceUploaded={(url) => setAssuranceUrl(url)}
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
                    En cochant cette case, vous confirmez avoir pris connaissance du règlement intérieur
                    et vous engagez à le respecter.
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

      {/* Navigation Buttons */}
      <div className="mt-8 flex items-center justify-between">
        {currentStep === 1 ? (
          <Link href="/">
            <Button type="button" variant="outline" disabled={isPending}>
              <Home className="mr-2 h-4 w-4" />
              Retour à l'accueil
            </Button>
          </Link>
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
              'Envoyer l\'inscription'
            )}
          </Button>
        )}
      </div>
    </form>
  );
}
