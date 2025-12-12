'use server';

import { createClient } from '@/lib/supabase/server';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

export type EleveArchive = {
  id: string;
  nom: string;
  prenom: string;
  date_naissance: string | null;
  sexe: string | null;
  photo_url: string | null;
  annee_scolaire: string | null;
  actif: boolean;
  archived: boolean;
  classe?: {
    nom: string;
  } | null;
};

/**
 * Récupère tous les élèves archivés de l'organisation
 */
export async function getElevesArchives(): Promise<ActionResult<EleveArchive[]>> {
  try {
    const supabase = await createClient();
    const orgId = await getCurrentUserOrganisationId();

    if (!orgId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const { data, error } = await supabase
      .from('eleves')
      .select(`
        id,
        nom,
        prenom,
        date_naissance,
        sexe,
        photo_url,
        annee_scolaire,
        actif,
        archived,
        classe:classes(nom)
      `)
      .eq('organisation_id', orgId)
      .eq('archived', true)
      .order('annee_scolaire', { ascending: false })
      .order('nom', { ascending: true });

    if (error) throw error;

    return { success: true, data: data as EleveArchive[] };
  } catch (error) {
    console.error('Erreur getElevesArchives:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue',
    };
  }
}

/**
 * Récupère les détails d'un élève archivé avec toutes ses données
 */
export async function getEleveArchiveDetails(eleveId: string) {
  try {
    const supabase = await createClient();
    const orgId = await getCurrentUserOrganisationId();

    if (!orgId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    // Récupérer l'élève
    const { data: eleve, error: eleveError } = await supabase
      .from('eleves')
      .select('*')
      .eq('id', eleveId)
      .eq('organisation_id', orgId)
      .eq('archived', true)
      .single();

    if (eleveError) throw eleveError;

    // Récupérer les présences archivées
    const { data: presences, error: presencesError } = await supabase
      .from('presences')
      .select('*')
      .eq('eleve_id', eleveId)
      .eq('annee_scolaire', eleve.annee_scolaire)
      .order('date', { ascending: false });

    if (presencesError) throw presencesError;

    // Récupérer les récitations archivées
    const { data: recitations, error: recitationsError } = await supabase
      .from('recitations_coran')
      .select('*')
      .eq('eleve_id', eleveId)
      .eq('annee_scolaire', eleve.annee_scolaire)
      .order('date_recitation', { ascending: false });

    if (recitationsError) throw recitationsError;

    // Récupérer les déductions de points archivées
    const { data: deductions, error: deductionsError } = await supabase
      .from('deductions_points')
      .select('*')
      .eq('eleve_id', eleveId)
      .eq('annee_scolaire', eleve.annee_scolaire)
      .order('date', { ascending: false });

    if (deductionsError) throw deductionsError;

    // Récupérer les punitions archivées
    const { data: punitions, error: punitionsError } = await supabase
      .from('punitions')
      .select('*')
      .eq('eleve_id', eleveId)
      .eq('annee_scolaire', eleve.annee_scolaire)
      .order('date_creation', { ascending: false });

    if (punitionsError) throw punitionsError;

    return {
      success: true,
      data: {
        eleve,
        presences: presences || [],
        recitations: recitations || [],
        deductions: deductions || [],
        punitions: punitions || [],
      },
    };
  } catch (error) {
    console.error('Erreur getEleveArchiveDetails:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue',
    };
  }
}
