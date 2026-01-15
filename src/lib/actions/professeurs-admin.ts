'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';
import { createOrLinkProfesseurAccount, updateAccountEmail } from '@/lib/helpers/account-management';
import type { Tables, TablesInsert, TablesUpdate } from '@/types/database.types';
import { logger } from '@/lib/utils/logger';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
};

type Professeur = Tables<'professeurs'>;

/**
 * Récupérer tous les professeurs actifs (filtrés par organisation)
 */
export async function getProfesseurs(): Promise<ActionResult<Professeur[]>> {
  try {
    const supabase = await createClient();
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const { data, error } = await supabase
      .from('professeurs')
      .select('*')
      .eq('actif', true)
      .eq('organisation_id', organisationId)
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
 * Récupérer un professeur par ID (vérifie l'organisation)
 */
export async function getProfesseurById(id: string): Promise<ActionResult<Professeur>> {
  try {
    const supabase = await createClient();
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    const { data, error } = await supabase
      .from('professeurs')
      .select('*')
      .eq('id', id)
      .eq('organisation_id', organisationId)
      .maybeSingle();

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
 * Créer un nouveau professeur (dans l'organisation de l'admin)
 */
export async function createProfesseur(formData: {
  nom: string;
  prenom: string;
  email: string;
  telephone?: string;
}): Promise<ActionResult<Professeur>> {
  try {
    logger.log('🚀 [createProfesseur] Début création professeur:', formData);

    const supabase = await createClient();
    const organisationId = await getCurrentUserOrganisationId();
    logger.log('🔍 [createProfesseur] Organisation ID récupéré:', organisationId);

    if (!organisationId) {
      logger.error('❌ [createProfesseur] Organisation non trouvée');
      return { success: false, error: 'Organisation non trouvée' };
    }

    // Vérifier si l'email existe déjà DANS CETTE ORGANISATION
    logger.log('🔍 [createProfesseur] Vérification email existant...', formData.email);
    const { data: existing } = await supabase
      .from('professeurs')
      .select('id')
      .eq('email', formData.email)
      .eq('organisation_id', organisationId)
      .maybeSingle();

    logger.log('🔍 [createProfesseur] Email existant?', existing ? 'Oui' : 'Non');

    if (existing) {
      logger.error('❌ [createProfesseur] Email déjà existant');
      return { success: false, error: 'Un professeur avec cet email existe déjà dans votre organisation' };
    }

    // Préparer les données pour l'insertion
    const insertData: TablesInsert<'professeurs'> = {
      nom: formData.nom,
      prenom: formData.prenom,
      email: formData.email,
      telephone: formData.telephone || null,
      organisation_id: organisationId,
      actif: true,
    };
    logger.log('📝 [createProfesseur] Données à insérer:', insertData);

    logger.log('⏳ [createProfesseur] Insertion dans Supabase...');
    const { data, error } = await (supabase
      .from('professeurs') as any)
      .insert(insertData)
      .select()
      .maybeSingle();

    if (error) {
      logger.error('❌ [createProfesseur] Erreur insertion Supabase:', error);
      logger.error('❌ [createProfesseur] Détails erreur:', JSON.stringify(error, null, 2));
      return { success: false, error: error.message };
    }

    logger.log('✅ [createProfesseur] Professeur créé dans DB:', data);

    // Créer ou lier le compte auth
    logger.log('⏳ [createProfesseur] Création/liaison compte auth...');
    const accountResult = await createOrLinkProfesseurAccount(
      formData.email,
      organisationId,
      {
        nom: formData.nom,
        prenom: formData.prenom,
      }
    );

    logger.log('🔍 [createProfesseur] Résultat compte auth:', accountResult);

    if (!accountResult.success) {
      logger.error('❌ [createProfesseur] Échec création compte, rollback...');
      // Rollback: supprimer le professeur créé
      await (supabase.from('professeurs') as any).delete().eq('id', data.id);
      return { success: false, error: accountResult.error };
    }

    revalidatePath('/admin/professeurs');

    const message = accountResult.isNewAccount
      ? `Professeur ${formData.prenom} ${formData.nom} créé avec succès. Un email avec les identifiants a été envoyé à ${formData.email}.`
      : `Professeur ${formData.prenom} ${formData.nom} créé avec succès. Le compte existant a été lié.`;

    logger.log('✅ [createProfesseur] Création complète réussie!', message);

    return {
      success: true,
      data: data as Professeur,
      message,
    };
  } catch (error) {
    logger.error('💥 [createProfesseur] Exception capturée:', error);
    if (error instanceof Error) {
      return { success: false, error: error.message };
    }
    return { success: false, error: 'Erreur lors de la création du professeur' };
  }
}

/**
 * Mettre à jour un professeur existant (vérifie l'organisation)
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
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    // Récupérer l'ancien email du professeur
    const { data: currentProf } = await supabase
      .from('professeurs')
      .select('email')
      .eq('id', id)
      .eq('organisation_id', organisationId)
      .maybeSingle();

    const oldEmail = (currentProf as any)?.email;

    // Vérifier si l'email existe déjà pour un autre professeur DANS CETTE ORGANISATION
    const { data: existing } = await supabase
      .from('professeurs')
      .select('id')
      .eq('email', formData.email)
      .eq('organisation_id', organisationId)
      .neq('id', id)
      .maybeSingle();

    if (existing) {
      return { success: false, error: 'Un autre professeur avec cet email existe déjà dans votre organisation' };
    }

    // Préparer les données pour la mise à jour
    const updateData: TablesUpdate<'professeurs'> = {
      nom: formData.nom,
      prenom: formData.prenom,
      email: formData.email,
      telephone: formData.telephone || null,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await (supabase
      .from('professeurs') as any)
      .update(updateData)
      .eq('id', id)
      .eq('organisation_id', organisationId)
      .select()
      .maybeSingle();

    if (error) {
      return { success: false, error: error.message };
    }

    // Si l'email a changé, synchroniser le compte auth
    if (oldEmail && oldEmail !== formData.email) {
      const { data: userRole } = await (supabase as any)
        .from('user_roles')
        .select('user_id')
        .eq('email', oldEmail)
        .eq('role', 'professeur')
        .maybeSingle();

      if (userRole) {
        await updateAccountEmail((userRole as any).user_id, oldEmail, formData.email);
      }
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

    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    // Désactivation logique (vérifie l'organisation)
    const { error } = await (supabase
      .from('professeurs') as any)
      .update({ actif: false, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('organisation_id', organisationId);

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
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    // Total professeurs (filtré par organisation)
    const { count: total } = await supabase
      .from('professeurs')
      .select('id', { count: 'exact', head: true })
      .eq('organisation_id', organisationId);

    // Professeurs actifs (filtré par organisation)
    const { count: actifs } = await supabase
      .from('professeurs')
      .select('id', { count: 'exact', head: true })
      .eq('actif', true)
      .eq('organisation_id', organisationId);

    // Professeurs avec affectations actives (filtrés via JOIN avec professeurs)
    const { data: affectations } = await supabase
      .from('affectations_profs_classes')
      .select('professeur_id, professeur:professeurs!inner(organisation_id)')
      .eq('actif', true)
      .is('date_fin', null)
      .eq('professeur.organisation_id', organisationId);

    const avecClasses = new Set(affectations?.map((a: any) => a.professeur_id) || []).size;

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

/**
 * Ajouter une affectation de classe à un professeur
 */
export async function ajouterAffectationProfesseur(
  professeurId: string,
  classeId: string,
  dateDebut?: string
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const organisationId = await getCurrentUserOrganisationId();

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    // Vérifier si le professeur existe et est actif (vérifie l'organisation)
    const { data: professeur } = await supabase
      .from('professeurs')
      .select('id, actif')
      .eq('id', professeurId)
      .eq('organisation_id', organisationId)
      .maybeSingle();

    const profData = professeur as any;
    if (!profData) {
      return { success: false, error: 'Professeur non trouvé' };
    }

    if (!profData.actif) {
      return { success: false, error: 'Le professeur doit être actif pour recevoir une affectation' };
    }

    // Vérifier si la classe existe et est active (vérifie l'organisation)
    const { data: classe } = await supabase
      .from('classes')
      .select('id, actif, nom')
      .eq('id', classeId)
      .eq('organisation_id', organisationId)
      .maybeSingle();

    const classeData = classe as any;
    if (!classeData) {
      return { success: false, error: 'Classe non trouvée' };
    }

    if (!classeData.actif) {
      return { success: false, error: 'La classe doit être active pour recevoir une affectation' };
    }

    // Vérifier qu'il n'existe pas déjà une affectation active
    const { data: existingAffectation } = await supabase
      .from('affectations_profs_classes')
      .select('id')
      .eq('professeur_id', professeurId)
      .eq('classe_id', classeId)
      .eq('actif', true)
      .is('date_fin', null)
      .maybeSingle();

    if (existingAffectation) {
      return {
        success: false,
        error: `Le professeur est déjà affecté à la classe ${classeData.nom}`
      };
    }

    // Créer l'affectation
    const insertData: TablesInsert<'affectations_profs_classes'> = {
      professeur_id: professeurId,
      classe_id: classeId,
      date_debut: dateDebut || new Date().toISOString().split('T')[0],
      actif: true,
      organisation_id: organisationId,
    };

    const { error } = await (supabase
      .from('affectations_profs_classes') as any)
      .insert(insertData);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath(`/admin/professeurs/${professeurId}`);
    revalidatePath('/admin/professeurs');

    return {
      success: true,
      message: `Professeur affecté à la classe ${classeData.nom} avec succès`,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de l'ajout de l'affectation",
    };
  }
}

/**
 * Terminer une affectation de classe d'un professeur
 */
export async function terminerAffectationProfesseur(
  affectationId: string,
  dateFin?: string
): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    // Récupérer l'affectation pour validation
    const { data: affectation } = await supabase
      .from('affectations_profs_classes')
      .select('*, classe:classes(nom)')
      .eq('id', affectationId)
      .maybeSingle();

    const affectData = affectation as any;
    if (!affectData) {
      return { success: false, error: 'Affectation non trouvée' };
    }

    if (!affectData.actif || affectData.date_fin) {
      return { success: false, error: 'Cette affectation est déjà terminée' };
    }

    // Terminer l'affectation
    const updateData: TablesUpdate<'affectations_profs_classes'> = {
      date_fin: dateFin || new Date().toISOString().split('T')[0],
      actif: false,
    };

    const { error } = await (supabase
      .from('affectations_profs_classes') as any)
      .update(updateData)
      .eq('id', affectationId);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath(`/admin/professeurs/${affectData.professeur_id}`);
    revalidatePath('/admin/professeurs');

    return {
      success: true,
      message: `Affectation à la classe ${(affectData.classe as any).nom} terminée avec succès`,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de la fin de l'affectation",
    };
  }
}

/**
 * Supprimer une affectation de classe d'un professeur
 */
export async function supprimerAffectationProfesseur(
  affectationId: string
): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    // Récupérer l'affectation pour obtenir le professeur_id
    const { data: affectation } = await supabase
      .from('affectations_profs_classes')
      .select('professeur_id, classe:classes(nom)')
      .eq('id', affectationId)
      .maybeSingle();

    const affData = affectation as any;
    if (!affData) {
      return { success: false, error: 'Affectation non trouvée' };
    }

    // Supprimer l'affectation
    const { error } = await supabase
      .from('affectations_profs_classes')
      .delete()
      .eq('id', affectationId);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath(`/admin/professeurs/${affData.professeur_id}`);
    revalidatePath('/admin/professeurs');

    return {
      success: true,
      message: `Affectation à la classe ${(affData.classe as any).nom} supprimée avec succès`,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de la suppression de l'affectation",
    };
  }
}

/**
 * Récupérer tous les professeurs désactivés
 */
export async function getProfsDesactives(): Promise<ActionResult<Professeur[]>> {
  try {
    const supabase = await createClient();

    // Récupérer l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId();

    let query = supabase
      .from('professeurs')
      .select('*')
      .eq('actif', false)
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

    return { success: true, data: data as Professeur[] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des professeurs désactivés',
    };
  }
}

/**
 * Réactiver un professeur (remettre actif à true)
 */
export async function reactiverProfesseur(professeurId: string): Promise<ActionResult<void>> {
  try {
    const supabase = await createClient();

    const { error } = await supabase
      .from('professeurs')
      .update({ actif: true })
      .eq('id', professeurId);

    if (error) throw error;

    revalidatePath('/admin/professeurs');
    revalidatePath('/admin/archives');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de la réactivation",
    };
  }
}

/**
 * Supprimer définitivement un professeur et toutes ses données liées
 * ⚠️ Cette action est IRRÉVERSIBLE
 */
export async function deleteProfesseurPermanently(professeurId: string): Promise<ActionResult<void>> {
  try {
    const supabase = await createClient();
    const supabaseAdmin = createAdminClient();

    // Vérifier que le professeur appartient à l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId();

    const { data: professeur } = await supabase
      .from('professeurs')
      .select('organisation_id, email')
      .eq('id', professeurId)
      .maybeSingle();

    if (!professeur) {
      return { success: false, error: 'Professeur introuvable' };
    }

    const profData = professeur as any;

    if (orgId && profData.organisation_id !== orgId) {
      return { success: false, error: 'Vous ne pouvez pas supprimer un professeur d\'une autre organisation' };
    }

    // Supprimer toutes les données liées (dans l'ordre pour respecter les contraintes FK)
    // 1. Affectations classes
    await supabase.from('affectations_profs_classes').delete().eq('professeur_id', professeurId);

    // 2. Sessions cours
    await supabase.from('sessions_cours').delete().eq('professeur_id', professeurId);

    // 3. Présences créées par ce professeur (mettre professeur_id à null si colonne existe)
    // Note: Généralement on ne supprime pas les présences, mais on peut mettre le professeur_id à null
    // Commenté car dépend de la structure exacte de votre table presences
    // await supabase.from('presences').update({ professeur_id: null }).eq('professeur_id', professeurId);

    // 4. Récupérer le professeur_accounts lié
    const { data: profAccount } = await supabase
      .from('professeur_accounts')
      .select('id, user_id')
      .eq('professeur_id', professeurId)
      .maybeSingle();

    const profAccountData = profAccount as any;

    // 5. Vérifier les rôles multiples AVANT de supprimer
    if (profAccountData) {
      // Récupérer le professeur_account avec ses rôles
      const { data: accountWithRoles } = await supabase
        .from('professeur_accounts')
        .select('roles, role')
        .eq('id', profAccountData.id)
        .maybeSingle();

      const hasMultipleRoles = accountWithRoles && accountWithRoles.roles && accountWithRoles.roles.length > 1;
      const currentRoles = accountWithRoles?.roles || [];

      logger.log('[deleteProfesseurPermanently] Rôles actuels:', currentRoles);

      if (hasMultipleRoles) {
        // L'utilisateur a plusieurs rôles (admin, parent, etc.)
        // On supprime uniquement le rôle "professeur" et on garde le compte
        logger.log('[deleteProfesseurPermanently] Multi-rôles détectés → Conservation du compte');

        const newRoles = currentRoles.filter((r: string) => r !== 'professeur');
        const newActiveRole = newRoles.includes('admin') ? 'admin' : newRoles[0];

        // Si d'autres rôles existent, on met à jour au lieu de supprimer
        await supabase
          .from('professeur_accounts')
          .update({
            professeur_id: null, // Délier du professeur
            roles: newRoles,
            active_role: newActiveRole,
          })
          .eq('id', profAccountData.id);

        logger.log('[deleteProfesseurPermanently] Compte mis à jour avec nouveaux rôles:', newRoles);
      } else {
        // L'utilisateur n'a que le rôle professeur
        // Vérifier s'il est aussi parent (via parent_eleves)
        const { data: parentLinks } = await supabase
          .from('parent_eleves')
          .select('parent_account_id')
          .eq('parent_account_id', profAccountData.id)
          .limit(1);

        const isAlsoParent = parentLinks && parentLinks.length > 0;

        if (isAlsoParent) {
          // L'utilisateur est aussi parent → Convertir en compte parent uniquement
          logger.log('[deleteProfesseurPermanently] Aussi parent → Conversion en compte parent');
          await supabase
            .from('professeur_accounts')
            .update({
              professeur_id: null,
              roles: ['parent'],
              active_role: 'parent',
              role: 'parent',
            })
            .eq('id', profAccountData.id);

        } else {
          // L'utilisateur n'a aucun autre rôle → Suppression totale
          logger.log('[deleteProfesseurPermanently] Aucun autre rôle → Suppression complète');

          await supabase
            .from('professeur_accounts')
            .delete()
            .eq('professeur_id', professeurId);

          // Supprimer le compte auth
          await supabaseAdmin.auth.admin.deleteUser(profAccountData.user_id);
          logger.log('[deleteProfesseurPermanently] ✅ Compte auth supprimé');
        }
      }
    }

    // 7. Enfin, supprimer le professeur lui-même
    const { error: deleteError } = await supabase
      .from('professeurs')
      .delete()
      .eq('id', professeurId);

    if (deleteError) {
      return { success: false, error: deleteError.message };
    }

    revalidatePath('/admin/professeurs');
    revalidatePath('/admin/archives');

    return {
      success: true,
      message: 'Professeur supprimé définitivement avec succès',
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression définitive du professeur',
    };
  }
}

/**
 * Récupérer tous les professeurs actifs (pour sélection dans UI)
 */
export async function getProfesseursActifs(): Promise<ActionResult<Professeur[]>> {
  try {
    const supabase = await createClient();
    const orgId = await getCurrentUserOrganisationId();

    let query = supabase
      .from('professeurs')
      .select('*')
      .eq('actif', true)
      .order('nom', { ascending: true })
      .order('prenom', { ascending: true });

    if (orgId !== undefined && orgId !== null) {
      query = query.eq('organisation_id', orgId);
    }

    const { data, error } = await query;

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
