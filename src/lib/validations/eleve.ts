import { z } from 'zod';

// Numéro français (0612345678, +33612345678) ou international (+ suivi de 8 à 15 chiffres)
export const TELEPHONE_REGEX = /^(?:(?:\+33|0)[1-9]\d{8}|\+\d{8,15})$/;
export const TELEPHONE_MESSAGE = 'Numéro de téléphone invalide (ex: 0612345678, +33612345678 ou +212612345678)';

// Retire espaces, points, tirets et parenthèses ; convertit le préfixe 00 en +
export const nettoyerTelephone = (value: string) => value.replace(/[\s.\-()]/g, '').replace(/^00/, '+');

/**
 * Schéma de validation pour un élève
 * Tous les champs correspondent à la table `eleves` dans Supabase
 */
export const eleveSchema = z.object({
  // Identité élève
  nom: z.string()
    .min(2, 'Le nom doit contenir au moins 2 caractères')
    .max(100, 'Le nom ne peut pas dépasser 100 caractères'),

  prenom: z.string()
    .min(2, 'Le prénom doit contenir au moins 2 caractères')
    .max(100, 'Le prénom ne peut pas dépasser 100 caractères'),

  date_naissance: z.string()
    .refine((date) => {
      const parsed = new Date(date);
      return !isNaN(parsed.getTime());
    }, 'Date de naissance invalide'),

  lieu_naissance: z.string().max(255, 'Le lieu de naissance ne peut pas dépasser 255 caractères').nullable(),

  sexe: z.enum(['M', 'F'], { message: 'Veuillez sélectionner un sexe' }),

  // Tuteur légal
  nom_tuteur: z.string()
    .min(2, 'Le nom du tuteur doit contenir au moins 2 caractères')
    .max(100, 'Le nom du tuteur ne peut pas dépasser 100 caractères'),

  prenom_tuteur: z.string()
    .min(2, 'Le prénom du tuteur doit contenir au moins 2 caractères')
    .max(100, 'Le prénom du tuteur ne peut pas dépasser 100 caractères'),

  telephone_tuteur: z.string()
    .transform(nettoyerTelephone)
    .pipe(z.string().regex(TELEPHONE_REGEX, TELEPHONE_MESSAGE)),

  telephone_maman: z.string()
    .transform(nettoyerTelephone)
    .pipe(z.string()
      .min(1, 'Le numéro de téléphone de la maman est obligatoire')
      .regex(TELEPHONE_REGEX, TELEPHONE_MESSAGE)),

  telephone_tuteur_2: z.string().transform(nettoyerTelephone).pipe(z.string().regex(TELEPHONE_REGEX, TELEPHONE_MESSAGE)).nullable().or(z.literal('')),

  email_tuteur: z.string().email('Email invalide').nullable().or(z.literal('')),

  adresse: z.string()
    .min(5, 'L\'adresse doit contenir au moins 5 caractères')
    .max(500, 'L\'adresse ne peut pas dépasser 500 caractères'),

  code_postal: z.string().regex(/^\d{5}$/, 'Code postal invalide (5 chiffres)').nullable().or(z.literal('')),

  ville: z.string().min(2, 'La ville doit contenir au moins 2 caractères').max(100, 'La ville ne peut pas dépasser 100 caractères').nullable().or(z.literal('')),

  // Situation familiale
  situation_parents: z.enum(['Mariés', 'Divorcés', 'Veuf/Veuve', 'Autre'], { message: 'Veuillez sélectionner une situation' }).nullable(),

  nombre_freres_soeurs: z.number()
    .int('Le nombre doit être un entier')
    .min(0, 'Le nombre ne peut pas être négatif')
    .max(20, 'Nombre maximum: 20'),

  // Informations spécifiques
  handicap: z.string().max(500, 'La description ne peut pas dépasser 500 caractères').nullable().or(z.literal('')),

  allergies: z.string().max(500, 'La description ne peut pas dépasser 500 caractères').nullable().or(z.literal('')),

  autorisation_sortie: z.boolean(),

  autorisation_photo: z.boolean(),

  besoin_prise_en_charge: z.boolean(),

  accepte_prise_en_charge: z.boolean().optional().default(false),

  accepte_reglement: z.boolean().refine((val) => val === true, {
    message: 'Vous devez accepter le règlement intérieur',
  }),

  // Préférences WhatsApp (au moins un doit être coché)
  whatsapp_pere: z.boolean(),
  whatsapp_maman: z.boolean(),

  // Photo élève (OBLIGATOIRE pour les enfants)
  photo_url: z.string()
    .min(1, 'La photo de l\'élève est obligatoire'),

  // Assurance élève (optionnelle)
  assurance_url: z.string().nullable().or(z.literal('')),

  // Formule inscription
  formule_inscription: z.enum([
    'Coran Homme',
    'Coran Enfant',
    'Coran Femme Semaine',
    'Coran Femme Weekend',
    'Arabe Enfant',
    'Arabe Adulte'
  ], { message: 'Veuillez sélectionner une formule' }),

  // Affectation classe
  classe_id: z.string().uuid('ID de classe invalide').nullable().or(z.literal('')).optional(),

  // Statut
  actif: z.boolean(),
}).refine((data) => data.whatsapp_pere || data.whatsapp_maman, {
  message: 'Vous devez sélectionner au moins un numéro pour WhatsApp (père ou mère)',
  path: ['whatsapp_pere'], // Afficher l'erreur sur le premier checkbox
});

/**
 * Type TypeScript inféré du schéma
 */
export type EleveFormData = z.infer<typeof eleveSchema>;

/**
 * Schéma pour la création (tous les champs requis sauf optionnels)
 */
export const createEleveSchema = eleveSchema;

/**
 * Schéma pour la mise à jour (tous les champs optionnels)
 */
export const updateEleveSchema = eleveSchema.partial();

/**
 * Valeurs par défaut pour le formulaire
 */
export const eleveDefaultValues: Partial<EleveFormData> = {
  sexe: 'M',
  nombre_freres_soeurs: 0,
  autorisation_sortie: false,
  autorisation_photo: false,
  besoin_prise_en_charge: false,
  accepte_prise_en_charge: false,
  accepte_reglement: false,
  whatsapp_pere: false,
  whatsapp_maman: false,
  actif: true,
  classe_id: null,
  lieu_naissance: null,
  telephone_tuteur_2: null,
  email_tuteur: null,
  code_postal: null,
  ville: null,
  situation_parents: null,
  handicap: null,
  allergies: null,
  photo_url: '', // Obligatoire - doit être rempli
  assurance_url: '', // Optionnel
};
