/**
 * Constantes pour les évaluations Arabe
 */

/**
 * Appréciations disponibles pour les évaluations Arabe
 */
export const APPRECIATIONS = [
  'Excellent',
  'Très bien',
  'Bien',
  'Assez bien',
  'Passable',
  'Insuffisant',
  'Absent',
] as const;

export type Appreciation = typeof APPRECIATIONS[number];
