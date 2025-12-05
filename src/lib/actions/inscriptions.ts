'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import type { Tables, TablesInsert, TablesUpdate } from '@/types/database.types';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';

export type Inscription = Tables<'inscriptions'>;
export type InscriptionInsert = TablesInsert<'inscriptions'>;
export type InscriptionUpdate = TablesUpdate<'inscriptions'>;

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

/**
 * Récupère toutes les inscriptions
 */
export async function getInscriptions(): Promise<ActionResult<Inscription[]>> {
  try {
    const supabase = await createClient();

    // Récupérer l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId();

    let query = supabase
      .from('inscriptions')
      .select('*')
      .order('created_at', { ascending: false });

    // Si l'utilisateur a une organisation, filtrer par celle-ci
    if (orgId !== undefined && orgId !== null) {
      query = query.eq('organisation_id', orgId);
    }

    const { data, error } = await query;

    if (error) throw error;

    return { success: true, data: data || [] };
  } catch (error) {
    console.error('Erreur getInscriptions:', error);
    return {
      success: false,
      error: 'Impossible de récupérer les inscriptions',
    };
  }
}

/**
 * Récupère une inscription par son ID
 */
export async function getInscriptionById(
  id: string
): Promise<ActionResult<Inscription>> {
  try {
    const supabase = await createClient();

    // Récupérer l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId();

    let query = supabase
      .from('inscriptions')
      .select('*')
      .eq('id', id);

    // Si l'utilisateur a une organisation, filtrer par celle-ci
    if (orgId !== undefined && orgId !== null) {
      query = query.eq('organisation_id', orgId);
    }

    const { data, error } = await query.single();

    if (error) throw error;

    return { success: true, data };
  } catch (error) {
    console.error('Erreur getInscriptionById:', error);
    return {
      success: false,
      error: 'Inscription introuvable',
    };
  }
}

/**
 * Crée une nouvelle inscription (formulaire public)
 */
export async function createInscription(
  formData: Omit<InscriptionInsert, 'id' | 'created_at' | 'updated_at'>
): Promise<ActionResult<Inscription>> {
  try {
    const supabase = await createClient();

    // Toujours créer avec statut "en_attente"
    const dataToInsert: InscriptionInsert = {
      ...formData,
      statut: 'en_attente',
    };

    const { data, error } = await supabase
      .from('inscriptions')
      .insert(dataToInsert)
      .select()
      .single();

    if (error) throw error;

    revalidatePath('/admin/inscriptions');

    return { success: true, data };
  } catch (error) {
    console.error('Erreur createInscription:', error);
    return {
      success: false,
      error: "Erreur lors de l'enregistrement de l'inscription",
    };
  }
}

/**
 * Met à jour le statut d'une inscription
 */
export async function updateInscriptionStatut(
  id: string,
  statut: 'en_attente' | 'contacte' | 'rdv_fixe' | 'valide' | 'refuse',
  notes?: string,
  dateRdv?: string,
  raisonRefus?: string
): Promise<ActionResult<Inscription>> {
  try {
    const supabase = await createClient();

    // Récupérer l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId();

    // Vérifier que l'inscription appartient à la même organisation
    if (orgId) {
      const { data: inscription } = await supabase
        .from('inscriptions')
        .select('organisation_id')
        .eq('id', id)
        .single();

      if (inscription?.organisation_id !== orgId) {
        return { success: false, error: 'Inscription d\'une autre organisation' };
      }
    }

    const updateData: InscriptionUpdate = {
      statut,
      updated_at: new Date().toISOString(),
    };

    if (notes !== undefined) updateData.notes_admin = notes;
    if (dateRdv !== undefined) updateData.date_rdv = dateRdv;
    if (raisonRefus !== undefined) updateData.raison_refus = raisonRefus;

    const { data, error } = await supabase
      .from('inscriptions')
      // @ts-expect-error - Types générés Supabase incomplets
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    revalidatePath('/admin/inscriptions');

    return { success: true, data };
  } catch (error) {
    console.error('Erreur updateInscriptionStatut:', error);
    return {
      success: false,
      error: 'Erreur lors de la mise à jour du statut',
    };
  }
}

/**
 * Valide une inscription et la convertit en élève actif
 */
export async function validerInscription(
  inscriptionId: string
): Promise<ActionResult<Tables<'eleves'>>> {
  try {
    const supabase = await createClient();

    // Récupérer l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId();

    // 1. Récupérer l'inscription
    let query = supabase
      .from('inscriptions')
      .select('*')
      .eq('id', inscriptionId);

    // Si l'utilisateur a une organisation, filtrer par celle-ci
    if (orgId !== undefined && orgId !== null) {
      query = query.eq('organisation_id', orgId);
    }

    const { data: inscription, error: fetchError } = await query.single();

    if (fetchError) throw fetchError;

    // Note: On garde juste l'information accepte_prise_en_charge dans l'inscription
    // L'admin créera manuellement les comptes parents si nécessaire

    // 2. Créer l'élève
    const inscriptionData = inscription as any;
    const eleveData: TablesInsert<'eleves'> = {
      nom: inscriptionData.nom,
      prenom: inscriptionData.prenom,
      date_naissance: inscriptionData.date_naissance,
      lieu_naissance: inscriptionData.lieu_naissance,
      sexe: inscriptionData.sexe,
      nom_tuteur: inscriptionData.nom_tuteur,
      prenom_tuteur: inscriptionData.prenom_tuteur,
      telephone_tuteur: inscriptionData.telephone_tuteur,
      telephone_tuteur_2: inscriptionData.telephone_tuteur_2,
      email_tuteur: inscriptionData.email_tuteur,
      adresse: inscriptionData.adresse,
      code_postal: inscriptionData.code_postal,
      ville: inscriptionData.ville,
      situation_parents: inscriptionData.situation_parents,
      nombre_freres_soeurs: inscriptionData.nombre_freres_soeurs,
      handicap: inscriptionData.handicap,
      allergies: inscriptionData.allergies,
      autorisation_sortie: inscriptionData.autorisation_sortie,
      autorisation_photo: inscriptionData.autorisation_photo,
      formule_inscription: inscriptionData.formule_inscription,
      classe_id: inscriptionData.classe_id || null, // Utilise la classe si assignée lors de l'inscription
      photo_url: inscriptionData.photo_url || null, // Copie la photo uploadée lors de l'inscription
      organisation_id: orgId || undefined,
      actif: true,
      date_inscription: new Date().toISOString().split('T')[0],
    };

    const { data: eleve, error: createError } = await supabase
      .from('eleves')
      // @ts-expect-error - Types générés Supabase incomplets
      .insert(eleveData)
      .select()
      .single();

    if (createError) {
      console.error('Erreur création élève:', createError);
      throw new Error(`Erreur création élève: ${createError.message} (code: ${createError.code}, details: ${createError.details || 'N/A'})`);
    }

    // 3. Mettre à jour l'inscription (statut validé + lien vers élève)
    const { error: updateError } = await supabase
      .from('inscriptions')
      // @ts-expect-error - Types générés Supabase incomplets
      .update({
        statut: 'valide',
        eleve_id: (eleve as any).id,
        updated_at: new Date().toISOString(),
      })
      .eq('id', inscriptionId);

    if (updateError) {
      console.error('Erreur mise à jour inscription:', updateError);
      throw new Error(`Erreur mise à jour inscription: ${updateError.message} (code: ${updateError.code})`);
    }

    revalidatePath('/admin/inscriptions');
    revalidatePath('/admin/eleves');
    revalidatePath('/admin/prises-en-charge');
    revalidatePath('/admin/parents');

    return { success: true, data: eleve };
  } catch (error) {
    console.error('Erreur validerInscription:', error);
    return {
      success: false,
      error: "Erreur lors de la validation de l'inscription",
    };
  }
}

/**
 * Refuse une inscription
 */
export async function refuserInscription(
  inscriptionId: string,
  raison: string
): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    // Récupérer l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId();

    // Vérifier que l'inscription appartient à la même organisation
    if (orgId) {
      const { data: inscription } = await supabase
        .from('inscriptions')
        .select('organisation_id')
        .eq('id', inscriptionId)
        .single();

      if (inscription?.organisation_id !== orgId) {
        return { success: false, error: 'Inscription d\'une autre organisation' };
      }
    }

    const { error } = await supabase
      .from('inscriptions')
      // @ts-expect-error - Types générés Supabase incomplets
      .update({
        statut: 'refuse',
        raison_refus: raison,
        updated_at: new Date().toISOString(),
      })
      .eq('id', inscriptionId);

    if (error) throw error;

    revalidatePath('/admin/inscriptions');

    return { success: true };
  } catch (error) {
    console.error('Erreur refuserInscription:', error);
    return {
      success: false,
      error: "Erreur lors du refus de l'inscription",
    };
  }
}

