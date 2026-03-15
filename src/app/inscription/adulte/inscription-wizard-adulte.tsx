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
import { adulteSchema, type AdulteFormData, adulteDefaultValues } from '@/lib/validations/adulte';
import { createInscriptionAdulte } from '@/lib/actions/inscriptions';
import { CheckCircle, ChevronLeft, ChevronRight, Loader2, Home, FileText } from 'lucide-react';
import { UploadPhotoEleve } from '@/components/upload-photo-eleve';
import { UploadAssuranceEleve } from '@/components/upload-assurance-eleve';
import { ReglementInterieur } from '@/components/reglement-interieur';
import { Checkbox } from '@/components/ui/checkbox';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { getClassesByFormule } from '@/lib/actions/eleves';
import { toast } from 'sonner';
import { AlertTriangle } from 'lucide-react';
import { logger } from '@/lib/utils/logger';

const STEPS = [
  { id: 1, title: 'Identité', description: 'Vos informations personnelles' },
  { id: 2, title: 'Coordonnées', description: 'Vos coordonnées complètes' },
  { id: 3, title: 'Informations complémentaires', description: 'Situation et besoins' },
  { id: 4, title: 'Formule d\'inscription', description: 'Choix du cours' },
  { id: 5, title: 'Règlement intérieur', description: 'Acceptation obligatoire' },
];

export function InscriptionWizardAdulte() {
  logger.log('🟦 [COMPOSANT] InscriptionWizardAdulte chargé');

  const [currentStep, setCurrentStep] = useState(1);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [assuranceUrl, setAssuranceUrl] = useState<string>('');
  const [availableClasses, setAvailableClasses] = useState<any[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [showErrorDialog, setShowErrorDialog] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<AdulteFormData>({
    resolver: zodResolver(adulteSchema),
    defaultValues: adulteDefaultValues,
    mode: 'onSubmit',
    criteriaMode: 'all',
  });

  // Debug uniquement - NE PAS appeler onError ici (sinon popup à chaque validation)
  useEffect(() => {
    if (Object.keys(errors).length > 0) {
      logger.log('👀 [DEBUG] Erreurs présentes dans formState:', Object.keys(errors));
    }
  }, [errors]);

  // Charger les classes quand la formule change
  const formuleValue = watch('formule_inscription');

  useEffect(() => {
    if (formuleValue) {
      setLoadingClasses(true);
      logger.log('🔍 [Adulte] Formule sélectionnée:', formuleValue);
      getClassesByFormule(formuleValue).then((result) => {
        logger.log('📊 [Adulte] Résultat getClassesByFormule:', result);
        if (result.success && result.data) {
          logger.log('✅ [Adulte] Classes trouvées:', result.data.length);
          setAvailableClasses(result.data);
        } else {
          logger.log('❌ [Adulte] Erreur ou pas de classes:', result.error);
          setAvailableClasses([]);
        }
        setLoadingClasses(false);
      });
    } else {
      setAvailableClasses([]);
    }
  }, [formuleValue]);

  const onError = (errors: any) => {
    logger.log('🔴 [VALIDATION] onError appelé avec:', errors);

    // Construire la liste des champs manquants
    const champsManquants: string[] = [];
    const labelMap: Record<string, string> = {
      nom: 'Nom',
      prenom: 'Prénom',
      date_naissance: 'Date de naissance',
      sexe: 'Sexe',
      telephone_principal: 'Téléphone principal',
      email: 'Email',
      adresse: 'Adresse',
      code_postal: 'Code postal',
      ville: 'Ville',
      formule_inscription: 'Formule d\'inscription',
      classe_id: 'Classe',
      accepte_reglement: 'Règlement intérieur',
      assurance_url: 'Attestation d\'assurance',
    };

    // Map des champs vers leur étape
    const stepMap: Record<string, number> = {
      nom: 1,
      prenom: 1,
      date_naissance: 1,
      sexe: 1,
      telephone_principal: 2,
      email: 2,
      adresse: 2,
      code_postal: 2,
      ville: 2,
      situation_personnelle: 3,
      handicap: 3,
      allergies: 3,
      formule_inscription: 4,
      classe_id: 4,
      accepte_reglement: 5,
      assurance_url: 5,
    };

    let premiereEtapeErreur = 5;
    Object.keys(errors).forEach((key) => {
      const label = labelMap[key] || key;
      champsManquants.push(label);
      const etape = stepMap[key] || 5;
      if (etape < premiereEtapeErreur) {
        premiereEtapeErreur = etape;
      }
    });

    // Stocker les erreurs dans le state pour affichage
    logger.log('🔴 [VALIDATION] Champs manquants détectés:', champsManquants);
    setValidationErrors(champsManquants);
    logger.log('🔴 [VALIDATION] State mis à jour avec', champsManquants.length, 'erreurs');

    // 1. Ouvrir la pop-up d'erreur
    setShowErrorDialog(true);

    // 2. Scroll vers le haut
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // 3. Retour à la première étape avec erreur
    setCurrentStep(premiereEtapeErreur);
  };

  const onSubmit = (data: AdulteFormData) => {
    logger.log('🟢 [SUBMIT ADULTE] ========== DÉBUT onSubmit ==========');
    logger.log('🟢 [SUBMIT ADULTE] photoUrl state:', photoUrl);
    logger.log('🟢 [SUBMIT ADULTE] assuranceUrl state:', assuranceUrl);
    logger.log('🟢 [SUBMIT ADULTE] data complète:', JSON.stringify(data, null, 2));
    logger.log('🟢 [SUBMIT ADULTE] data.assurance_url:', data.assurance_url);
    logger.log('🟢 [SUBMIT ADULTE] data.photo_url:', data.photo_url);

    // Effacer les erreurs de validation précédentes
    setValidationErrors([]);

    const payload = {
      nom: data.nom,
      prenom: data.prenom,
      date_naissance: data.date_naissance,
      lieu_naissance: data.lieu_naissance || null,
      sexe: data.sexe,
      telephone_principal: data.telephone_principal,
      email: data.email,
      adresse: data.adresse,
      code_postal: data.code_postal || null,
      ville: data.ville || null,
      situation_personnelle: data.situation_personnelle || null,
      handicap: data.handicap || null,
      allergies: data.allergies || null,
      autorisation_photo: data.autorisation_photo,
      besoin_prise_en_charge: data.besoin_prise_en_charge,
      accepte_prise_en_charge: data.accepte_prise_en_charge,
      formule_inscription: data.formule_inscription,
      classe_id: data.classe_id || null,
      photo_url: photoUrl || null,
      assurance_url: assuranceUrl,
    };

    logger.log('🟢 [SUBMIT ADULTE] Payload préparé:', JSON.stringify(payload, null, 2));

    startTransition(async () => {
      logger.log('🟢 [SUBMIT ADULTE] Appel createInscriptionAdulte...');
      const result = await createInscriptionAdulte(payload);
      logger.log('🟢 [SUBMIT ADULTE] Résultat:', JSON.stringify(result, null, 2));

      if (result.success) {
        logger.log('✅ [SUBMIT ADULTE] Succès!');
        setIsSuccess(true);
      } else {
        logger.error('❌ [SUBMIT ADULTE] Erreur:', result.error);
        toast.error(result.error || 'Erreur lors de l\'inscription');
      }
    });
  };

  // Wrapper pour capturer les erreurs de validation manuellement
  const handleFormValidation = (e: React.FormEvent) => {
    e.preventDefault();
    logger.log('🚀 [SUBMIT] Formulaire soumis');

    // Déclencher la validation react-hook-form (SANS await)
    // Catcher la Promise pour éviter "Uncaught in promise"
    handleSubmit(onSubmit, onError)().catch((error) => {
      logger.error('\n❌❌❌ [SUBMIT] PROMISE REJETÉE (ZodError) ❌❌❌');
      logger.error('Type erreur:', typeof error);
      logger.error('Erreur.name:', error?.name);
      logger.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

      // Si c'est une ZodError, parser les erreurs et appeler onError manuellement
      if (error?.name === 'ZodError' && error?.issues) {
        logger.log('🔍 [SUBMIT] ZodError détectée, extraction des erreurs...');

        // Convertir les issues Zod en format react-hook-form
        const formErrors: any = {};
        error.issues.forEach((issue: any) => {
          const fieldName = issue.path[0];
          if (fieldName && !formErrors[fieldName]) {
            formErrors[fieldName] = {
              type: issue.code,
              message: issue.message,
            };
          }
        });

        logger.log('📋 [SUBMIT] Erreurs formatées:', formErrors);
        logger.log('🚀 [SUBMIT] Appel de onError avec les erreurs formatées...');

        // Appeler onError manuellement avec les erreurs formatées
        onError(formErrors);
      } else {
        // Autre type d'erreur
        logger.error('Erreur non-Zod:', error);
        toast.error('Erreur de validation', {
          description: error?.message || 'Veuillez vérifier le formulaire',
        });
      }
    });
    logger.log('✅ [SUBMIT] handleSubmit appelé');
  };

  // Champs requis par étape
  const requiredFieldsByStep: Record<number, string[]> = {
    1: ['nom', 'prenom', 'date_naissance', 'sexe'],
    2: ['telephone_principal', 'email', 'adresse', 'code_postal', 'ville'],
    3: [], // Étape 3 : champs optionnels
    4: ['formule_inscription'], // classe_id est optionnel (nouvel élève)
    5: ['accepte_reglement', 'assurance_url'],
  };

  // Labels pour les messages d'erreur
  const fieldLabels: Record<string, string> = {
    nom: 'Nom',
    prenom: 'Prénom',
    date_naissance: 'Date de naissance',
    sexe: 'Sexe',
    telephone_principal: 'Téléphone principal',
    email: 'Email',
    adresse: 'Adresse',
    code_postal: 'Code postal',
    ville: 'Ville',
    formule_inscription: 'Formule d\'inscription',
    classe_id: 'Classe',
    accepte_reglement: 'Règlement intérieur',
    assurance_url: 'Attestation d\'assurance',
  };

  const validateCurrentStep = (): boolean => {
    const requiredFields = requiredFieldsByStep[currentStep] || [];
    const values = getValues();
    const missingFields: string[] = [];

    requiredFields.forEach((field) => {
      // Cas spécial : assurance_url est dans un state séparé
      if (field === 'assurance_url') {
        if (!assuranceUrl) {
          missingFields.push(fieldLabels[field] || field);
        }
        return;
      }

      const value = values[field as keyof typeof values];
      // Vérifier si le champ est vide
      if (value === undefined || value === null || value === '' || value === false) {
        missingFields.push(fieldLabels[field] || field);
      }
    });

    if (missingFields.length > 0) {
      setValidationErrors(missingFields);
      setShowErrorDialog(true);
      return false;
    }

    return true;
  };

  const nextStep = () => {
    if (currentStep < STEPS.length) {
      // Valider l'étape courante avant de passer à la suivante
      if (validateCurrentStep()) {
        // Nettoyer les erreurs avant de passer à l'étape suivante
        setValidationErrors([]);
        setShowErrorDialog(false);
        setCurrentStep(currentStep + 1);
      }
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  if (isSuccess) {
    return (
      <Card className="border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100 dark:bg-green-900">
            <CheckCircle className="h-10 w-10 text-green-600 dark:text-green-400" />
          </div>
          <CardTitle className="text-2xl text-green-900 dark:text-green-100">Inscription enregistrée !</CardTitle>
          <CardDescription className="text-green-700 dark:text-green-300">
            Votre demande d&apos;inscription a été enregistrée avec succès.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center space-y-4">
          <p className="text-foreground">
            Vous serez bientôt contacté par notre équipe pour un rendez-vous aux bureaux.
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
    <>
      {/* Pop-up d'erreurs de validation */}
      <AlertDialog open={showErrorDialog} onOpenChange={setShowErrorDialog}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100 dark:bg-red-900">
                <AlertTriangle className="h-6 w-6 text-red-600 dark:text-red-400" />
              </div>
              <AlertDialogTitle className="text-xl">
                {validationErrors.length === 1 ? 'Champ manquant' : 'Champs manquants'}
              </AlertDialogTitle>
            </div>
            <AlertDialogDescription className="text-base">
              Veuillez remplir tous les champs obligatoires avant de soumettre le formulaire.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="my-4">
            <div className="bg-red-50 dark:bg-red-950 border-l-4 border-red-500 dark:border-red-400 p-4 rounded">
              <p className="text-sm font-semibold text-red-800 dark:text-red-200 mb-2">
                {validationErrors.length} champ{validationErrors.length > 1 ? 's' : ''} à compléter :
              </p>
              <ul className="space-y-1.5">
                {validationErrors.map((error, index) => (
                  <li key={index} className="text-sm text-red-700 dark:text-red-300 flex items-start gap-2">
                    <span className="text-red-500 dark:text-red-400 font-bold mt-0.5">•</span>
                    <span>{error}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <AlertDialogFooter>
            <AlertDialogAction
              onClick={() => setShowErrorDialog(false)}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Compris, je corrige
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <form onSubmit={handleFormValidation}>
      {/* Progress Steps */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          {STEPS.map((step, index) => (
            <div key={step.id} className="flex-1">
              <div className="flex items-center">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-full border-2 font-semibold ${currentStep >= step.id
                      ? 'border-green-600 bg-green-600 text-white'
                      : 'border bg-card text-muted-foreground'
                    }`}
                >
                  {step.id}
                </div>
                {index < STEPS.length - 1 && (
                  <div
                    className={`h-1 flex-1 ${currentStep > step.id ? 'bg-green-600' : 'bg-border'
                      }`}
                  />
                )}
              </div>
              <div className="mt-2 text-xs sm:text-sm">
                <div className="font-medium text-foreground">{step.title}</div>
                <div className="text-muted-foreground hidden sm:block">{step.description}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Step 1: Identité */}
      {currentStep === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Votre identité</CardTitle>
            <CardDescription>Vos informations personnelles</CardDescription>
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
                  min="1920-01-01"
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
                  <SelectItem value="M">Homme</SelectItem>
                  <SelectItem value="F">Femme</SelectItem>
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

      {/* Step 2: Coordonnées */}
      {currentStep === 2 && (
        <Card>
          <CardHeader>
            <CardTitle>Vos coordonnées</CardTitle>
            <CardDescription>Coordonnées pour vous contacter</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="telephone_principal">Téléphone Père *</Label>
                <Input
                  id="telephone_principal"
                  type="tel"
                  placeholder="0612345678"
                  {...register('telephone_principal')}
                />
                {errors.telephone_principal && (
                  <p className="text-sm text-red-600">{errors.telephone_principal.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="exemple@email.com"
                  {...register('email')}
                />
                {errors.email && (
                  <p className="text-sm text-red-600">{errors.email.message}</p>
                )}
              </div>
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
                {errors.ville && (
                  <p className="text-sm text-red-600">{errors.ville.message}</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Informations complémentaires */}
      {currentStep === 3 && (
        <Card>
          <CardHeader>
            <CardTitle>Informations complémentaires</CardTitle>
            <CardDescription>Situation personnelle et besoins spécifiques</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="situation_personnelle">Situation personnelle</Label>
              <Select
                value={watch('situation_personnelle') || undefined}
                onValueChange={(value) => setValue('situation_personnelle', value as any)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Célibataire">Célibataire</SelectItem>
                  <SelectItem value="Mariés">Marié(e)</SelectItem>
                  <SelectItem value="Divorcés">Divorcé(e)</SelectItem>
                  <SelectItem value="Veuf/Veuve">Veuf/Veuve</SelectItem>
                  <SelectItem value="Autre">Autre</SelectItem>
                </SelectContent>
              </Select>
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

              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="accepte_prise_en_charge"
                  className="h-4 w-4 rounded border"
                  {...register('accepte_prise_en_charge')}
                />
                <Label htmlFor="accepte_prise_en_charge" className="font-normal cursor-pointer">
                  J&apos;accepte de prendre en charge un élève dans le besoin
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
            <CardDescription>Choix du cours</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="formule_inscription">Formule d&apos;inscription *</Label>
                       <div style={{ color: "red", textTransform: "uppercase" }}>
      "Choisissez un groupe avant de passer à l'étape suivante pour les anciens élèves "
    </div>
              <Select
                value={watch('formule_inscription') || undefined}
                onValueChange={(value) => setValue('formule_inscription', value as any)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner une formule..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Coran Homme">Coran Homme</SelectItem>
                  <SelectItem value="Coran Femme Semaine">Coran Femme Semaine</SelectItem>
                  <SelectItem value="Coran Femme Weekend">Coran Femme Weekend</SelectItem>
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
                  {formuleValue.toLowerCase().includes('arabe') ? 'Classe (voir*)' : 'Groupe (voir*)'}
                </Label>
                <Select
                  value={watch('classe_id') || 'none'}
                  onValueChange={(value) => setValue('classe_id', value === 'none' ? null : value)}
                  disabled={loadingClasses}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={loadingClasses ? 'Chargement...' : 'Nouvel élève'} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Nouvel élève</SelectItem>
                    {availableClasses.map((classe) => (
                      <SelectItem key={classe.id} value={classe.id}>
                        {classe.nom} {classe.niveau ? `- ${classe.niveau}` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground red ">
                  * Sélectionnez "Nouvel élève" si c'est votre première inscription. Sinon, choisissez votre {formuleValue.toLowerCase().includes('arabe') ? 'classe' : 'groupe'}.
                </p>
              </div>
            )}

            <div className="rounded-lg bg-green-50 dark:bg-green-950 p-4 border border-green-200 dark:border-green-800">
              <p className="text-sm text-green-900 dark:text-green-100">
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
              <CardTitle>Attestation d'assurance scolaire</CardTitle>
              <CardDescription>
                Document obligatoire pour finaliser l'inscription
              </CardDescription>
            </CardHeader>
            <CardContent>
              <UploadAssuranceEleve
                onAssuranceUploaded={(url) => {
                  logger.log('🔵 [Adulte] Assurance uploadée, URL reçue:', url);
                  setAssuranceUrl(url);
                  setValue('assurance_url', url);
                }}
                initialAssuranceUrl={assuranceUrl}
              />
              {errors.assurance_url && (
                <p className="text-sm text-red-600 mt-2">
                  <FileText className="inline h-4 w-4 mr-1" />
                  {errors.assurance_url.message}
                </p>
              )}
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
                  <p className="text-sm text-muted-foreground mt-1">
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
          <Link href="/inscription">
            <Button type="button" variant="outline" disabled={isPending}>
              <ChevronLeft className="mr-2 h-4 w-4" />
              Retour au choix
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
    </>
  );
}
