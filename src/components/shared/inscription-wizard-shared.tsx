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
import { dateLocale } from '@/lib/utils/dates';

const BLUE = '#3b82f6';
const STEP_LABEL_ACTIVE = { fontSize: 11.5, fontWeight: 700, color: BLUE, lineHeight: 1.3 };
const STEP_LABEL_DONE   = { fontSize: 11.5, fontWeight: 700, color: BLUE, lineHeight: 1.3 };
const STEP_LABEL_IDLE   = { fontSize: 11.5, fontWeight: 700, color: '#9ca3af', lineHeight: 1.3 };

function WizardStepper({ current, steps }: { current: number; steps: typeof STEPS }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 0, marginBottom: 32, position: 'relative' }}>
      {steps.map((s, i) => {
        const done   = s.id < current;
        const active = s.id === current;
        return (
          <div key={s.id} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative' }}>
            {i < steps.length - 1 && (
              <div style={{ position: 'absolute', top: 16, left: '50%', width: '100%', height: 2, background: done ? BLUE : '#e5e7eb', zIndex: 0 }} />
            )}
            <div style={{
              width: 32, height: 32, borderRadius: '50%',
              background: active || done ? BLUE : 'white',
              border: `2px solid ${active || done ? BLUE : '#d1d5db'}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 13, fontWeight: 700, color: active || done ? 'white' : '#9ca3af',
              zIndex: 1, flexShrink: 0,
            }}>
              {done ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
              ) : s.id}
            </div>
            <div style={{ textAlign: 'center', marginTop: 6 }}>
              <div style={active ? STEP_LABEL_ACTIVE : done ? STEP_LABEL_DONE : STEP_LABEL_IDLE}>{s.title}</div>
              <div style={{ ...(active ? STEP_LABEL_ACTIVE : done ? STEP_LABEL_DONE : STEP_LABEL_IDLE), fontSize: 10.5 }}>{s.description}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function SectionCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div style={{ border: '1.5px solid #e5e7eb', borderRadius: 12, padding: '24px 24px 28px', background: '#fff', display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div>
        <h3 style={{ fontSize: 16, fontWeight: 700, color: '#1a1f36' }}>{title}</h3>
        {subtitle && <p style={{ fontSize: 13, color: BLUE, fontWeight: 500, marginTop: 2 }}>{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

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
    5: ['accepte_reglement'],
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
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '40px 0 20px' }}>
        <div style={{ width: 72, height: 72, borderRadius: '50%', background: '#dcfce7', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 24 }}>
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        </div>
        <h2 style={{ fontSize: 24, fontWeight: 800, color: '#1a1f36', marginBottom: 10 }}>Inscription envoyée !</h2>
        <p style={{ fontSize: 14, color: '#6b7280', maxWidth: 380, lineHeight: 1.7, marginBottom: 28 }}>
          Votre demande d&apos;inscription a bien été transmise. L&apos;équipe pédagogique l&apos;examinera et vous contactera prochainement.
        </p>
        <Link
          href="/inscription"
          style={{ padding: '12px 28px', borderRadius: 10, background: '#1a1f36', color: 'white', textDecoration: 'none', fontWeight: 600, fontSize: 14 }}
        >
          Retour à l&apos;accueil
        </Link>
      </div>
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
      {/* Stepper */}
      <WizardStepper current={currentStep} steps={STEPS} />

      {/* Step 1: Identité de l'élève */}
      {currentStep === 1 && (
        <SectionCard title="Identité de l'élève" subtitle="Informations personnelles de l'élève">
          <div className="space-y-4">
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
                  max={dateLocale()}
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
          </div>
        </SectionCard>
      )}

      {/* Step 2: Tuteur légal */}
      {currentStep === 2 && (
        <SectionCard title="Tuteur légal" subtitle="Coordonnées du responsable de l'élève">
          <div className="space-y-4">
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
          </div>
        </SectionCard>
      )}

      {/* Step 3: Situation familiale */}
      {currentStep === 3 && (
        <SectionCard title="Situation familiale" subtitle="Informations complémentaires sur l'élève">
          <div className="space-y-4">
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
          </div>
        </SectionCard>
      )}

      {/* Step 4: Formule d'inscription */}
      {currentStep === 4 && (
        <SectionCard title="Formule d'inscription" subtitle="Choix du cours pour l'élève">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="formule_inscription">Formule d&apos;inscription *</Label>
                <p style={{ fontSize: 12.5, color: '#e05252', fontWeight: 700, marginBottom: 8, lineHeight: 1.4 }}>
                  CHOISISSEZ UN GROUPE AVANT DE PASSER À L&apos;ÉTAPE SUIVANTE POUR LES ANCIENS ÉLÈVES
                </p>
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

            <div style={{ background: '#eff6ff', borderRadius: 8, padding: '12px 16px', fontSize: 13, color: '#1d4ed8', lineHeight: 1.5 }}>
              <strong>Note :</strong> L&apos;inscription sera examinée par l&apos;équipe pédagogique.
            </div>
          </div>
        </SectionCard>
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

          <div style={{
            border: `1.5px solid ${watch('accepte_reglement') ? '#22c55e' : '#fde68a'}`,
            borderRadius: 10, padding: '16px 18px',
            background: watch('accepte_reglement') ? '#f0fdf4' : '#fffbeb',
            transition: 'all 0.2s',
          }}>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, cursor: 'pointer', fontSize: 13.5, color: '#374151', lineHeight: 1.5 }}>
              <input
                type="checkbox"
                id="accepte_reglement"
                checked={watch('accepte_reglement') || false}
                onChange={(e) => setValue('accepte_reglement', e.target.checked)}
                style={{ marginTop: 2, accentColor: BLUE, width: 15, height: 15, flexShrink: 0 }}
              />
              <span>
                J&apos;ai lu et j&apos;accepte le règlement intérieur de l&apos;établissement <span style={{ color: '#e05252', fontWeight: 700 }}>*</span><br />
                <span style={{ fontSize: 12, color: BLUE }}>En cochant cette case, vous confirmez avoir pris connaissance du règlement intérieur.</span>
              </span>
            </label>
            {errors.accepte_reglement && (
              <p className="text-sm text-red-600 mt-2">{errors.accepte_reglement.message}</p>
            )}
          </div>
        </div>
      )}

      {/* Navigation Buttons */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 28 }}>
        {currentStep === 1 ? (
          showBackButton ? (
            <Link href="/inscription" style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '10px 20px', borderRadius: 8, border: '1.5px solid #d1d5db', background: 'white', fontSize: 14, fontWeight: 600, color: '#374151', textDecoration: 'none' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="15 18 9 12 15 6"/></svg>
              Retour au choix
            </Link>
          ) : <div />
        ) : (
          <button
            type="button"
            onClick={prevStep}
            disabled={isPending}
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '10px 20px', borderRadius: 8, border: '1.5px solid #d1d5db', background: 'white', fontSize: 14, fontWeight: 600, color: '#374151', cursor: 'pointer' }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="15 18 9 12 15 6"/></svg>
            Précédent
          </button>
        )}

        {currentStep < STEPS.length ? (
          <button
            type="button"
            onClick={nextStep}
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '10px 24px', borderRadius: 8, border: 'none', background: BLUE, fontSize: 14, fontWeight: 600, color: 'white', cursor: 'pointer' }}
          >
            Suivant
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="9 18 15 12 9 6"/></svg>
          </button>
        ) : (
          <button
            type="submit"
            disabled={isPending}
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '10px 24px', borderRadius: 8, border: 'none', background: isPending ? '#93c5fd' : BLUE, fontSize: 14, fontWeight: 600, color: 'white', cursor: isPending ? 'not-allowed' : 'pointer' }}
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Envoi en cours...
              </>
            ) : submitButtonText}
          </button>
        )}
      </div>
    </form>
    </>
  );
}
