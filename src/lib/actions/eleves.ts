'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { eleveSchema, type EleveFormData } from '@/lib/validations/eleve';
import type { Tables, TablesInsert, TablesUpdate } from '@/types/database.types';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
};

type Eleve = Tables<'eleves'>;

/**
 * Récupérer tous les élèves actifs avec leur classe
 */
export async function getEleves(): Promise<ActionResult<Eleve[]>> {
  try {
    const supabase = await createClient();

    // Récupérer l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId();

    let query = supabase
      .from('eleves')
      .select(`
        *,
        classe:classes(id, nom, niveau)
      `)
      .eq('actif', true)
      .order('nom', { ascending: true })
      .order('prenom', { ascending: true });

    // Si l'utilisateur a une organisation, filtrer par celle-ci
    if (orgId !== undefined && orgId !== null) {
      query = query.eq('organisation_id', orgId);
    }

    const { data, error } = await query;

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, data: data as Eleve[] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des élèves',
    };
  }
}

/**
 * Récupérer un élève par ID
 */
export async function getEleveById(id: string): Promise<ActionResult<Eleve>> {
  try {
    const supabase = await createClient();

    // Récupérer l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId();

    // Vérifier l'utilisateur connecté
    const { data: { user } } = await supabase.auth.getUser();
    console.log('[getEleveById] User:', user?.email || 'Non connecté');
    console.log('[getEleveById] ID recherché:', id);

    let query = supabase
      .from('eleves')
      .select(`
        *,
        classe:classes(id, nom, niveau)
      `)
      .eq('id', id);

    // Si l'utilisateur a une organisation, filtrer par celle-ci
    if (orgId !== undefined && orgId !== null) {
      query = query.eq('organisation_id', orgId);
    }

    const { data, error } = await query.single();

    console.log('[getEleveById] Résultat:', { data: !!data, error: error?.message });

    if (error) {
      console.error('[getEleveById] Erreur Supabase:', error);
      return { success: false, error: error.message };
    }

    if (!data) {
      return { success: false, error: 'Élève non trouvé' };
    }

    return { success: true, data: data as Eleve };
  } catch (error) {
    console.error('[getEleveById] Exception:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération de l\'élève',
    };
  }
}

/**
 * Créer un nouvel élève
 */
export async function createEleve(formData: EleveFormData): Promise<ActionResult<Eleve>> {
  console.log('📝 [createEleve] START with data:', formData);
  try {
    // Valider les données
    const validatedData = eleveSchema.parse(formData);
    console.log('✅ [createEleve] Data validated');

    const supabase = await createClient();

    // Récupérer l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId();
    console.log('🔐 [createEleve] Organisation ID:', orgId);

    // Préparer les données pour l'insertion
    const insertData: TablesInsert<'eleves'> = {
      nom: validatedData.nom,
      prenom: validatedData.prenom,
      date_naissance: validatedData.date_naissance,
      lieu_naissance: validatedData.lieu_naissance || null,
      sexe: validatedData.sexe,
      nom_tuteur: validatedData.nom_tuteur,
      prenom_tuteur: validatedData.prenom_tuteur,
      telephone_tuteur: validatedData.telephone_tuteur,
      telephone_maman: validatedData.telephone_maman,
      telephone_tuteur_2: validatedData.telephone_tuteur_2 || null,
      email_tuteur: validatedData.email_tuteur || null,
      adresse: validatedData.adresse,
      code_postal: validatedData.code_postal || null,
      ville: validatedData.ville || null,
      situation_parents: validatedData.situation_parents || null,
      nombre_freres_soeurs: validatedData.nombre_freres_soeurs,
      handicap: validatedData.handicap || null,
      allergies: validatedData.allergies || null,
      autorisation_sortie: validatedData.autorisation_sortie,
      autorisation_photo: validatedData.autorisation_photo,
      besoin_prise_en_charge: validatedData.besoin_prise_en_charge,
      formule_inscription: validatedData.formule_inscription,
      classe_id: validatedData.classe_id,
      actif: validatedData.actif,
      organisation_id: orgId || undefined,
    };

    console.log('💾 [createEleve] Inserting data:', insertData);

    const { data, error } = await supabase
      .from('eleves')
      // @ts-expect-error - Types générés Supabase incomplets
      .insert(insertData)
      .select()
      .single();

    console.log('📊 [createEleve] Insert result:', { hasData: !!data, error });

    if (error) {
      console.error('❌ [createEleve] Database error:', error);
      return { success: false, error: error.message };
    }

    console.log('✅ [createEleve] Élève créé avec succès:', data.id);

    revalidatePath('/admin/eleves');

    return {
      success: true,
      data: data as Eleve,
      message: `Élève ${validatedData.prenom} ${validatedData.nom} créé avec succès`,
    };
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message };
    }
    return { success: false, error: 'Erreur lors de la création de l\'élève' };
  }
}

/**
 * Mettre à jour un élève
 */
export async function updateEleve(id: string, formData: Partial<EleveFormData>): Promise<ActionResult<Eleve>> {
  try {
    const supabase = await createClient();

    // Récupérer l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId();

    // Vérifier que l'élève appartient à la même organisation
    if (orgId) {
      const { data: eleve } = await supabase
        .from('eleves')
        .select('organisation_id')
        .eq('id', id)
        .single();

      if (eleve?.organisation_id !== orgId) {
        return { success: false, error: 'Élève d\'une autre organisation' };
      }
    }

    // Préparer les données pour la mise à jour
    const updateData: TablesUpdate<'eleves'> = {
      ...formData,
      lieu_naissance: formData.lieu_naissance || null,
      telephone_tuteur_2: formData.telephone_tuteur_2 || null,
      email_tuteur: formData.email_tuteur || null,
      code_postal: formData.code_postal || null,
      ville: formData.ville || null,
      situation_parents: formData.situation_parents || null,
      handicap: formData.handicap || null,
      allergies: formData.allergies || null,
    };

    const { data, error } = await supabase
      .from('eleves')
      // @ts-expect-error - Types générés Supabase incomplets
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath('/admin/eleves');
    revalidatePath(`/admin/eleves/${id}`);

    return {
      success: true,
      data: data as Eleve,
      message: 'Élève mis à jour avec succès',
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la mise à jour de l\'élève',
    };
  }
}

/**
 * Désactiver un élève (soft delete)
 */
export async function deleteEleve(id: string): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    const { error } = await supabase
      .from('eleves')
      // @ts-expect-error - Types générés Supabase incomplets
      .update({ actif: false })
      .eq('id', id);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath('/admin/eleves');

    return {
      success: true,
      message: 'Élève désactivé avec succès',
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la désactivation de l\'élève',
    };
  }
}

/**
 * Rechercher des élèves
 */
export async function searchEleves(query: string): Promise<ActionResult<Eleve[]>> {
  try {
    const supabase = await createClient();

    // Récupérer l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId();

    let q = supabase
      .from('eleves')
      .select(`
        *,
        classe:classes(id, nom, niveau)
      `)
      .eq('actif', true)
      .or(`nom.ilike.%${query}%,prenom.ilike.%${query}%,nom_tuteur.ilike.%${query}%,prenom_tuteur.ilike.%${query}%`)
      .order('nom', { ascending: true });

    // Si l'utilisateur a une organisation, filtrer par celle-ci
    if (orgId !== undefined && orgId !== null) {
      q = q.eq('organisation_id', orgId);
    }

    const { data, error } = await q;

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, data: data as Eleve[] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la recherche',
    };
  }
}

/**
 * Récupérer toutes les classes pour le select
 */
export async function getClasses() {
  try {
    const supabase = await createClient();

    // Récupérer l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId();

    let query = supabase
      .from('classes')
      .select('id, nom, niveau')
      .eq('actif', true)
      .order('nom', { ascending: true });

    // Si l'utilisateur a une organisation, filtrer par celle-ci
    if (orgId !== undefined && orgId !== null) {
      query = query.eq('organisation_id', orgId);
    }

    const { data, error } = await query;

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des classes',
    };
  }
}


/**
 * Archiver un élève (le marquer comme inactif)
 */
export async function archiverEleve(eleveId: string): Promise<ActionResult<void>> {
  try {
    const supabase = await createClient();

    const { error } = await supabase
      .from("eleves")
      // @ts-expect-error - Types générés Supabase incomplets
      .update({ actif: false })
      .eq("id", eleveId);

    if (error) throw error;

    revalidatePath("/admin/eleves");
    revalidatePath(`/admin/eleves/${eleveId}`);

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de l'archivage",
    };
  }
}

/**
 * Désarchiver un élève (le rendre actif à nouveau)
 */
export async function desarchiverEleve(eleveId: string): Promise<ActionResult<void>> {
  try {
    const supabase = await createClient();

    const { error } = await supabase
      .from("eleves")
      // @ts-expect-error - Types générés Supabase incomplets
      .update({ actif: true })
      .eq("id", eleveId);

    if (error) throw error;

    revalidatePath("/admin/eleves");
    revalidatePath(`/admin/eleves/${eleveId}`);

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors du désarchivage",
    };
  }
}

