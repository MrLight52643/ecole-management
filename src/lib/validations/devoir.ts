import { z } from 'zod';

/**
 * Schéma de validation pour la création/modification d'un devoir
 */
export const devoirSchema = z.object({
  titre: z.string()
    .min(3, 'Le titre doit contenir au moins 3 caractères')
    .max(200, 'Le titre ne peut pas dépasser 200 caractères'),

  description: z.string()
    .max(2000, 'La description ne peut pas dépasser 2000 caractères')
    .optional()
    .nullable(),

  note: z.string()
    .max(1000, 'La note ne peut pas dépasser 1000 caractères')
    .optional()
    .nullable(),

  deadline: z.string()
    .optional()
    .nullable()
    .refine((val) => {
      if (!val) return true;
      const date = new Date(val);
      return !isNaN(date.getTime());
    }, 'Format de date invalide'),

  // Assignation (soit élève, soit classe - mutuellement exclusif)
  assignation_type: z.enum(['eleve', 'classe']),

  eleve_id: z.string().uuid().optional().nullable(),
  classe_id: z.string().uuid().optional().nullable(),
}).refine(
  (data) => {
    // Si assignation_type = 'eleve', eleve_id doit être fourni
    if (data.assignation_type === 'eleve') {
      return !!data.eleve_id;
    }
    // Si assignation_type = 'classe', classe_id doit être fourni
    if (data.assignation_type === 'classe') {
      return !!data.classe_id;
    }
    return true;
  },
  {
    message: 'Vous devez sélectionner un élève ou une classe selon le type d\'assignation',
    path: ['assignation_type'],
  }
);

export type DevoirFormData = z.infer<typeof devoirSchema>;

/**
 * Schéma pour marquer des devoirs comme vus (consultation par le parent)
 */
export const marquerDevoirsVusSchema = z.array(
  z.object({
    devoir_id: z.string().uuid(),
    eleve_id: z.string().uuid(),
  })
).max(200);

export type MarquerDevoirsVusData = z.infer<typeof marquerDevoirsVusSchema>;

/**
 * Statuts de validation d'un devoir par le professeur
 */
export const DEVOIR_STATUTS = {
  fait: 'Fait',
  partiel: 'Partiellement fait',
  non_fait: 'Non fait',
} as const;

export type DevoirStatut = keyof typeof DEVOIR_STATUTS;

/**
 * Schéma pour valider un devoir pour un élève
 */
export const validerDevoirSchema = z.object({
  devoir_id: z.string().uuid(),
  eleve_id: z.string().uuid(),
  statut: z.enum(['fait', 'partiel', 'non_fait']),
  commentaire: z.string()
    .max(500, 'Le commentaire ne peut pas dépasser 500 caractères')
    .optional()
    .nullable(),
});

export type ValiderDevoirData = z.infer<typeof validerDevoirSchema>;

/**
 * Valeurs par défaut pour le formulaire de devoir
 */
export const devoirDefaultValues: Partial<DevoirFormData> = {
  titre: '',
  description: null,
  note: null,
  deadline: null,
  assignation_type: 'classe',
  eleve_id: null,
  classe_id: null,
};
