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
import { CheckCircle, ChevronLeft, ChevronRight, Loader2, Home, FileText, AlertTriangle } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { logger } from '@/lib/utils/logger';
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
  const [showErrorDialog, setShowErrorDialog] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<EleveFormData>({
    resolver: zodResolver(eleveSchema),
    defaultValues: eleveDefaultValues,
    mode: 'onSubmit',
    criteriaMode: 'all',
  });

  // Surveiller les erreurs de validation (juste pour debug, ne pas déclencher onError ici)
  useEffect(() => {
    logger.log('👀 [DEBUG] useEffect errors déclenché, nombre erreurs:', Object.keys(errors).length);
    if (Object.keys(errors).length > 0) {
      logger.log('🔴 [DEBUG] Erreurs présentes dans formState:', Object.keys(errors));
    }
  }, [errors]);

  // Surveiller les changements de validationErrors
  useEffect(() => {
    logger.log('🔍 [STATE] validationErrors a changé:', validationErrors);
    logger.log('📊 [STATE] Nombre d\'erreurs:', validationErrors.length);
    if (validationErrors.length > 0) {
      logger.log('⚠️  [STATE] Le bloc d\'erreur devrait s\'afficher maintenant !');
    }
  }, [validationErrors]);

  // Charger les classes quand la formule change
  const formuleValue = watch('formule_inscription');

  useEffect(() => {
    if (formuleValue) {
      setLoadingClasses(true);
      logger.log('🔍 Formule sélectionnée:', formuleValue);
      getClassesByFormule(formuleValue).then((result) => {
        logger.log('📊 Résultat getClassesByFormule:', result);
        if (result.success && result.data) {
          logger.log('✅ Classes trouvées:', result.data.length);
          setAvailableClasses(result.data);
        } else {
          logger.log('❌ Erreur ou pas de classes:', result.error);
          setAvailableClasses([]);
        }
        setLoadingClasses(false);
      });
    } else {
      setAvailableClasses([]);
    }
  }, [formuleValue]);

  const onSubmit = (data: EleveFormData) => {
    logger.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    logger.log('✅ [SUBMIT] VALIDATION RÉUSSIE - onSubmit appelé');
    logger.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    logger.log('📋 [SUBMIT] Données du formulaire:', data);
    logger.log('📷 [SUBMIT] Photo URL:', photoUrl);
    logger.log('📄 [SUBMIT] Assurance URL:', assuranceUrl);
    logger.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Effacer les erreurs de validation précédentes
    setValidationErrors([]);

    // Vérifier que l'assurance est bien uploadée (obligatoire)
    if (!assuranceUrl || assuranceUrl.trim() === '') {
      logger.error('❌ [SUBMIT] ERREUR: Assurance manquante');
      setValidationErrors(['Attestation d\'assurance']);
      toast.error('Veuillez uploader l\'attestation d\'assurance');
      return;
    }

    logger.log('🚀 [SUBMIT] Lancement de la soumission API...');
    startTransition(async () => {
      const result = await handleFormSubmit(data, photoUrl, assuranceUrl);

      logger.log('📡 [SUBMIT] Résultat API:', result);

      if (result.success) {
        logger.log('✅ [SUBMIT] SUCCÈS - Inscription enregistrée');
        setIsSuccess(true);
        onSuccess?.();
      } else {
        logger.error('❌ [SUBMIT] ÉCHEC:', result.error);
        toast.error(result.error || 'Erreur lors de l\'inscription');
      }
    });
  };

  // Wrapper pour capturer les erreurs de validation manuellement
  const handleFormValidation = (e: React.FormEvent) => {
    e.preventDefault();

    // Ne valider que si on est à la dernière étape
    if (currentStep !== STEPS.length) {
      logger.log('⏭️ [SUBMIT] Pas à la dernière étape, ignoré');
      return;
    }

    logger.log('\n╔═══════════════════════════════════════════════╗');
    logger.log('║  🚀 BOUTON SUBMIT CLIQUÉ                     ║');
    logger.log('╚═══════════════════════════════════════════════╝');
    logger.log('📍 [SUBMIT] Étape actuelle:', currentStep);
    logger.log('📋 [SUBMIT] Valeurs du formulaire:', watch());
    logger.log('📷 [SUBMIT] Photo URL:', photoUrl);
    logger.log('📄 [SUBMIT] Assurance URL:', assuranceUrl);
    logger.log('✅ [SUBMIT] Accepte règlement:', watch('accepte_reglement'));
    logger.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Déclencher la validation react-hook-form (SANS await)
    // Catcher la Promise pour éviter "Uncaught in promise"
    logger.log('🔍 [SUBMIT] Lancement de la validation react-hook-form...');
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
    logger.log('✅ [SUBMIT] handleSubmit() exécuté\n');
  };

  const onError = (errors: any) => {
    logger.log('\n╔═══════════════════════════════════════════════╗');
    logger.log('║  ❌ ERREURS DE VALIDATION DÉTECTÉES          ║');
    logger.log('╚═══════════════════════════════════════════════╝');
    logger.log('🔴 [VALIDATION] onError appelé');
    logger.log('📊 [VALIDATION] Nombre d\'erreurs:', Object.keys(errors).length);
    logger.log('📋 [VALIDATION] Détail des erreurs:', JSON.stringify(errors, null, 2));
    logger.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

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
      whatsapp_pere: 'Numéro WhatsApp (père ou mère)',
      nombre_freres_soeurs: 'Nombre de frères et sœurs',
    };

    // Map des champs vers leur étape
    const stepMap: Record<string, number> = {
      nom: 1,
      prenom: 1,
      date_naissance: 1,
      sexe: 1,
      nom_tuteur: 2,
      prenom_tuteur: 2,
      telephone_tuteur: 2,
      telephone_maman: 2,
      whatsapp_pere: 2,
      email_tuteur: 2,
      adresse: 2,
      code_postal: 2,
      ville: 2,
      situation_parents: 3,
      nombre_freres_soeurs: 3,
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

    // Stocker les erreurs dans le state pour affichage dans la page
    logger.log('📝 [VALIDATION] Liste des champs manquants construite:');
    champsManquants.forEach((champ, i) => {
      logger.log(`   ${i + 1}. ${champ}`);
    });
    logger.log(`\n🎯 [VALIDATION] Première étape avec erreur: ${premiereEtapeErreur}`);

    logger.log('💾 [VALIDATION] Mise à jour du state validationErrors...');
    setValidationErrors(champsManquants);
    logger.log('✅ [VALIDATION] State validationErrors mis à jour avec', champsManquants.length, 'erreur(s)\n');

    // 1. Ouvrir la pop-up d'erreur
    logger.log('🔔 [VALIDATION] Ouverture de la pop-up d\'erreur...');
    setShowErrorDialog(true);

    // 2. Scroll vers le haut
    logger.log('⬆️  [VALIDATION] Scroll vers le haut...');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // 3. Retour à la première étape avec erreur
    logger.log(`🔄 [VALIDATION] Retour à l'étape ${premiereEtapeErreur}`);
    setCurrentStep(premiereEtapeErreur);

    logger.log('╔═══════════════════════════════════════════════╗');
    logger.log('║  ✅ TRAITEMENT DES ERREURS TERMINÉ           ║');
    logger.log('╚═══════════════════════════════════════════════╝\n');
  };

  // Champs requis par étape
  const requiredFieldsByStep: Record<number, string[]> = {
    1: ['nom', 'prenom', 'date_naissance', 'sexe'],
    2: ['nom_tuteur', 'prenom_tuteur', 'telephone_tuteur', 'telephone_maman', 'adresse', 'whatsapp_check'],
    3: ['nombre_freres_soeurs'],
    4: ['formule_inscription'],
    5: ['accepte_reglement', 'assurance_url'],
  };

  // Labels pour les messages d'erreur
  const fieldLabels: Record<string, string> = {
    nom: 'Nom de l\'élève',
    prenom: 'Prénom de l\'élève',
    date_naissance: 'Date de naissance',
    sexe: 'Sexe',
    nom_tuteur: 'Nom du tuteur',
    prenom_tuteur: 'Prénom du tuteur',
    telephone_tuteur: 'Téléphone père',
    telephone_maman: 'Téléphone mère',
    adresse: 'Adresse',
    whatsapp_check: 'Numéro WhatsApp (père ou mère)',
    nombre_freres_soeurs: 'Nombre de frères et sœurs',
    formule_inscription: 'Formule d\'inscription',
    accepte_reglement: 'Règlement intérieur',
    assurance_url: 'Attestation d\'assurance',
  };

  const validateCurrentStep = (): boolean => {
    const requiredFields = requiredFieldsByStep[currentStep] || [];
    const values = getValues();
    const missingFields: string[] = [];

    requiredFields.forEach((field) => {
      // Cas spécial : vérifier qu'au moins un WhatsApp est coché
      if (field === 'whatsapp_check') {
        if (!values.whatsapp_pere && !values.whatsapp_maman) {
          missingFields.push(fieldLabels[field] || field);
        }
        return;
      }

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

  // Log de l'état du composant à chaque render
  logger.log('🔄 [RENDER] Rendu du composant');
  logger.log('   - currentStep:', currentStep);
  logger.log('   - isSuccess:', isSuccess);
  logger.log('   - isPending:', isPending);
  logger.log('   - validationErrors.length:', validationErrors.length);
  logger.log('   - photoUrl:', photoUrl);
  logger.log('   - assuranceUrl:', assuranceUrl);

  if (isSuccess) {
    logger.log('✅ [RENDER] Affichage de l\'écran de succès');
    return (
      <Card className="border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100 dark:bg-green-900">
            <CheckCircle className="h-10 w-10 text-green-600 dark:text-green-400" />
          </div>
          <CardTitle className="text-2xl text-green-900 dark:text-green-100">Inscription enregistrée !</CardTitle>
          <CardDescription className="text-green-700 dark:text-green-300">
            L&apos;inscription a été enregistrée avec succès.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center space-y-4">
          <p className="text-foreground">
            L&apos;élève sera bientôt contacté pour confirmer l&apos;inscription.
          </p>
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
                  className={`flex h-10 w-10 items-center justify-center rounded-full border-2 font-semibold ${
                    currentStep >= step.id
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border bg-card text-muted-foreground'
                  }`}
                >
                  {step.id}
                </div>
                {index < STEPS.length - 1 && (
                  <div
                    className={`h-1 flex-1 ${
                      currentStep > step.id ? 'bg-blue-600' : 'bg-border'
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
                    className="h-4 w-4 rounded border"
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
                    className="h-4 w-4 rounded border"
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
                  className="h-4 w-4 rounded border-input"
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
                  className="h-4 w-4 rounded border-input"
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
                  className="h-4 w-4 rounded border-input"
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

            <div className="rounded-lg bg-blue-50 dark:bg-blue-950 p-4 border border-blue-200 dark:border-blue-800">
              <p className="text-sm text-blue-900 dark:text-blue-100">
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
              <CardTitle>Attestation d'assurance scolaire</CardTitle>
              <CardDescription>
                Document obligatoire pour finaliser l'inscription
              </CardDescription>
            </CardHeader>
            <CardContent>
              <UploadAssuranceEleve
                onAssuranceUploaded={(url) => {
                  logger.log('🔵 [Inscription] Assurance uploadée, URL reçue:', url);
                  setAssuranceUrl(url);
                  // IMPORTANT: Mettre à jour le champ du formulaire pour la validation Zod
                  setValue('assurance_url', url, { shouldValidate: true });
                  logger.log('🔵 [Inscription] setValue assurance_url appelé avec:', url);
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
                  <p className="text-sm text-muted-foreground mt-1">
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
    </>
  );
}
