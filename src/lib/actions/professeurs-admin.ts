'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import type { Tables, TablesInsert, TablesUpdate } from '@/types/database.types';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
};

type Professeur = Tables<'professeurs'>;

/**
 * Récupérer tous les professeurs actifs
 */
export async function getProfesseurs(): Promise<ActionResult<Professeur[]>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('professeurs')
      .select('*')
      .eq('actif', true)
      .order('nom', { ascending: true })
      .order('prenom', { ascending: true });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, data: data as Professeur[] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des professeurs',
    };
  }
}

/**
 * Récupérer un professeur par ID
 */
export async function getProfesseurById(id: string): Promise<ActionResult<Professeur>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('professeurs')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    if (!data) {
      return { success: false, error: 'Professeur non trouvé' };
    }

    return { success: true, data: data as Professeur };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération du professeur',
    };
  }
}

/**
 * Créer un nouveau professeur
 */
export async function createProfesseur(formData: {
  nom: string;
  prenom: string;
  email: string;
  telephone?: string;
}): Promise<ActionResult<Professeur>> {
  try {
    const supabase = await createClient();

    // Vérifier si l'email existe déjà
    const { data: existing } = await supabase
      .from('professeurs')
      .select('id')
      .eq('email', formData.email)
      .single();

    if (existing) {
      return { success: false, error: 'Un professeur avec cet email existe déjà' };
    }

    // Préparer les données pour l'insertion
    const insertData: TablesInsert<'professeurs'> = {
      nom: formData.nom,
      prenom: formData.prenom,
      email: formData.email,
      telephone: formData.telephone || null,
      actif: true,
    };

    const { data, error } = await supabase
      .from('professeurs')
      .insert(insertData)
      .select()
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath('/admin/professeurs');

    return {
      success: true,
      data: data as Professeur,
      message: `Professeur ${formData.prenom} ${formData.nom} créé avec succès`,
    };
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message };
    }
    return { success: false, error: 'Erreur lors de la création du professeur' };
  }
}

/**
 * Mettre à jour un professeur existant
 */
export async function updateProfesseur(
  id: string,
  formData: {
    nom: string;
    prenom: string;
    email: string;
    telephone?: string;
  }
): Promise<ActionResult<Professeur>> {
  try {
    const supabase = await createClient();

    // Vérifier si l'email existe déjà pour un autre professeur
    const { data: existing } = await supabase
      .from('professeurs')
      .select('id')
      .eq('email', formData.email)
      .neq('id', id)
      .single();

    if (existing) {
      return { success: false, error: 'Un autre professeur avec cet email existe déjà' };
    }

    // Préparer les données pour la mise à jour
    const updateData: TablesUpdate<'professeurs'> = {
      nom: formData.nom,
      prenom: formData.prenom,
      email: formData.email,
      telephone: formData.telephone || null,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('professeurs')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath('/admin/professeurs');

    return {
      success: true,
      data: data as Professeur,
      message: `Professeur ${formData.prenom} ${formData.nom} modifié avec succès`,
    };
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message };
    }
    return { success: false, error: 'Erreur lors de la modification du professeur' };
  }
}

/**
 * Désactiver un professeur (soft delete)
 */
export async function deleteProfesseur(id: string): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    // Vérifier si le professeur a des affectations actives
    const { data: affectations } = await supabase
      .from('affectations_profs_classes')
      .select('id')
      .eq('professeur_id', id)
      .eq('actif', true)
      .is('date_fin', null);

    if (affectations && affectations.length > 0) {
      return {
        success: false,
        error: `Ce professeur a ${affectations.length} affectation(s) active(s). Veuillez d'abord terminer ces affectations.`,
      };
    }

    // Désactivation logique
    const { error } = await supabase
      .from('professeurs')
      .update({ actif: false, updated_at: new Date().toISOString() })
      .eq('id', id);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath('/admin/professeurs');

    return {
      success: true,
      message: 'Professeur désactivé avec succès',
    };
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message };
    }
    return { success: false, error: 'Erreur lors de la suppression du professeur' };
  }
}

/**
 * Récupérer les classes affectées à un professeur
 */
export async function getClassesProfesseur(professeurId: string): Promise<ActionResult<Array<{
  id: string;
  classe: Tables<'classes'>;
  date_debut: string;
  date_fin: string | null;
  actif: boolean;
}>>> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase
      .from('affectations_profs_classes')
      .select(`
        id,
        date_debut,
        date_fin,
        actif,
        classe:classes(*)
      `)
      .eq('professeur_id', professeurId)
      .order('date_debut', { ascending: false });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, data: data as any };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des classes',
    };
  }
}

/**
 * Statistiques globales des professeurs
 */
export async function getStatistiquesProfesseurs(): Promise<ActionResult<{
  total: number;
  actifs: number;
  inactifs: number;
  avecClasses: number;
}>> {
  try {
    const supabase = await createClient();

    // Total professeurs
    const { count: total } = await supabase
      .from('professeurs')
      .select('id', { count: 'exact', head: true });

    // Professeurs actifs
    const { count: actifs } = await supabase
      .from('professeurs')
      .select('id', { count: 'exact', head: true })
      .eq('actif', true);

    // Professeurs avec affectations actives
    const { data: affectations } = await supabase
      .from('affectations_profs_classes')
      .select('professeur_id')
      .eq('actif', true)
      .is('date_fin', null);

    const avecClasses = new Set(affectations?.map(a => a.professeur_id) || []).size;

    return {
      success: true,
      data: {
        total: total || 0,
        actifs: actifs || 0,
        inactifs: (total || 0) - (actifs || 0),
        avecClasses,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des statistiques',
    };
  }
}
