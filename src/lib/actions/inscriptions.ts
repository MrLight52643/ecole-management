'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import type { Tables, TablesInsert, TablesUpdate } from '@/types/database.types';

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

    const { data, error } = await supabase
      .from('inscriptions')
      .select('*')
      .order('created_at', { ascending: false });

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

    const { data, error } = await supabase
      .from('inscriptions')
      .select('*')
      .eq('id', id)
      .single();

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

    const updateData: InscriptionUpdate = {
      statut,
      updated_at: new Date().toISOString(),
    };

    if (notes !== undefined) updateData.notes_admin = notes;
    if (dateRdv !== undefined) updateData.date_rdv = dateRdv;
    if (raisonRefus !== undefined) updateData.raison_refus = raisonRefus;

    const { data, error } = await supabase
      .from('inscriptions')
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

    // 1. Récupérer l'inscription
    const { data: inscription, error: fetchError } = await supabase
      .from('inscriptions')
      .select('*')
      .eq('id', inscriptionId)
      .single();

    if (fetchError) throw fetchError;

    // 2. Créer l'élève
    const eleveData: TablesInsert<'eleves'> = {
      nom: inscription.nom,
      prenom: inscription.prenom,
      date_naissance: inscription.date_naissance,
      lieu_naissance: inscription.lieu_naissance,
      sexe: inscription.sexe,
      nom_tuteur: inscription.nom_tuteur,
      prenom_tuteur: inscription.prenom_tuteur,
      telephone_tuteur: inscription.telephone_tuteur,
      telephone_maman: inscription.telephone_maman,
      telephone_tuteur_2: inscription.telephone_tuteur_2,
      email_tuteur: inscription.email_tuteur,
      adulte_arabe: inscription.adulte_arabe,
      adresse: inscription.adresse,
      code_postal: inscription.code_postal,
      ville: inscription.ville,
      situation_parents: inscription.situation_parents,
      nombre_freres_soeurs: inscription.nombre_freres_soeurs,
      handicap: inscription.handicap,
      allergies: inscription.allergies,
      autorisation_sortie: inscription.autorisation_sortie,
      autorisation_photo: inscription.autorisation_photo,
      formule_inscription: inscription.formule_inscription,
      classe_id: inscription.classe_id || null, // Utilise la classe si assignée lors de l'inscription
      photo_url: inscription.photo_url || null, // Copie la photo uploadée lors de l'inscription
      actif: true,
      date_inscription: new Date().toISOString().split('T')[0],
    };

    const { data: eleve, error: createError } = await supabase
      .from('eleves')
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
      .update({
        statut: 'valide',
        eleve_id: eleve.id,
        updated_at: new Date().toISOString(),
      })
      .eq('id', inscriptionId);

    if (updateError) {
      console.error('Erreur mise à jour inscription:', updateError);
      throw new Error(`Erreur mise à jour inscription: ${updateError.message} (code: ${updateError.code})`);
    }

    revalidatePath('/admin/inscriptions');
    revalidatePath('/admin/eleves');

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

    const { error } = await supabase
      .from('inscriptions')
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

