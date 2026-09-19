import { z } from 'zod';
import { TELEPHONE_REGEX, TELEPHONE_MESSAGE, nettoyerTelephone } from './eleve';

/**
 * Schéma de validation pour une inscription adulte
 * Adapté de eleveSchema mais sans les champs tuteur et famille
 */
export const adulteSchema = z.object({
  // Identité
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

  // Coordonnées personnelles (stockées dans les champs telephone_tuteur et email_tuteur en BDD)
  telephone_principal: z.string()
    .transform(nettoyerTelephone)
    .pipe(z.string().regex(TELEPHONE_REGEX, TELEPHONE_MESSAGE)),

  email: z.string()
    .email('Email invalide')
    .min(1, 'L\'email est obligatoire'),

  adresse: z.string()
    .min(5, 'L\'adresse doit contenir au moins 5 caractères')
    .max(500, 'L\'adresse ne peut pas dépasser 500 caractères'),

  code_postal: z.string().regex(/^\d{5}$/, 'Code postal invalide (5 chiffres)').nullable().or(z.literal('')),

  ville: z.string().min(2, 'La ville doit contenir au moins 2 caractères').max(100, 'La ville ne peut pas dépasser 100 caractères').nullable().or(z.literal('')),

  // Situation personnelle (stocké dans situation_parents en BDD)
  situation_personnelle: z.enum(['Célibataire', 'Mariés', 'Divorcés', 'Veuf/Veuve', 'Autre'], { message: 'Veuillez sélectionner une situation' }).nullable(),

  // Informations spécifiques
  handicap: z.string().max(500, 'La description ne peut pas dépasser 500 caractères').nullable().or(z.literal('')),

  allergies: z.string().max(500, 'La description ne peut pas dépasser 500 caractères').nullable().or(z.literal('')),

  autorisation_photo: z.boolean().default(true),

  besoin_prise_en_charge: z.boolean().default(false),

  accepte_prise_en_charge: z.boolean(),

  accepte_reglement: z.boolean().refine((val) => val === true, {
    message: 'Vous devez accepter le règlement intérieur',
  }),

  // Photo (optionnelle pour adultes)
  photo_url: z.string().nullable().or(z.literal('')),

  // Assurance (optionnelle)
  assurance_url: z.string().nullable().or(z.literal('')),

  // Formule inscription
  formule_inscription: z.enum([
    'Coran Homme',
    'Coran Femme Semaine',
    'Coran Femme Weekend',
    'Arabe Adulte'
  ], { message: 'Veuillez sélectionner une formule' }),

  // Affectation classe
  classe_id: z.string().uuid('ID de classe invalide').nullable(),

  // Statut
  actif: z.boolean(),
});

/**
 * Type TypeScript inféré du schéma
 */
export type AdulteFormData = z.infer<typeof adulteSchema>;

/**
 * Valeurs par défaut pour le formulaire adulte
 */
export const adulteDefaultValues: Partial<AdulteFormData> = {
  sexe: 'M',
  autorisation_photo: true,
  besoin_prise_en_charge: false,
  accepte_prise_en_charge: false,
  accepte_reglement: false,
  actif: true,
  classe_id: null,
  lieu_naissance: null,
  code_postal: null,
  ville: null,
  situation_personnelle: null,
  handicap: null,
  allergies: null,
  photo_url: null,
  assurance_url: '', // Optionnel
};
