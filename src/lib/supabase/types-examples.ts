/**
 * EXEMPLES D'UTILISATION DES TYPES SUPABASE
 *
 * Ce fichier contient des exemples d'utilisation des types générés
 * depuis la base de données Supabase.
 */

import type { Database, Tables, TablesInsert, TablesUpdate } from "@/types/database.types";

// ============================================
// TYPES DE LECTURE (Row)
// ============================================

// Type complet d'un élève (lecture depuis BDD)
export type Eleve = Tables<'eleves'>;

// Type complet d'une classe
export type Classe = Tables<'classes'>;

// Type complet d'un professeur
export type Professeur = Tables<'professeurs'>;

// Type complet d'une présence
export type Presence = Tables<'presences'>;

// Type complet d'une inscription
export type Inscription = Tables<'inscriptions'>;

// Type complet d'une affectation
export type AffectationProfClasse = Tables<'affectations_profs_classes'>;

// Type complet des points comportement
export type PointComportement = Tables<'points_comportement'>;

// ============================================
// TYPES D'INSERTION (Insert)
// ============================================

// Type pour créer un nouvel élève (champs requis uniquement)
export type NouvelEleve = TablesInsert<'eleves'>;

// Type pour créer une nouvelle classe
export type NouvelleClasse = TablesInsert<'classes'>;

// Type pour créer un nouveau professeur
export type NouveauProfesseur = TablesInsert<'professeurs'>;

// Type pour créer une nouvelle présence
export type NouvellePresence = TablesInsert<'presences'>;

// Type pour créer une nouvelle inscription
export type NouvelleInscription = TablesInsert<'inscriptions'>;

// ============================================
// TYPES DE MISE À JOUR (Update)
// ============================================

// Type pour mettre à jour un élève (tous champs optionnels)
export type MiseAJourEleve = TablesUpdate<'eleves'>;

// Type pour mettre à jour une classe
export type MiseAJourClasse = TablesUpdate<'classes'>;

// Type pour mettre à jour une présence
export type MiseAJourPresence = TablesUpdate<'presences'>;

// ============================================
// TYPES PERSONNALISÉS MÉTIER
// ============================================

// Élève avec sa classe (jointure)
export type EleveAvecClasse = Eleve & {
  classe: Classe | null;
};

// Présence avec élève et classe (jointures)
export type PresenceComplete = Presence & {
  eleve: Eleve;
  classe: Classe;
  professeur: Professeur | null;
};

// Classe avec ses professeurs (jointures)
export type ClasseAvecProfesseurs = Classe & {
  affectations: (AffectationProfClasse & {
    professeur: Professeur;
  })[];
};

// Statistiques de présence d'un élève
export type StatistiquesPresenceEleve = {
  eleve_id: string;
  nom_complet: string;
  total_presences: number;
  total_absences: number;
  total_retards: number;
  taux_presence: number; // Pourcentage
  absences_non_justifiees: number;
};

// ============================================
// ENUMS / CONSTANTES
// ============================================

// Statuts de présence possibles
export const STATUTS_PRESENCE = ['present', 'absent', 'retard'] as const;
export type StatutPresence = typeof STATUTS_PRESENCE[number];

// Formules d'inscription possibles
export const FORMULES_INSCRIPTION = [
  'Coran Homme',
  'Coran Femme',
  'Coran Enfant',
  'Arabe'
] as const;
export type FormuleInscription = typeof FORMULES_INSCRIPTION[number];

// Statuts d'inscription possibles
export const STATUTS_INSCRIPTION = [
  'en_attente',
  'contacte',
  'rdv_fixe',
  'valide',
  'refuse'
] as const;
export type StatutInscription = typeof STATUTS_INSCRIPTION[number];

// Sexes possibles
export const SEXES = ['M', 'F'] as const;
export type Sexe = typeof SEXES[number];

// Situations parents possibles
export const SITUATIONS_PARENTS = [
  'Mariés',
  'Divorcés',
  'Veuf/Veuve',
  'Autre'
] as const;
export type SituationParents = typeof SITUATIONS_PARENTS[number];

// Types de points comportement
export const TYPES_POINTS = ['positif', 'negatif'] as const;
export type TypePoint = typeof TYPES_POINTS[number];

// ============================================
// EXEMPLES D'UTILISATION PRATIQUES
// ============================================

/**
 * Exemple 1: Créer un nouvel élève
 */
export const exempleCreationEleve: NouvelEleve = {
  nom: 'Benali',
  prenom: 'Yasmine',
  date_naissance: '2015-06-15',
  sexe: 'F',
  nom_tuteur: 'Benali',
  prenom_tuteur: 'Fatima',
  telephone_tuteur: '+33612345678',
  adresse: '12 rue de la Paix',
  ville: 'Paris',
  formule_inscription: 'Coran Enfant',
  classe_id: null, // Sera affecté plus tard
  // Les champs avec valeurs par défaut sont optionnels:
  // actif: true (par défaut)
  // date_inscription: CURRENT_DATE (par défaut)
  // autorisation_sortie: false (par défaut)
};

/**
 * Exemple 2: Mettre à jour un élève (tous champs optionnels)
 */
export const exempleMiseAJourEleve: MiseAJourEleve = {
  classe_id: '550e8400-e29b-41d4-a716-446655440000', // Juste changer la classe
  telephone_tuteur: '+33698765432', // Et le téléphone
  // Tous les autres champs sont omis
};

/**
 * Exemple 3: Créer une présence
 */
export const exempleCreationPresence: NouvellePresence = {
  eleve_id: '550e8400-e29b-41d4-a716-446655440000',
  classe_id: '550e8400-e29b-41d4-a716-446655440001',
  professeur_id: '550e8400-e29b-41d4-a716-446655440002',
  statut: 'present', // 'present' | 'absent' | 'retard'
  // date: CURRENT_DATE (par défaut)
  // justifie: false (par défaut)
};

/**
 * Exemple 4: Fonction typée pour récupérer les élèves
 */
export async function getElevesAvecClasses(
  supabase: any // ReturnType<typeof createClient>
): Promise<EleveAvecClasse[]> {
  const { data, error } = await supabase
    .from('eleves')
    .select(`
      *,
      classe:classes(*)
    `)
    .eq('actif', true)
    .order('nom', { ascending: true });

  if (error) throw error;
  return data as EleveAvecClasse[];
}

/**
 * Exemple 5: Fonction typée pour créer un élève
 */
export async function creerEleve(
  supabase: any,
  nouvelEleve: NouvelEleve
): Promise<Eleve> {
  const { data, error } = await supabase
    .from('eleves')
    .insert(nouvelEleve)
    .select()
    .maybeSingle();

  if (error) throw error;
  return data as Eleve;
}

/**
 * Exemple 6: Fonction typée pour mettre à jour un élève
 */
export async function mettreAJourEleve(
  supabase: any,
  eleveId: string,
  modifications: MiseAJourEleve
): Promise<Eleve> {
  const { data, error } = await supabase
    .from('eleves')
    .update(modifications)
    .eq('id', eleveId)
    .select()
    .maybeSingle();

  if (error) throw error;
  return data as Eleve;
}
