'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import type { Tables } from '@/types/database.types';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

type PriseEnCharge = Tables<'prises_en_charge'>;
type Eleve = Tables<'eleves'>;
type ProfesseurAccount = Tables<'professeur_accounts'>;

// =====================================================
// Types étendus avec relations
// =====================================================

type PriseEnChargeAvecDetails = PriseEnCharge & {
  eleve: Pick<Eleve, 'id' | 'nom' | 'prenom' | 'date_naissance' | 'formule_inscription' | 'classe_id'> & {
    classe: { nom: string; niveau: string | null } | null;
  };
  parent_responsable?: {
    id: string;
    role: string;
  };
};

type ParentDisponible = {
  id: string;
  user_id: string;
  accepte_prise_en_charge: boolean | null;
  email?: string;
  nom?: string;
  prenom?: string;
  nombre_prises_en_charge?: number;
};

// =====================================================
// ACTIONS ADMIN - GESTION DES PRISES EN CHARGE
// =====================================================

/**
 * Récupérer tous les parents qui acceptent de prendre en charge des élèves
 */
export async function getParentsDisponibles(): Promise<ActionResult<ParentDisponible[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    // Récupérer les parents disponibles avec leur email de auth.users
    const { data: parents, error } = await supabase
      .from('professeur_accounts')
      .select(`
        id,
        user_id,
        accepte_prise_en_charge
      `)
      .eq('role', 'parent')
      .eq('accepte_prise_en_charge', true)
      .eq('actif', true);

    if (error) throw error;

    if (!parents || parents.length === 0) {
      return { success: true, data: [] };
    }

    // Pour chaque parent, compter le nombre de prises en charge actives
    const parentsAvecStats = await Promise.all(
      parents.map(async (parent) => {
        const { count } = await supabase
          .from('prises_en_charge')
          .select('id', { count: 'exact', head: true })
          .eq('parent_responsable_id', parent.id)
          .in('statut', ['en_attente', 'accepte']);

        return {
          ...parent,
          nombre_prises_en_charge: count || 0,
        };
      })
    );

    return {
      success: true,
      data: parentsAvecStats,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des parents disponibles',
    };
  }
}

/**
 * Assigner un élève à un parent pour prise en charge (ADMIN uniquement)
 */
export async function assignerPriseEnCharge(data: {
  eleveId: string;
  parentResponsableId: string;
  noteAdmin?: string;
}): Promise<ActionResult<PriseEnCharge>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    // Vérifier que l'élève existe
    const { data: eleve, error: eleveError } = await supabase
      .from('eleves')
      .select('id')
      .eq('id', data.eleveId)
      .single();

    if (eleveError || !eleve) {
      return { success: false, error: 'Élève non trouvé' };
    }

    // Vérifier que le parent existe et accepte les prises en charge
    const { data: parent, error: parentError } = await supabase
      .from('professeur_accounts')
      .select('id, accepte_prise_en_charge')
      .eq('id', data.parentResponsableId)
      .eq('role', 'parent')
      .single();

    if (parentError || !parent) {
      return { success: false, error: 'Parent non trouvé' };
    }

    if (!parent.accepte_prise_en_charge) {
      return { success: false, error: 'Ce parent n\'accepte pas de prendre en charge des élèves' };
    }

    // Vérifier qu'il n'y a pas déjà une prise en charge active pour cet élève et ce parent
    const { data: existante, error: existanteError } = await supabase
      .from('prises_en_charge')
      .select('id, statut')
      .eq('eleve_id', data.eleveId)
      .eq('parent_responsable_id', data.parentResponsableId)
      .in('statut', ['en_attente', 'accepte'])
      .maybeSingle();

    if (existanteError) throw existanteError;

    if (existante) {
      return {
        success: false,
        error: `Une prise en charge ${existante.statut === 'en_attente' ? 'en attente' : 'active'} existe déjà pour cet élève et ce parent`,
      };
    }

    // Créer la prise en charge
    const { data: priseEnCharge, error: createError } = await supabase
      .from('prises_en_charge')
      .insert({
        eleve_id: data.eleveId,
        parent_responsable_id: data.parentResponsableId,
        statut: 'en_attente',
        note_admin: data.noteAdmin || null,
        actif: true,
      })
      .select()
      .single();

    if (createError) throw createError;

    revalidatePath('/admin/prises-en-charge');
    revalidatePath(`/admin/eleves/${data.eleveId}`);

    return {
      success: true,
      data: priseEnCharge,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de l\'assignation',
    };
  }
}

/**
 * Terminer une prise en charge (ADMIN uniquement)
 */
export async function terminerPriseEnCharge(
  priseEnChargeId: string,
  noteAdmin?: string
): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    const { error } = await supabase
      .from('prises_en_charge')
      .update({
        statut: 'termine',
        date_fin: new Date().toISOString(),
        note_admin: noteAdmin || null,
        actif: false,
      })
      .eq('id', priseEnChargeId);

    if (error) throw error;

    revalidatePath('/admin/prises-en-charge');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la fin de la prise en charge',
    };
  }
}

/**
 * Récupérer toutes les prises en charge (ADMIN)
 */
export async function getAllPrisesEnCharge(): Promise<ActionResult<PriseEnChargeAvecDetails[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const supabase = await createClient();

    const { data: prisesEnCharge, error } = await supabase
      .from('prises_en_charge')
      .select(`
        *,
        eleve:eleves!eleve_id (
          id,
          nom,
          prenom,
          date_naissance,
          formule_inscription,
          classe_id,
          classe:classes!eleves_classe_id_fkey (nom, niveau)
        ),
        parent_responsable:professeur_accounts!parent_responsable_id (
          id,
          role
        )
      `)
      .order('date_demande', { ascending: false });

    if (error) throw error;

    return {
      success: true,
      data: prisesEnCharge as unknown as PriseEnChargeAvecDetails[],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

// =====================================================
// ACTIONS PARENT - GÉRER SES PRISES EN CHARGE
// =====================================================

/**
 * Mettre à jour son profil pour accepter/refuser les prises en charge
 */
export async function updateAcceptePriseEnCharge(accepte: boolean): Promise<ActionResult<void>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'parent') {
      return { success: false, error: 'Accès réservé aux parents' };
    }

    const supabase = await createClient();

    const { error } = await supabase
      .from('professeur_accounts')
      .update({ accepte_prise_en_charge: accepte })
      .eq('id', account.id);

    if (error) throw error;

    revalidatePath('/parent/profil');
    revalidatePath('/parent/dashboard');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la mise à jour',
    };
  }
}

/**
 * Récupérer les prises en charge du parent connecté
 */
export async function getMesPrisesEnCharge(): Promise<ActionResult<PriseEnChargeAvecDetails[]>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'parent') {
      return { success: false, error: 'Accès réservé aux parents' };
    }

    const supabase = await createClient();

    const { data: prisesEnCharge, error } = await supabase
      .from('prises_en_charge')
      .select(`
        *,
        eleve:eleves!eleve_id (
          id,
          nom,
          prenom,
          date_naissance,
          formule_inscription,
          classe_id,
          classe:classes!eleves_classe_id_fkey (nom, niveau)
        )
      `)
      .eq('parent_responsable_id', account.id)
      .order('date_demande', { ascending: false });

    if (error) throw error;

    // Note: Les parents ne voient PAS les infos du parent biologique (RLS)
    return {
      success: true,
      data: prisesEnCharge as unknown as PriseEnChargeAvecDetails[],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

/**
 * Répondre à une demande de prise en charge (accepter/refuser)
 */
export async function repondrePriseEnCharge(
  priseEnChargeId: string,
  accepte: boolean,
  noteParent?: string
): Promise<ActionResult<void>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'parent') {
      return { success: false, error: 'Accès réservé aux parents' };
    }

    const supabase = await createClient();

    // Vérifier que cette prise en charge appartient au parent
    const { data: priseEnCharge, error: checkError } = await supabase
      .from('prises_en_charge')
      .select('statut, parent_responsable_id')
      .eq('id', priseEnChargeId)
      .single();

    if (checkError || !priseEnCharge) {
      return { success: false, error: 'Prise en charge non trouvée' };
    }

    if (priseEnCharge.parent_responsable_id !== account.id) {
      return { success: false, error: 'Accès refusé' };
    }

    if (priseEnCharge.statut !== 'en_attente') {
      return { success: false, error: 'Vous avez déjà répondu à cette demande' };
    }

    // Mettre à jour le statut
    const { error: updateError } = await supabase
      .from('prises_en_charge')
      .update({
        statut: accepte ? 'accepte' : 'refuse',
        date_reponse: new Date().toISOString(),
        note_parent: noteParent || null,
        actif: accepte, // Active seulement si accepté
      })
      .eq('id', priseEnChargeId);

    if (updateError) throw updateError;

    revalidatePath('/parent/prises-en-charge');
    revalidatePath('/parent/dashboard');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la réponse',
    };
  }
}

/**
 * Vérifier si un parent biologique a un enfant pris en charge
 */
export async function getEnfantsPrisEnCharge(): Promise<ActionResult<Array<{
  eleve_id: string;
  eleve_nom: string;
  eleve_prenom: string;
  statut_prise_en_charge: string;
  date_debut?: string;
}>>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'parent') {
      return { success: false, error: 'Accès réservé aux parents' };
    }

    const supabase = await createClient();

    // Récupérer les enfants du parent
    const { data: liaisons, error: liaisonsError } = await supabase
      .from('parent_eleves')
      .select('eleve_id')
      .eq('parent_account_id', account.id)
      .eq('actif', true);

    if (liaisonsError) throw liaisonsError;
    if (!liaisons || liaisons.length === 0) {
      return { success: true, data: [] };
    }

    const eleveIds = liaisons.map(l => l.eleve_id);

    // Vérifier si ces enfants ont des prises en charge actives
    const { data: prisesEnCharge, error: prisesError } = await supabase
      .from('prises_en_charge')
      .select(`
        eleve_id,
        statut,
        date_reponse,
        eleve:eleves!eleve_id (nom, prenom)
      `)
      .in('eleve_id', eleveIds)
      .in('statut', ['en_attente', 'accepte']);

    if (prisesError) throw prisesError;

    const result = prisesEnCharge?.map((pc: any) => ({
      eleve_id: pc.eleve_id,
      eleve_nom: pc.eleve?.nom || '',
      eleve_prenom: pc.eleve?.prenom || '',
      statut_prise_en_charge: pc.statut,
      date_debut: pc.date_reponse || undefined,
    })) || [];

    return {
      success: true,
      data: result,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la vérification',
    };
  }
}
