'use server';

import { revalidatePath } from 'next/cache';
import { query, queryOne, execute, transaction } from '@/lib/db';
import { eleveSchema, type EleveFormData } from '@/lib/validations/eleve';
import type { Tables, TablesInsert, TablesUpdate } from '@/types/database.types';
import { getCurrentUserOrganisationId, requireOrganisationId } from '@/lib/helpers/organisation';
import { getClasseIdsDuProfesseur } from '@/lib/helpers/auth-professeur';
import { logger } from '@/lib/utils/logger';
import { deleteFileByUrl } from '@/lib/storage/local';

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

type EleveWithClasse = Eleve & {
  classe: { id: string; nom: string; niveau: string | null } | null;
};

/**
 * Récupérer tous les élèves actifs avec leur classe
 */
export async function getEleves(): Promise<ActionResult<EleveWithClasse[]>> {
  try {
    const orgId = await getCurrentUserOrganisationId();

    let sql = `
      SELECT e.*,
             CASE WHEN c.id IS NOT NULL
                  THEN json_build_object('id', c.id, 'nom', c.nom, 'niveau', c.niveau)
                  ELSE NULL
             END as classe
      FROM eleves e
      LEFT JOIN classes c ON c.id = e.classe_id
      WHERE e.actif = true
    `;
    const params: unknown[] = [];

    if (orgId !== undefined && orgId !== null) {
      params.push(orgId);
      sql += ` AND e.organisation_id = $${params.length}`;
    }

    sql += ` ORDER BY LOWER(e.nom) ASC, LOWER(e.prenom) ASC`;

    const data = await query<EleveWithClasse>(sql, params);

    return { success: true, data };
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
    const orgId = await getCurrentUserOrganisationId();

    let sql = `SELECT id, nom, prenom FROM eleves WHERE actif = true`;
    const params: unknown[] = [];

    if (orgId !== undefined && orgId !== null) {
      params.push(orgId);
      sql += ` AND organisation_id = $${params.length}`;
    }

    sql += ` ORDER BY LOWER(nom) ASC, LOWER(prenom) ASC`;

    const data = await query<EleveSimple>(sql, params);

    return { success: true, data };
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
export async function getEleveById(id: string): Promise<ActionResult<EleveWithClasse>> {
  try {
    const orgId = await getCurrentUserOrganisationId();

    logger.log('[getEleveById] ID recherché:', id);

    let sql = `
      SELECT e.*,
             CASE WHEN c.id IS NOT NULL
                  THEN json_build_object('id', c.id, 'nom', c.nom, 'niveau', c.niveau)
                  ELSE NULL
             END as classe
      FROM eleves e
      LEFT JOIN classes c ON c.id = e.classe_id
      WHERE e.id = $1
    `;
    const params: unknown[] = [id];

    if (orgId !== undefined && orgId !== null) {
      params.push(orgId);
      sql += ` AND e.organisation_id = $${params.length}`;
    }

    const data = await queryOne<EleveWithClasse>(sql, params);

    logger.log('[getEleveById] Résultat:', { data: !!data });

    if (!data) {
      return { success: false, error: 'Élève non trouvé' };
    }

    return { success: true, data };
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
    const validatedData = eleveSchema.parse(formData);
    logger.log('✅ [createEleve] Data validated');

    const orgId = await getCurrentUserOrganisationId();
    logger.log('🔐 [createEleve] Organisation ID:', orgId);

    const sql = `
      INSERT INTO eleves (
        nom, prenom, date_naissance, lieu_naissance, sexe,
        nom_tuteur, prenom_tuteur, telephone_tuteur, telephone_maman, telephone_tuteur_2,
        email_tuteur, adresse, code_postal, ville, situation_parents,
        nombre_freres_soeurs, handicap, allergies, autorisation_sortie, autorisation_photo,
        besoin_prise_en_charge, whatsapp_pere, whatsapp_maman, formule_inscription,
        classe_id, actif, organisation_id
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9, $10,
        $11, $12, $13, $14, $15,
        $16, $17, $18, $19, $20,
        $21, $22, $23, $24,
        $25, $26, $27
      ) RETURNING *
    `;

    const params = [
      validatedData.nom,
      validatedData.prenom,
      validatedData.date_naissance,
      validatedData.lieu_naissance || null,
      validatedData.sexe,
      validatedData.nom_tuteur,
      validatedData.prenom_tuteur,
      validatedData.telephone_tuteur,
      validatedData.telephone_maman,
      validatedData.telephone_tuteur_2 || null,
      validatedData.email_tuteur || null,
      validatedData.adresse,
      validatedData.code_postal || null,
      validatedData.ville || null,
      validatedData.situation_parents || null,
      validatedData.nombre_freres_soeurs,
      validatedData.handicap || null,
      validatedData.allergies || null,
      validatedData.autorisation_sortie,
      validatedData.autorisation_photo,
      validatedData.besoin_prise_en_charge,
      validatedData.whatsapp_pere || false,
      validatedData.whatsapp_maman || false,
      validatedData.formule_inscription,
      validatedData.classe_id,
      validatedData.actif,
      orgId || null,
    ];

    logger.log('💾 [createEleve] Inserting...');

    const data = await queryOne<Eleve>(sql, params);

    logger.log('📊 [createEleve] Insert result:', { hasData: !!data });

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
        data.id
      );

      if (!accountResult.success) {
        // Rollback: supprimer l'élève créé
        await execute('DELETE FROM eleves WHERE id = $1', [data.id]);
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
    const orgId = await getCurrentUserOrganisationId();

    // Récupérer l'élève actuel avec son ancien email
    const currentEleve = await queryOne<{ email_tuteur: string | null; organisation_id: string | null; nom_tuteur: string; prenom_tuteur: string; formule_inscription: string | null }>(
      'SELECT email_tuteur, organisation_id, nom_tuteur, prenom_tuteur, formule_inscription FROM eleves WHERE id = $1',
      [id]
    );

    const oldEmail = currentEleve?.email_tuteur;

    // Vérifier que l'élève appartient à la même organisation
    if (orgId && currentEleve?.organisation_id !== orgId) {
      return { success: false, error: 'Élève d\'une autre organisation' };
    }

    // Construire la requête UPDATE dynamiquement
    const setClauses: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    const fieldMappings: Record<string, unknown> = {
      nom: formData.nom,
      prenom: formData.prenom,
      date_naissance: formData.date_naissance,
      lieu_naissance: formData.lieu_naissance ?? null,
      sexe: formData.sexe,
      nom_tuteur: formData.nom_tuteur,
      prenom_tuteur: formData.prenom_tuteur,
      telephone_tuteur: formData.telephone_tuteur,
      telephone_maman: formData.telephone_maman,
      telephone_tuteur_2: formData.telephone_tuteur_2 ?? null,
      email_tuteur: formData.email_tuteur ?? null,
      adresse: formData.adresse,
      code_postal: formData.code_postal ?? null,
      ville: formData.ville ?? null,
      situation_parents: formData.situation_parents ?? null,
      nombre_freres_soeurs: formData.nombre_freres_soeurs,
      handicap: formData.handicap ?? null,
      allergies: formData.allergies ?? null,
      autorisation_sortie: formData.autorisation_sortie,
      autorisation_photo: formData.autorisation_photo,
      besoin_prise_en_charge: formData.besoin_prise_en_charge,
      whatsapp_pere: formData.whatsapp_pere,
      whatsapp_maman: formData.whatsapp_maman,
      formule_inscription: formData.formule_inscription,
      classe_id: formData.classe_id,
      actif: formData.actif,
    };

    // Si la formule change, réinitialiser la classe (éviter incohérence formule/classe)
    if (formData.formule_inscription && currentEleve?.formule_inscription && formData.formule_inscription !== currentEleve.formule_inscription) {
      fieldMappings.classe_id = null;
    }

    for (const [field, value] of Object.entries(fieldMappings)) {
      if (value !== undefined) {
        setClauses.push(`${field} = $${paramIndex}`);
        params.push(value);
        paramIndex++;
      }
    }

    if (setClauses.length === 0) {
      return { success: false, error: 'Aucune donnée à mettre à jour' };
    }

    params.push(id);
    const sql = `UPDATE eleves SET ${setClauses.join(', ')} WHERE id = $${paramIndex} RETURNING *`;

    const data = await queryOne<Eleve>(sql, params);

    if (!data) {
      return { success: false, error: 'Élève non trouvé' };
    }

    // Si l'email du tuteur a changé, gérer le compte parent
    const oldEmailNormalise = oldEmail?.toLowerCase().trim() || null;
    const newEmailNormalise = formData.email_tuteur?.toLowerCase().trim() || null;

    if (newEmailNormalise && oldEmailNormalise !== newEmailNormalise) {
      const { createOrLinkParentAccountNew } = await import('@/lib/helpers/parent-linking');

      // Désactiver uniquement le lien du compte de l'ancien email (les autres parents restent liés)
      if (oldEmailNormalise) {
        await execute(
          `UPDATE parent_eleves SET actif = false, updated_at = NOW()
           WHERE eleve_id = $1
             AND parent_account_id IN (
               SELECT pa.id FROM professeur_accounts pa
               JOIN users u ON u.id = pa.user_id
               WHERE LOWER(u.email) = $2
             )`,
          [id, oldEmailNormalise]
        );
      }

      // Créer ou lier le nouveau compte parent (avec liaison automatique)
      const accountResult = await createOrLinkParentAccountNew(
        newEmailNormalise,
        orgId || '',
        {
          nom: formData.nom_tuteur || currentEleve?.nom_tuteur || '',
          prenom: formData.prenom_tuteur || currentEleve?.prenom_tuteur || '',
        },
        id
      );

      if (!accountResult.success) {
        logger.error('[updateEleve] Erreur création/liaison compte parent:', accountResult.error);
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
    const errorMessage = error instanceof Error ? error.message : 'Erreur lors de la mise à jour de l\'élève';

    // Messages d'erreur personnalisés pour les contraintes connues
    if (errorMessage.includes('eleves_whatsapp_at_least_one')) {
      return {
        success: false,
        error: 'Au moins un numéro WhatsApp (père ou mère) doit être activé',
      };
    }

    return {
      success: false,
      error: errorMessage,
    };
  }
}

/**
 * Désactiver un élève (soft delete)
 */
export async function deleteEleve(id: string): Promise<ActionResult> {
  try {
    await execute('UPDATE eleves SET actif = false WHERE id = $1', [id]);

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
export async function searchEleves(searchQuery: string): Promise<ActionResult<EleveWithClasse[]>> {
  try {
    const orgId = await getCurrentUserOrganisationId();
    const searchPattern = `%${searchQuery}%`;

    let sql = `
      SELECT e.*,
             CASE WHEN c.id IS NOT NULL
                  THEN json_build_object('id', c.id, 'nom', c.nom, 'niveau', c.niveau)
                  ELSE NULL
             END as classe
      FROM eleves e
      LEFT JOIN classes c ON c.id = e.classe_id
      WHERE e.actif = true
        AND (e.nom ILIKE $1 OR e.prenom ILIKE $1 OR e.nom_tuteur ILIKE $1 OR e.prenom_tuteur ILIKE $1)
    `;
    const params: unknown[] = [searchPattern];

    if (orgId !== undefined && orgId !== null) {
      params.push(orgId);
      sql += ` AND e.organisation_id = $${params.length}`;
    }

    sql += ` ORDER BY LOWER(e.nom) ASC`;

    const data = await query<EleveWithClasse>(sql, params);

    return { success: true, data };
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
    const orgId = await getCurrentUserOrganisationId();

    let sql = `SELECT id, nom, niveau FROM classes WHERE actif = true`;
    const params: unknown[] = [];

    if (orgId !== undefined && orgId !== null) {
      params.push(orgId);
      sql += ` AND organisation_id = $${params.length}`;
    }

    sql += ` ORDER BY LOWER(nom) ASC`;

    const data = await query<{ id: string; nom: string; niveau: string | null }>(sql, params);

    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des classes',
    };
  }
}

/**
 * Récupérer toutes les classes actives de toutes les organisations
 */
export async function getAllClasses() {
  try {
    const data = await query<{ id: string; nom: string; niveau: string | null; organisation_nom: string | null }>(
      `SELECT c.id, c.nom, c.niveau, o.nom as organisation_nom
       FROM classes c
       LEFT JOIN organisations o ON o.id = c.organisation_id
       WHERE c.actif = true
       ORDER BY o.nom ASC, LOWER(c.nom) ASC`
    );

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
    // Récupérer toutes les organisations
    const organisations = await query<{ id: string; nom: string }>(
      'SELECT id, nom FROM organisations'
    );

    if (!organisations || organisations.length === 0) {
      return { success: false, error: 'Aucune organisation trouvée' };
    }

    // Déterminer l'organisation en fonction de la formule
    let organisationId: string | null = null;

    if (formule.toLowerCase().includes('arabe') && !formule.toLowerCase().includes('adulte')) {
      const orgArabe = organisations.find(o => o.nom.toLowerCase().includes('arabe'));
      organisationId = orgArabe?.id || null;
    } else {
      // Formules Coran (+ Arabe Adulte)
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
    const data = await query<{ id: string; nom: string; niveau: string | null; description: string | null }>(
      `SELECT id, nom, niveau, description
       FROM classes
       WHERE organisation_id = $1 AND actif = true
       ORDER BY LOWER(nom) ASC`,
      [organisationId]
    );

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
    await execute('UPDATE eleves SET actif = false WHERE id = $1', [eleveId]);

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
    await execute('UPDATE eleves SET actif = true WHERE id = $1', [eleveId]);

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
export async function getElevesDesactives(): Promise<ActionResult<EleveWithClasse[]>> {
  try {
    const orgId = await getCurrentUserOrganisationId();

    let sql = `
      SELECT e.*,
             CASE WHEN c.id IS NOT NULL
                  THEN json_build_object('id', c.id, 'nom', c.nom, 'niveau', c.niveau)
                  ELSE NULL
             END as classe
      FROM eleves e
      LEFT JOIN classes c ON c.id = e.classe_id
      WHERE e.actif = false
    `;
    const params: unknown[] = [];

    if (orgId !== undefined && orgId !== null) {
      params.push(orgId);
      sql += ` AND e.organisation_id = $${params.length}`;
    }

    sql += ` ORDER BY LOWER(e.nom) ASC, LOWER(e.prenom) ASC`;

    const data = await query<EleveWithClasse>(sql, params);

    return { success: true, data };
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
    const orgId = await getCurrentUserOrganisationId();

    const eleve = await queryOne<{ organisation_id: string | null; photo_url: string | null }>(
      'SELECT organisation_id, photo_url FROM eleves WHERE id = $1',
      [eleveId]
    );

    if (!eleve) {
      return { success: false, error: 'Élève introuvable' };
    }

    if (orgId && eleve.organisation_id !== orgId) {
      return { success: false, error: 'Vous ne pouvez pas supprimer un élève d\'une autre organisation' };
    }

    // Supprimer la photo de storage si elle existe
    if (eleve.photo_url) {
      try {
        await deleteFileByUrl(eleve.photo_url);
      } catch (err) {
        logger.error('Erreur lors de la suppression de la photo:', err);
      }
    }

    // Supprimer toutes les données liées (dans l'ordre pour respecter les contraintes FK)
    await execute('DELETE FROM presences WHERE eleve_id = $1', [eleveId]);
    await execute('DELETE FROM recitations_coran WHERE eleve_id = $1', [eleveId]);
    await execute('DELETE FROM deductions_points WHERE eleve_id = $1', [eleveId]);
    await execute('DELETE FROM punitions WHERE eleve_id = $1', [eleveId]);
    await execute('DELETE FROM solde_points_eleves WHERE eleve_id = $1', [eleveId]);
    await execute('DELETE FROM justifications WHERE eleve_id = $1', [eleveId]);
    await execute('DELETE FROM prises_en_charge WHERE eleve_id = $1', [eleveId]);

    // Gérer les comptes parents avant de supprimer les liaisons
    logger.log('[deleteElevePermanently] Vérification des parents liés à l\'élève:', eleveId);

    const parentLinks = await query<{ parent_account_id: string }>(
      'SELECT parent_account_id FROM parent_eleves WHERE eleve_id = $1',
      [eleveId]
    );

    if (parentLinks && parentLinks.length > 0) {
      logger.log('[deleteElevePermanently] Nombre de parents liés:', parentLinks.length);

      for (const link of parentLinks) {
        const parentAccountId = link.parent_account_id;

        const parentAccount = await queryOne<{ user_id: string; role: string; roles: string[] | null }>(
          'SELECT user_id, role, roles FROM professeur_accounts WHERE id = $1',
          [parentAccountId]
        );

        if (!parentAccount) {
          logger.error('[deleteElevePermanently] Compte parent introuvable:', parentAccountId);
          continue;
        }

        const hasAdminOrProfRole =
          parentAccount.role === 'admin' ||
          parentAccount.role === 'professeur' ||
          parentAccount.roles?.includes('admin') ||
          parentAccount.roles?.includes('professeur');

        if (hasAdminOrProfRole) {
          logger.log('[deleteElevePermanently] Parent a un rôle admin/professeur → Conservation du compte');
          await execute(
            'DELETE FROM parent_eleves WHERE parent_account_id = $1 AND eleve_id = $2',
            [parentAccountId, eleveId]
          );
          continue;
        }

        const childCount = await queryOne<{ count: string }>(
          'SELECT COUNT(*) as count FROM parent_eleves WHERE parent_account_id = $1',
          [parentAccountId]
        );

        const count = parseInt(childCount?.count || '0');
        logger.log('[deleteElevePermanently] Parent', parentAccountId, 'a', count, 'enfant(s)');

        if (count === 1) {
          logger.log('[deleteElevePermanently] Dernier enfant → Suppression du compte parent', parentAccountId);

          // Supprimer la liaison parent-élève
          await execute(
            'DELETE FROM parent_eleves WHERE parent_account_id = $1 AND eleve_id = $2',
            [parentAccountId, eleveId]
          );

          // Supprimer le compte professeur_accounts
          await execute('DELETE FROM professeur_accounts WHERE id = $1', [parentAccountId]);

          // Supprimer le compte auth (table users)
          await execute('DELETE FROM users WHERE id = $1', [parentAccount.user_id]);

          logger.log('[deleteElevePermanently] ✅ Compte parent supprimé complètement');
        } else {
          logger.log('[deleteElevePermanently] Parent a d\'autres enfants → Suppression uniquement de la liaison');
          await execute(
            'DELETE FROM parent_eleves WHERE parent_account_id = $1 AND eleve_id = $2',
            [parentAccountId, eleveId]
          );
        }
      }
    }

    // Archives élèves (si table existe)
    try {
      await execute('DELETE FROM eleves_archives WHERE eleve_id = $1', [eleveId]);
    } catch {
      // Table n'existe peut-être pas
    }

    // Enfin, supprimer l'élève lui-même
    await execute('DELETE FROM eleves WHERE id = $1', [eleveId]);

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
    const orgId = await getCurrentUserOrganisationId();

    // Construire la requête avec IN clause
    const placeholders = ids.map((_, i) => `$${i + 1}`).join(', ');
    let sql = `UPDATE eleves SET actif = false WHERE id IN (${placeholders})`;
    const params: unknown[] = [...ids];

    if (orgId) {
      params.push(orgId);
      sql += ` AND organisation_id = $${params.length}`;
    }

    await execute(sql, params);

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
    const orgId = await getCurrentUserOrganisationId();

    let sql = `UPDATE eleves SET actif = false WHERE actif = true`;
    const params: unknown[] = [];

    if (orgId) {
      params.push(orgId);
      sql += ` AND organisation_id = $${params.length}`;
    }

    sql += ` RETURNING id`;

    const data = await query<{ id: string }>(sql, params);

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
    const orgId = await getCurrentUserOrganisationId();

    const placeholders = ids.map((_, i) => `$${i + 1}`).join(', ');
    let sql = `UPDATE eleves SET actif = true WHERE id IN (${placeholders})`;
    const params: unknown[] = [...ids];

    if (orgId) {
      params.push(orgId);
      sql += ` AND organisation_id = $${params.length}`;
    }

    await execute(sql, params);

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
    const orgId = await getCurrentUserOrganisationId();

    let sql = `UPDATE eleves SET actif = true WHERE actif = false`;
    const params: unknown[] = [];

    if (orgId) {
      params.push(orgId);
      sql += ` AND organisation_id = $${params.length}`;
    }

    sql += ` RETURNING id`;

    const data = await query<{ id: string }>(sql, params);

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
    const orgId = await getCurrentUserOrganisationId();

    let sql = `SELECT id, actif, formule_inscription, classe_id, sexe, date_naissance FROM eleves`;
    const params: unknown[] = [];

    if (orgId) {
      params.push(orgId);
      sql += ` WHERE organisation_id = $${params.length}`;
    }

    const eleves = await query<{
      id: string;
      actif: boolean;
      formule_inscription: string | null;
      classe_id: string | null;
      sexe: string | null;
      date_naissance: string | null;
    }>(sql, params);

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
    // Calculer les dates des 6 derniers mois
    const today = new Date();
    const sixMonthsAgo = new Date(today.getFullYear(), today.getMonth() - 5, 1);

    const presences = await query<{ date: string; statut: string }>(
      `SELECT date, statut FROM presences
       WHERE eleve_id = $1 AND date >= $2
       ORDER BY date ASC`,
      [eleveId, sixMonthsAgo.toISOString().split('T')[0]]
    );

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

/**
 * Récupérer les élèves avec classe_id pour les formulaires devoirs
 */
export async function getElevesForDevoirs(): Promise<ActionResult<{ id: string; nom: string; prenom: string; classe_id: string | null; classe_nom: string | null }[]>> {
  try {
    const params: unknown[] = [await requireOrganisationId()];

    let sql = `SELECT e.id, e.nom, e.prenom, e.classe_id, c.nom as classe_nom
               FROM eleves e
               LEFT JOIN classes c ON c.id = e.classe_id
               WHERE e.actif = true AND e.organisation_id = $1`;

    // Un professeur ne peut cibler que les eleves des classes qui lui sont affectees
    const classeIds = await getClasseIdsDuProfesseur();
    if (classeIds !== null) {
      if (classeIds.length === 0) {
        return { success: true, data: [] };
      }
      params.push(classeIds);
      sql += ` AND e.classe_id = ANY($${params.length}::uuid[])`;
    }

    sql += ` ORDER BY LOWER(e.nom) ASC`;

    const data = await query<{ id: string; nom: string; prenom: string; classe_id: string | null; classe_nom: string | null }>(sql, params);

    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des élèves',
    };
  }
}

/**
 * Récupérer les données complètes pour générer le PDF bilan d'un élève
 */
export async function getDataForPdfExport(eleveId: string, classeId: string | null): Promise<ActionResult<{
  solde: { points_actuels: number; total_deduit: number } | null;
  deductions: Array<{ motif: string; points_deduits: number; date_deduction: string; remarque: string | null }>;
  punitions: Array<{ type_punition: string; description: string | null; statut: string; seuil_atteint: number | null; date_punition: string }>;
  recitations: Array<{ sourate_debut_nom: string; sourate_debut_numero: number; verset_debut: number; verset_fin: number; note: number; date_recitation: string }>;
  evaluations: Array<{ date_evaluation: string; appreciation: string | null; commentaire: string | null }>;
  devoirs: Array<{ titre: string; description: string | null; note: number | null; deadline: string | null }>;
  professeurNom: string | null;
  organisationNom: string | null;
  justifications: Array<{ motif: string; statut: string; date_demande: string }>;
}>> {
  try {
    // Solde points
    const solde = await queryOne<{ points_actuels: number; total_deduit: number }>(
      'SELECT points_actuels, total_deduit FROM solde_points_eleves WHERE eleve_id = $1',
      [eleveId]
    );

    // Déductions
    const deductions = await query<{ motif: string; points_deduits: number; date_deduction: string; remarque: string | null }>(
      `SELECT motif, points_deduits, date_deduction, remarque FROM deductions_points
       WHERE eleve_id = $1 ORDER BY date_deduction DESC LIMIT 10`,
      [eleveId]
    );

    // Punitions
    const punitions = await query<{ type_punition: string; description: string | null; statut: string; seuil_atteint: number | null; date_punition: string }>(
      `SELECT type_punition, description, statut, seuil_atteint, date_punition FROM punitions
       WHERE eleve_id = $1 ORDER BY date_punition DESC LIMIT 10`,
      [eleveId]
    );

    // Récitations
    const recitations = await query<{ sourate_debut_nom: string; sourate_debut_numero: number; verset_debut: number; verset_fin: number; note: number; date_recitation: string }>(
      `SELECT sourate_debut_nom, sourate_debut_numero, verset_debut, verset_fin, note, date_recitation
       FROM recitations_coran WHERE eleve_id = $1 ORDER BY date_recitation DESC LIMIT 20`,
      [eleveId]
    );

    // Évaluations arabe
    const evaluations = await query<{ date_evaluation: string; appreciation: string | null; commentaire: string | null }>(
      `SELECT date_evaluation, appreciation, commentaire FROM evaluations_arabe
       WHERE eleve_id = $1 ORDER BY date_evaluation DESC LIMIT 10`,
      [eleveId]
    );

    // Devoirs
    let devoirs: Array<{ titre: string; description: string | null; note: number | null; deadline: string | null }> = [];
    if (classeId) {
      devoirs = await query<{ titre: string; description: string | null; note: number | null; deadline: string | null }>(
        `SELECT titre, description, note, deadline FROM devoirs
         WHERE eleve_id = $1 OR classe_id = $2
         ORDER BY created_at DESC LIMIT 10`,
        [eleveId, classeId]
      );
    } else {
      devoirs = await query<{ titre: string; description: string | null; note: number | null; deadline: string | null }>(
        `SELECT titre, description, note, deadline FROM devoirs
         WHERE eleve_id = $1
         ORDER BY created_at DESC LIMIT 10`,
        [eleveId]
      );
    }

    // Professeur de la classe
    let professeurNom: string | null = null;
    if (classeId) {
      const affectation = await queryOne<{ prenom: string; nom: string }>(
        `SELECT p.prenom, p.nom FROM affectations_profs_classes apc
         JOIN professeurs p ON p.id = apc.professeur_id
         WHERE apc.classe_id = $1 AND apc.actif = true
         LIMIT 1`,
        [classeId]
      );
      if (affectation) {
        professeurNom = `${affectation.prenom} ${affectation.nom}`;
      }
    }

    // Organisation
    const eleveOrg = await queryOne<{ organisation_id: string | null }>(
      'SELECT organisation_id FROM eleves WHERE id = $1',
      [eleveId]
    );
    let organisationNom: string | null = null;
    if (eleveOrg?.organisation_id) {
      const org = await queryOne<{ nom: string }>(
        'SELECT nom FROM organisations WHERE id = $1',
        [eleveOrg.organisation_id]
      );
      organisationNom = org?.nom || null;
    }

    // Justifications validées
    const justifications = await query<{ motif: string; statut: string; date_demande: string }>(
      `SELECT motif, statut, date_demande FROM justifications
       WHERE eleve_id = $1 AND statut = 'valide'
       ORDER BY date_demande DESC LIMIT 5`,
      [eleveId]
    );

    return {
      success: true,
      data: {
        solde,
        deductions,
        punitions,
        recitations,
        evaluations,
        devoirs,
        professeurNom,
        organisationNom,
        justifications,
      },
    };
  } catch (error) {
    logger.error('Erreur getDataForPdfExport:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des données PDF',
    };
  }
}

/**
 * Mettre à jour l'autorisation de sortie d'un élève
 */
export async function updateAutorisationSortie(
  eleveId: string,
  autorisationSortie: boolean
): Promise<ActionResult> {
  try {
    const orgId = await getCurrentUserOrganisationId();

    // Vérifier que l'élève existe et appartient à l'organisation
    let checkSql = `SELECT id FROM eleves WHERE id = $1`;
    const checkParams: unknown[] = [eleveId];

    if (orgId) {
      checkParams.push(orgId);
      checkSql += ` AND organisation_id = $${checkParams.length}`;
    }

    const eleve = await queryOne<{ id: string }>(checkSql, checkParams);

    if (!eleve) {
      return { success: false, error: 'Élève introuvable' };
    }

    await execute(
      'UPDATE eleves SET autorisation_sortie = $1 WHERE id = $2',
      [autorisationSortie, eleveId]
    );

    revalidatePath(`/admin/eleves/${eleveId}`);

    return { success: true, message: 'Autorisation de sortie mise à jour' };
  } catch (error) {
    logger.error('Erreur updateAutorisationSortie:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la mise à jour',
    };
  }
}
