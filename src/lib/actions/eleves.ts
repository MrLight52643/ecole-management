'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { eleveSchema, type EleveFormData } from '@/lib/validations/eleve';
import type { Tables, TablesInsert, TablesUpdate } from '@/types/database.types';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';
import { createOrLinkParentAccount, updateAccountEmail } from '@/lib/helpers/account-management';
import { logger } from '@/lib/utils/logger';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
};

type Eleve = Tables<'eleves'>;

export type EleveSimple = {
  id: string;
  nom: string;
  prenom: string;
};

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
        classe:classes!left(id, nom, niveau)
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
 * Récupérer tous les élèves actifs (version simplifiée pour sélecteurs)
 */
export async function getElevesActifs(): Promise<ActionResult<EleveSimple[]>> {
  try {
    const supabase = await createClient();
    const orgId = await getCurrentUserOrganisationId();

    let query = supabase
      .from('eleves')
      .select('id, nom, prenom')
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

    return { success: true, data: data as EleveSimple[] };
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
    logger.log('[getEleveById] User:', user?.email || 'Non connecté');
    logger.log('[getEleveById] ID recherché:', id);

    let query = supabase
      .from('eleves')
      .select(`
        *,
        classe:classes!left(id, nom, niveau)
      `)
      .eq('id', id);

    // Si l'utilisateur a une organisation, filtrer par celle-ci
    if (orgId !== undefined && orgId !== null) {
      query = query.eq('organisation_id', orgId);
    }

    const { data, error } = await query.maybeSingle();

    logger.log('[getEleveById] Résultat:', { data: !!data, error: error?.message });

    if (error) {
      logger.error('[getEleveById] Erreur Supabase:', error);
      return { success: false, error: error.message };
    }

    if (!data) {
      return { success: false, error: 'Élève non trouvé' };
    }

    return { success: true, data: data as Eleve };
  } catch (error) {
    logger.error('[getEleveById] Exception:', error);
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
  logger.log('📝 [createEleve] START with data:', formData);
  try {
    // Valider les données
    const validatedData = eleveSchema.parse(formData);
    logger.log('✅ [createEleve] Data validated');

    const supabase = await createClient();

    // Récupérer l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId();
    logger.log('🔐 [createEleve] Organisation ID:', orgId);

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
      whatsapp_pere: validatedData.whatsapp_pere || false,
      whatsapp_maman: validatedData.whatsapp_maman || false,
      formule_inscription: validatedData.formule_inscription,
      classe_id: validatedData.classe_id,
      actif: validatedData.actif,
      organisation_id: orgId || undefined,
    };

    logger.log('💾 [createEleve] Inserting data:', insertData);

    const { data, error } = await supabase
      .from('eleves')
      .insert(insertData)
      .select()
      .maybeSingle();

    logger.log('📊 [createEleve] Insert result:', { hasData: !!data, error });

    if (error) {
      logger.error('❌ [createEleve] Database error:', error);
      return { success: false, error: error.message };
    }

    if (!data) {
      return { success: false, error: 'Échec de la création de l\'élève' };
    }

    logger.log('✅ [createEleve] Élève créé avec succès:', data.id);

    // Créer ou lier le compte parent si email fourni
    let accountMessage = '';

    if (validatedData.email_tuteur) {
      const { createOrLinkParentAccountNew } = await import('@/lib/helpers/parent-linking');

      const accountResult = await createOrLinkParentAccountNew(
        validatedData.email_tuteur,
        orgId || '',
        {
          nom: validatedData.nom_tuteur,
          prenom: validatedData.prenom_tuteur,
        },
        data.id // ✅ Passer l'ID de l'élève pour créer automatiquement la liaison
      );

      if (!accountResult.success) {
        // Rollback: supprimer l'élève créé
        await supabase.from('eleves').delete().eq('id', data.id);
        return { success: false, error: accountResult.error };
      }

      accountMessage = accountResult.isNewAccount
        ? ` Un compte parent a été créé et un email avec les identifiants a été envoyé à ${validatedData.email_tuteur}.`
        : ' Le compte parent existant a été lié.';
    }

    revalidatePath('/admin/eleves');

    return {
      success: true,
      data: data as Eleve,
      message: `Élève ${validatedData.prenom} ${validatedData.nom} créé avec succès.${accountMessage}`,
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

    // Récupérer l'élève actuel avec son ancien email
    const { data: currentEleve } = await supabase
      .from('eleves')
      .select('email_tuteur, organisation_id')
      .eq('id', id)
      .maybeSingle();

    const oldEmail = (currentEleve as any)?.email_tuteur;

    // Vérifier que l'élève appartient à la même organisation
    if (orgId && (currentEleve as any)?.organisation_id !== orgId) {
      return { success: false, error: 'Élève d\'une autre organisation' };
    }

    // Préparer les données pour la mise à jour
    const updateData: TablesUpdate<'eleves'> = { ...formData };

    // Ne convertir en null que les champs qui sont présents dans formData
    if ('lieu_naissance' in formData) {
      updateData.lieu_naissance = formData.lieu_naissance || null;
    }
    if ('telephone_tuteur_2' in formData) {
      updateData.telephone_tuteur_2 = formData.telephone_tuteur_2 || null;
    }
    if ('email_tuteur' in formData) {
      updateData.email_tuteur = formData.email_tuteur || null;
    }
    if ('code_postal' in formData) {
      updateData.code_postal = formData.code_postal || null;
    }
    if ('ville' in formData) {
      updateData.ville = formData.ville || null;
    }
    if ('situation_parents' in formData) {
      updateData.situation_parents = formData.situation_parents || null;
    }
    if ('handicap' in formData) {
      updateData.handicap = formData.handicap || null;
    }
    if ('allergies' in formData) {
      updateData.allergies = formData.allergies || null;
    }

    const { data, error } = await supabase
      .from('eleves')
      .update(updateData)
      .eq('id', id)
      .select()
      .maybeSingle();

    if (error) {
      return { success: false, error: error.message };
    }

    if (!data) {
      return { success: false, error: 'Élève non trouvé' };
    }

    // Si l'email du tuteur a changé, gérer le compte parent
    if (formData.email_tuteur && oldEmail !== formData.email_tuteur) {
      const { createOrLinkParentAccountNew } = await import('@/lib/helpers/parent-linking');

      // Désactiver les anciens liens parent-élève AVANT de créer le nouveau
      await supabase
        .from('parent_eleves')
        .update({ actif: false })
        .eq('eleve_id', id);

      // Créer ou lier le nouveau compte parent (avec liaison automatique)
      const accountResult = await createOrLinkParentAccountNew(
        formData.email_tuteur,
        orgId || '',
        {
          nom: formData.nom_tuteur || data.nom_tuteur,
          prenom: formData.prenom_tuteur || data.prenom_tuteur,
        },
        id // ✅ Passer l'ID de l'élève pour créer automatiquement la liaison
      );

      if (!accountResult.success) {
        logger.error('[updateEleve] Erreur création/liaison compte parent:', accountResult.error);
        // Ne pas bloquer la mise à jour de l'élève si le compte parent échoue
      }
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
        classe:classes!left(id, nom, niveau)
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
 * Récupérer les classes en fonction de la formule d'inscription
 * - Formules Arabe (Arabe Enfant, Arabe Adulte) → classes de l'organisation "Arabe"
 * - Formules Coran (Coran Homme, Coran Enfant, Coran Femme Semaine, Coran Femme Weekend) → classes de l'organisation "Coran"
 */
export async function getClassesByFormule(formule: string) {
  try {
    const supabase = await createClient();

    // Récupérer toutes les organisations
    const { data: organisations, error: orgError } = await supabase
      .from('organisations')
      .select('id, nom');

    if (orgError) {
      return { success: false, error: orgError.message };
    }

    if (!organisations || organisations.length === 0) {
      return { success: false, error: 'Aucune organisation trouvée' };
    }

    // Déterminer l'organisation en fonction de la formule
    let organisationId: string | null = null;

    if (formule.toLowerCase().includes('arabe')) {
      const orgArabe = organisations.find(o => o.nom.toLowerCase().includes('arabe'));
      organisationId = orgArabe?.id || null;
    } else {
      // Formules Coran
      const orgCoran = organisations.find(o =>
        o.nom.toLowerCase().includes('coran') ||
        o.nom.toLowerCase().includes('qoran')
      );
      organisationId = orgCoran?.id || null;
    }

    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée pour cette formule' };
    }

    // Récupérer les classes de cette organisation
    const { data, error } = await supabase
      .from('classes')
      .select('id, nom, niveau, description')
      .eq('organisation_id', organisationId)
      .eq('actif', true)
      .order('nom', { ascending: true });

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
      .update({ actif: true })
      .eq("id", eleveId);

    if (error) throw error;

    revalidatePath("/admin/eleves");
    revalidatePath(`/admin/eleves/${eleveId}`);
    revalidatePath("/admin/archives");

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors du désarchivage",
    };
  }
}

/**
 * Récupérer tous les élèves désactivés
 */
export async function getElevesDesactives(): Promise<ActionResult<Eleve[]>> {
  try {
    const supabase = await createClient();

    // Récupérer l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId();

    let query = supabase
      .from('eleves')
      .select(`
        *,
        classe:classes!left(id, nom, niveau)
      `)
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

    return { success: true, data: data as Eleve[] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des élèves désactivés',
    };
  }
}

/**
 * Supprimer définitivement un élève et toutes ses données liées
 * ⚠️ Cette action est IRRÉVERSIBLE
 */
export async function deleteElevePermanently(eleveId: string): Promise<ActionResult<void>> {
  try {
    const supabase = await createClient();

    // Vérifier que l'élève appartient à l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId();

    const { data: eleve } = await supabase
      .from('eleves')
      .select('organisation_id, photo_url')
      .eq('id', eleveId)
      .maybeSingle();

    if (!eleve) {
      return { success: false, error: 'Élève introuvable' };
    }

    if (orgId && eleve.organisation_id !== orgId) {
      return { success: false, error: 'Vous ne pouvez pas supprimer un élève d\'une autre organisation' };
    }

    // Supprimer la photo de storage si elle existe
    if (eleve.photo_url) {
      try {
        const photoPath = eleve.photo_url.split('/').pop();
        if (photoPath) {
          await supabase.storage
            .from('eleves-photos')
            .remove([photoPath]);
        }
      } catch (err) {
        logger.error('Erreur lors de la suppression de la photo:', err);
        // On continue même si la suppression de la photo échoue
      }
    }

    // Supprimer toutes les données liées (dans l'ordre pour respecter les contraintes FK)
    // 1. Présences
    await supabase.from('presences').delete().eq('eleve_id', eleveId);

    // 2. Récitations Coran
    await supabase.from('recitations_coran').delete().eq('eleve_id', eleveId);

    // 3. Déductions de points
    await supabase.from('deductions_points').delete().eq('eleve_id', eleveId);

    // 4. Punitions
    await supabase.from('punitions').delete().eq('eleve_id', eleveId);

    // 5. Soldes comportement
    await supabase.from('solde_points_eleves').delete().eq('eleve_id', eleveId);

    // 6. Justifications
    await supabase.from('justifications').delete().eq('eleve_id', eleveId);

    // 7. Prises en charge
    await supabase.from('prises_en_charge').delete().eq('eleve_id', eleveId);

    // 8. Gérer les comptes parents avant de supprimer les liaisons
    logger.log('[deleteElevePermanently] Vérification des parents liés à l\'élève:', eleveId);

    // Récupérer tous les parents liés à cet élève
    const { data: parentLinks } = await supabase
      .from('parent_eleves')
      .select('parent_account_id')
      .eq('eleve_id', eleveId);

    if (parentLinks && parentLinks.length > 0) {
      logger.log('[deleteElevePermanently] Nombre de parents liés:', parentLinks.length);

      // Pour chaque parent, vérifier ses rôles et ses autres enfants
      for (const link of parentLinks) {
        const parentAccountId = link.parent_account_id;

        // Récupérer les informations du compte parent (rôles)
        const { data: parentAccount } = await supabase
          .from('professeur_accounts')
          .select('user_id, role, roles')
          .eq('id', parentAccountId)
          .maybeSingle();

        if (!parentAccount) {
          logger.error('[deleteElevePermanently] Compte parent introuvable:', parentAccountId);
          continue;
        }

        // Vérifier si le parent a un rôle admin ou professeur
        const hasAdminOrProfRole =
          parentAccount.role === 'admin' ||
          parentAccount.role === 'professeur' ||
          parentAccount.roles?.includes('admin') ||
          parentAccount.roles?.includes('professeur');

        if (hasAdminOrProfRole) {
          // NE PAS supprimer le compte, seulement la liaison parent-élève
          logger.log('[deleteElevePermanently] Parent a un rôle admin/professeur → Conservation du compte');
          await supabase
            .from('parent_eleves')
            .delete()
            .eq('parent_account_id', parentAccountId)
            .eq('eleve_id', eleveId);
          continue;
        }

        // Compter le nombre total d'enfants de ce parent
        const { data: allChildren, count } = await supabase
          .from('parent_eleves')
          .select('eleve_id', { count: 'exact' })
          .eq('parent_account_id', parentAccountId);

        logger.log('[deleteElevePermanently] Parent', parentAccountId, 'a', count, 'enfant(s)');

        // Si c'est le dernier enfant, supprimer le compte parent complet
        if (count === 1) {
          logger.log('[deleteElevePermanently] Dernier enfant → Suppression du compte parent', parentAccountId);

          const { createAdminClient } = await import('@/lib/supabase/admin');
          const adminClient = createAdminClient();

          // Supprimer d'abord la liaison parent_eleves (avant le compte)
          logger.log('[deleteElevePermanently] Suppression liaison parent-élève pour parent:', parentAccountId);
          await supabase
            .from('parent_eleves')
            .delete()
            .eq('parent_account_id', parentAccountId)
            .eq('eleve_id', eleveId);

          // Supprimer le compte professeur_accounts
          logger.log('[deleteElevePermanently] Suppression professeur_account:', parentAccountId);
          const { error: accountDeleteError } = await adminClient
            .from('professeur_accounts')
            .delete()
            .eq('id', parentAccountId);

          if (accountDeleteError) {
            logger.error('[deleteElevePermanently] Erreur suppression professeur_account:', accountDeleteError);
          } else {
            logger.log('[deleteElevePermanently] Professeur_account supprimé');
          }

          // Supprimer le compte auth en dernier
          logger.log('[deleteElevePermanently] Suppression compte auth:', parentAccount.user_id);
          const { error: authDeleteError } = await adminClient.auth.admin.deleteUser(
            parentAccount.user_id
          );

          if (authDeleteError) {
            logger.error('[deleteElevePermanently] Erreur suppression auth:', authDeleteError);
          } else {
            logger.log('[deleteElevePermanently] ✅ Compte parent supprimé complètement');
          }
        } else {
          // Parent a d'autres enfants → supprimer uniquement la liaison avec cet élève
          logger.log('[deleteElevePermanently] Parent a d\'autres enfants → Suppression uniquement de la liaison');
          await supabase
            .from('parent_eleves')
            .delete()
            .eq('parent_account_id', parentAccountId)
            .eq('eleve_id', eleveId);
        }
      }
    }

    // 9. Les liens parent-élève ont déjà été supprimés dans la boucle ci-dessus

    // 10. Archives élèves (si table existe)
    await (supabase as any).from('eleves_archives').delete().eq('eleve_id', eleveId);

    // 11. Enfin, supprimer l'élève lui-même
    const { error: deleteError } = await supabase
      .from('eleves')
      .delete()
      .eq('id', eleveId);

    if (deleteError) {
      return { success: false, error: deleteError.message };
    }

    revalidatePath('/admin/eleves');
    revalidatePath('/admin/archives');

    return {
      success: true,
      message: 'Élève supprimé définitivement avec succès',
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression définitive de l\'élève',
    };
  }
}

/**
 * Archiver plusieurs élèves en une seule fois.
 */
export async function archiveMultipleEleves(ids: string[]): Promise<ActionResult> {
  if (!ids || ids.length === 0) {
    return { success: false, error: 'Aucun identifiant d\'élève fourni.' };
  }

  try {
    const supabase = await createClient();
    const orgId = await getCurrentUserOrganisationId();

    const query = supabase
      .from('eleves')
      .update({ actif: false })
      .in('id', ids);
    
    // S'assurer que l'action ne s'applique qu'à l'organisation de l'utilisateur
    if (orgId) {
      query.eq('organisation_id', orgId);
    }

    const { error } = await query;

    if (error) {
      logger.error("Erreur lors de l'archivage multiple:", error);
      return { success: false, error: error.message };
    }

    revalidatePath('/admin/eleves');

    return { success: true, message: `${ids.length} élève(s) archivé(s) avec succès.` };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Une erreur inattendue est survenue.';
    logger.error("Exception lors de l'archivage multiple:", message);
    return { success: false, error: message };
  }
}

/**
 * Archiver tous les élèves actifs.
 */
export async function archiveAllEleves(): Promise<ActionResult<{ count: number }>> {
  try {
    const supabase = await createClient();
    const orgId = await getCurrentUserOrganisationId();

    let query = supabase
      .from('eleves')
      .update({ actif: false })
      .eq('actif', true)
      .select('id'); // Sélectionner les IDs des élèves mis à jour pour compter

    // S'assurer que l'action ne s'applique qu'à l'organisation de l'utilisateur
    if (orgId) {
      query = query.eq('organisation_id', orgId);
    }

    const { data, error } = await query;

    if (error) {
      logger.error("Erreur lors de l'archivage de tous les élèves:", error);
      return { success: false, error: error.message };
    }

    revalidatePath('/admin/eleves');
    revalidatePath('/admin/archives');

    return { success: true, data: { count: data.length }, message: `${data.length} élève(s) archivé(s) avec succès.` };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Une erreur inattendue est survenue.';
    logger.error("Exception lors de l'archivage de tous les élèves:", message);
    return { success: false, error: message };
  }
}

/**
 * Réactiver (désarchiver) plusieurs élèves en une seule fois.
 */
export async function reactiverMultipleEleves(ids: string[]): Promise<ActionResult> {
  if (!ids || ids.length === 0) {
    return { success: false, error: 'Aucun identifiant d\'élève fourni.' };
  }

  try {
    const supabase = await createClient();
    const orgId = await getCurrentUserOrganisationId();

    const query = supabase
      .from('eleves')
      .update({ actif: true })
      .in('id', ids);
    
    // S'assurer que l'action ne s'applique qu'à l'organisation de l'utilisateur
    if (orgId) {
      query.eq('organisation_id', orgId);
    }

    const { error } = await query;

    if (error) {
      logger.error("Erreur lors de la réactivation multiple:", error);
      return { success: false, error: error.message };
    }

    revalidatePath('/admin/eleves');
    revalidatePath('/admin/archives');

    return { success: true, message: `${ids.length} élève(s) réactivé(s) avec succès.` };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Une erreur inattendue est survenue.';
    logger.error("Exception lors de la réactivation multiple:", message);
    return { success: false, error: message };
  }
}

/**
 * Réactiver (désarchiver) tous les élèves.
 */
export async function reactiverTousLesEleves(): Promise<ActionResult<{ count: number }>> {
  try {
    const supabase = await createClient();
    const orgId = await getCurrentUserOrganisationId();

    let query = supabase
      .from('eleves')
      .update({ actif: true })
      .eq('actif', false)
      .select('id');

    // S'assurer que l'action ne s'applique qu'à l'organisation de l'utilisateur
    if (orgId) {
      query = query.eq('organisation_id', orgId);
    }

    const { data, error } = await query;

    if (error) {
      logger.error("Erreur lors de la réactivation de tous les élèves:", error);
      return { success: false, error: error.message };
    }

    revalidatePath('/admin/eleves');
    revalidatePath('/admin/archives');

    return { success: true, data: { count: data.length }, message: `${data.length} élève(s) réactivé(s) avec succès.` };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Une erreur inattendue est survenue.';
    logger.error("Exception lors de la réactivation de tous les élèves:", message);
    return { success: false, error: message };
  }
}

/**
 * Supprimer définitivement plusieurs élèves en une seule fois.
 */
export async function deleteMultipleElevesPermanently(ids: string[]): Promise<ActionResult<{ count: number }>> {
  if (!ids || ids.length === 0) {
    return { success: false, error: 'Aucun identifiant d\'élève fourni.' };
  }

  try {
    let deletedCount = 0;
    for (const id of ids) {
      const result = await deleteElevePermanently(id);
      if (result.success) {
        deletedCount++;
      } else {
        // En cas d'erreur sur un élève, on peut soit arrêter, soit continuer.
        // Ici, on log l'erreur et on continue.
        logger.error(`Erreur lors de la suppression de l'élève ${id}:`, result.error);
      }
    }

    revalidatePath('/admin/archives');

    return {
      success: true,
      data: { count: deletedCount },
      message: `${deletedCount} sur ${ids.length} élève(s) ont été supprimés définitivement.`,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Une erreur inattendue est survenue lors de la suppression multiple.';
    logger.error("Exception lors de la suppression multiple:", message);
    return { success: false, error: message };
  }
}

/**
 * Récupère les statistiques des élèves pour les KPIs
 */
export async function getStatistiquesEleves(): Promise<ActionResult<{
  total: number;
  actifs: number;
  inactifs: number;
  parFormule: { formule: string; count: number }[];
  nonAffectes: number;
  garcons: number;
  filles: number;
  avgAge: number;
}>> {
  try {
    const supabase = await createClient();
    const orgId = await getCurrentUserOrganisationId();

    // Récupérer tous les élèves de l'organisation
    let query = supabase
      .from('eleves')
      .select('id, actif, formule_inscription, classe_id, sexe, date_naissance');

    if (orgId) {
      query = query.eq('organisation_id', orgId);
    }

    const { data: eleves, error } = await query;

    if (error) throw error;

    if (!eleves || eleves.length === 0) {
      return {
        success: true,
        data: {
          total: 0,
          actifs: 0,
          inactifs: 0,
          parFormule: [],
          nonAffectes: 0,
          garcons: 0,
          filles: 0,
          avgAge: 0,
        },
      };
    }

    const actifs = eleves.filter(e => e.actif);
    const inactifs = eleves.filter(e => !e.actif);

    // Grouper par formule (élèves actifs uniquement)
    const formuleCount: Record<string, number> = {};
    actifs.forEach(e => {
      const formule = e.formule_inscription || 'Non défini';
      formuleCount[formule] = (formuleCount[formule] || 0) + 1;
    });

    const parFormule = Object.entries(formuleCount)
      .map(([formule, count]) => ({ formule, count }))
      .sort((a, b) => b.count - a.count);

    // Non affectés (actifs sans classe)
    const nonAffectes = actifs.filter(e => !e.classe_id).length;

    // Genre (actifs)
    const garcons = actifs.filter(e => e.sexe === 'M').length;
    const filles = actifs.filter(e => e.sexe === 'F').length;

    // Âge moyen (actifs)
    const today = new Date();
    let totalAge = 0;
    let countWithAge = 0;
    actifs.forEach(e => {
      if (e.date_naissance) {
        const birth = new Date(e.date_naissance);
        const age = today.getFullYear() - birth.getFullYear();
        totalAge += age;
        countWithAge++;
      }
    });
    const avgAge = countWithAge > 0 ? Math.round(totalAge / countWithAge) : 0;

    return {
      success: true,
      data: {
        total: eleves.length,
        actifs: actifs.length,
        inactifs: inactifs.length,
        parFormule,
        nonAffectes,
        garcons,
        filles,
        avgAge,
      },
    };
  } catch (error) {
    logger.error('Erreur getStatistiquesEleves:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur récupération statistiques',
    };
  }
}

/**
 * Récupère l'évolution des présences d'un élève sur les 6 derniers mois
 */
export async function getEvolutionPresenceEleve(eleveId: string): Promise<ActionResult<{
  mois: string;
  presents: number;
  absents: number;
  retards: number;
  total: number;
  tauxPresence: number;
}[]>> {
  try {
    const supabase = await createClient();

    // Calculer les dates des 6 derniers mois
    const today = new Date();
    const sixMonthsAgo = new Date(today.getFullYear(), today.getMonth() - 5, 1);

    const { data: presences, error } = await supabase
      .from('presences')
      .select('date, statut')
      .eq('eleve_id', eleveId)
      .gte('date', sixMonthsAgo.toISOString().split('T')[0])
      .order('date', { ascending: true });

    if (error) throw error;

    // Grouper par mois
    const monthlyData: Record<string, { presents: number; absents: number; retards: number }> = {};

    // Initialiser les 6 mois
    for (let i = 5; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthlyData[key] = { presents: 0, absents: 0, retards: 0 };
    }

    // Compter les présences
    (presences || []).forEach(p => {
      const date = new Date(p.date);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      if (monthlyData[key]) {
        if (p.statut === 'present') monthlyData[key].presents++;
        else if (p.statut === 'absent') monthlyData[key].absents++;
        else if (p.statut === 'retard') monthlyData[key].retards++;
      }
    });

    // Convertir en tableau avec noms de mois
    const moisNoms = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
    const result = Object.entries(monthlyData).map(([key, data]) => {
      const [year, month] = key.split('-');
      const total = data.presents + data.absents + data.retards;
      // Retards comptent comme présents pour le taux
      const tauxPresence = total > 0 ? Math.round(((data.presents + data.retards) / total) * 100) : 0;
      return {
        mois: `${moisNoms[parseInt(month) - 1]} ${year.slice(2)}`,
        presents: data.presents,
        absents: data.absents,
        retards: data.retards,
        total,
        tauxPresence,
      };
    });

    return { success: true, data: result };
  } catch (error) {
    logger.error('Erreur getEvolutionPresenceEleve:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur récupération évolution',
    };
  }
}

