'use server';

import { auth } from '@/lib/auth/auth';
import { query, queryOne, execute } from '@/lib/db';
import { revalidatePath } from 'next/cache';
import type { DevoirFormData, MarquerDevoirsVusData, ValiderDevoirData } from '@/lib/validations/devoir';
import { devoirSchema, marquerDevoirsVusSchema, validerDevoirSchema, DEVOIR_STATUTS } from '@/lib/validations/devoir';
import { getParentSubscriptionsForEleve } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
import { logger } from '@/lib/utils/logger';
import { requireOrganisationId } from '@/lib/helpers/organisation';
import { getClasseIdsDuProfesseur } from '@/lib/helpers/auth-professeur';

type ActionResult<T = unknown> = {
  success: boolean;
  error?: string;
  data?: T;
};

/**
 * Récupère le compte professeur/admin de l'utilisateur connecté
 */
async function getCurrentUserAccount() {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: 'Non authentifié' };
  }

  const account = await queryOne<{
    id: string;
    organisation_id: string | null;
    role: string;
    active_role: string | null;
  }>(
    'SELECT id, organisation_id, role, active_role FROM professeur_accounts WHERE user_id = $1',
    [session.user.id]
  );

  if (!account) {
    return { error: 'Compte introuvable' };
  }

  return { user: { id: session.user.id }, account };
}

/**
 * Créer un nouveau devoir
 */
export async function createDevoir(data: DevoirFormData): Promise<ActionResult> {
  try {
    // Validation
    const validated = devoirSchema.parse(data);

    // Auth
    const { user, account, error: authError } = await getCurrentUserAccount();
    if (authError) {
      return { success: false, error: authError };
    }

    // Vérifier que l'utilisateur est admin ou prof
    const userRole = account!.active_role || account!.role;
    if (!['admin', 'professeur'].includes(userRole)) {
      return { success: false, error: 'Accès non autorisé' };
    }

    // Déterminer l'assignation
    const eleveId = validated.assignation_type === 'eleve' ? validated.eleve_id : null;
    const classeId = validated.assignation_type === 'classe' ? validated.classe_id : null;

    // Insérer
    const devoir = await queryOne<{ id: string }>(
      `INSERT INTO devoirs (titre, description, note, deadline, created_by, organisation_id, eleve_id, classe_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        validated.titre,
        validated.description || null,
        validated.note || null,
        validated.deadline || null,
        user!.id,
        account!.organisation_id,
        eleveId,
        classeId,
      ]
    );

    if (!devoir) {
      return { success: false, error: 'Erreur lors de la création du devoir' };
    }

    // Envoyer notification push aux parents des eleves concernes
    try {
      const eleves = classeId
        ? await query<{ id: string; nom: string; prenom: string }>(
            'SELECT id, nom, prenom FROM eleves WHERE classe_id = $1 AND actif = true',
            [classeId]
          )
        : await query<{ id: string; nom: string; prenom: string }>(
            'SELECT id, nom, prenom FROM eleves WHERE id = $1',
            [eleveId]
          );

      logger.log(`📤 [createDevoir] ${eleves.length} élève(s) concerné(s)`);

      for (const eleve of eleves) {
        const eleveNom = `${eleve.prenom} ${eleve.nom}`;
        const subscriptions = await getParentSubscriptionsForEleve(eleve.id);

        // Appel meme sans appareil abonne : trace l'accuse de lecture
        await sendPushToSubscriptions(subscriptions, {
          title: eleveNom,
          body: `Nouveau devoir : ${validated.titre}`,
          icon: '/icon-192x192.png',
          data: {
            type: 'devoir',
            eleveId: eleve.id,
            url: '/parent/devoirs',
            refId: devoir.id,
          },
        }).catch((error) => {
          logger.error(`❌ [createDevoir] Erreur envoi notification pour ${eleveNom}:`, error);
        });
      }
    } catch (error) {
      logger.error('❌ [createDevoir] Erreur envoi notifications:', error);
      // Ne pas bloquer la création du devoir si les notifications échouent
    }

    revalidatePath('/admin/devoirs');
    revalidatePath('/prof/devoirs');
    revalidatePath('/parent/devoirs');

    return { success: true, data: devoir };
  } catch (error: unknown) {
    logger.error('Erreur createDevoir:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Erreur inconnue' };
  }
}

/**
 * Mettre à jour un devoir existant
 */
export async function updateDevoir(
  devoirId: string,
  data: Partial<DevoirFormData>
): Promise<ActionResult> {
  try {
    // Auth
    const { user, account, error: authError } = await getCurrentUserAccount();
    if (authError) {
      return { success: false, error: authError };
    }

    // Vérifier que le devoir existe et appartient à l'utilisateur (ou admin)
    const existingDevoir = await queryOne<{ created_by: string }>(
      'SELECT created_by FROM devoirs WHERE id = $1',
      [devoirId]
    );

    if (!existingDevoir) {
      return { success: false, error: 'Devoir introuvable' };
    }

    const userRole = account!.active_role || account!.role;
    const isAdmin = userRole === 'admin';
    const isOwner = existingDevoir.created_by === user!.id;

    if (!isAdmin && !isOwner) {
      return { success: false, error: 'Accès non autorisé' };
    }

    // Construire la requête de mise à jour dynamiquement
    const updates: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (data.titre !== undefined) {
      updates.push(`titre = $${paramIndex++}`);
      values.push(data.titre);
    }
    if (data.description !== undefined) {
      updates.push(`description = $${paramIndex++}`);
      values.push(data.description || null);
    }
    if (data.note !== undefined) {
      updates.push(`note = $${paramIndex++}`);
      values.push(data.note || null);
    }
    if (data.deadline !== undefined) {
      updates.push(`deadline = $${paramIndex++}`);
      values.push(data.deadline || null);
    }

    // Assignation
    if (data.assignation_type) {
      if (data.assignation_type === 'eleve') {
        updates.push(`eleve_id = $${paramIndex++}`);
        values.push(data.eleve_id);
        updates.push(`classe_id = $${paramIndex++}`);
        values.push(null);
      } else {
        updates.push(`classe_id = $${paramIndex++}`);
        values.push(data.classe_id);
        updates.push(`eleve_id = $${paramIndex++}`);
        values.push(null);
      }
    }

    if (updates.length === 0) {
      return { success: true }; // Rien à mettre à jour
    }

    values.push(devoirId);
    await execute(
      `UPDATE devoirs SET ${updates.join(', ')} WHERE id = $${paramIndex}`,
      values
    );

    revalidatePath('/admin/devoirs');
    revalidatePath('/prof/devoirs');
    revalidatePath('/parent/devoirs');

    return { success: true };
  } catch (error: unknown) {
    logger.error('Erreur updateDevoir:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Erreur inconnue' };
  }
}

/**
 * Supprimer un devoir
 */
export async function deleteDevoir(devoirId: string): Promise<ActionResult> {
  try {
    // Auth
    const { user, account, error: authError } = await getCurrentUserAccount();
    if (authError) {
      return { success: false, error: authError };
    }

    // Vérifier que le devoir existe
    const existingDevoir = await queryOne<{ created_by: string }>(
      'SELECT created_by FROM devoirs WHERE id = $1',
      [devoirId]
    );

    if (!existingDevoir) {
      return { success: false, error: 'Devoir introuvable' };
    }

    const userRole = account!.active_role || account!.role;
    const isAdmin = userRole === 'admin';
    const isOwner = existingDevoir.created_by === user!.id;

    if (!isAdmin && !isOwner) {
      return { success: false, error: 'Accès non autorisé' };
    }

    // Supprimer
    await execute('DELETE FROM devoirs WHERE id = $1', [devoirId]);

    revalidatePath('/admin/devoirs');
    revalidatePath('/prof/devoirs');
    revalidatePath('/parent/devoirs');

    return { success: true };
  } catch (error: unknown) {
    logger.error('Erreur deleteDevoir:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Erreur inconnue' };
  }
}

type DevoirWithRelations = {
  id: string;
  titre: string;
  description: string | null;
  eleve_id: string | null;
  classe_id: string | null;
  date_limite: string | null;
  statut: string;
  created_at: string;
  updated_at: string;
  eleve: { id: string; nom: string; prenom: string } | null;
  classe: { id: string; nom: string } | null;
  // Accuse de lecture, compte par eleve (un parent au moins a vu)
  nb_eleves_notifies: number;
  nb_eleves_vus: number;
};

/**
 * Récupérer tous les devoirs (admin: tous, prof: seulement les siens)
 */
export async function getDevoirs(): Promise<ActionResult<DevoirWithRelations[]>> {
  try {
    const { error: authError } = await getCurrentUserAccount();
    if (authError) {
      return { success: false, error: authError };
    }

    const params: unknown[] = [await requireOrganisationId()];

    let sql = `SELECT d.*,
              CASE WHEN e.id IS NOT NULL
                   THEN json_build_object(
                     'id', e.id, 'nom', e.nom, 'prenom', e.prenom,
                     'classe', CASE WHEN ec.id IS NOT NULL THEN json_build_object('id', ec.id, 'nom', ec.nom) ELSE NULL END
                   )
                   ELSE NULL
              END as eleve,
              CASE WHEN c.id IS NOT NULL
                   THEN json_build_object('id', c.id, 'nom', c.nom)
                   ELSE NULL
              END as classe,
              (SELECT COUNT(*) FROM devoirs_validations dval WHERE dval.devoir_id = d.id) as nb_valides,
              (SELECT COUNT(DISTINCT n.eleve_id)::int FROM notifications_envoyees n
               WHERE n.ref_id = d.id) as nb_eleves_notifies,
              (SELECT COUNT(DISTINCT n.eleve_id)::int FROM notifications_envoyees n
               WHERE n.ref_id = d.id AND n.clique_at IS NOT NULL) as nb_eleves_vus
       FROM devoirs d
       LEFT JOIN eleves e ON e.id = d.eleve_id
       LEFT JOIN classes ec ON ec.id = e.classe_id
       LEFT JOIN classes c ON c.id = d.classe_id
       WHERE d.organisation_id = $1`;

    // Un professeur ne voit que les devoirs de ses classes (et ceux de leurs eleves)
    const classeIds = await getClasseIdsDuProfesseur();
    if (classeIds !== null) {
      if (classeIds.length === 0) {
        return { success: true, data: [] };
      }
      params.push(classeIds);
      sql += ` AND (d.classe_id = ANY($${params.length}::uuid[]) OR e.classe_id = ANY($${params.length}::uuid[]))`;
    }

    sql += ` ORDER BY d.created_at DESC`;

    const devoirs = await query<DevoirWithRelations>(sql, params);

    return { success: true, data: devoirs };
  } catch (error: unknown) {
    logger.error('Erreur getDevoirs:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Erreur inconnue' };
  }
}

/**
 * Récupérer les devoirs pour un parent (devoirs de ses enfants)
 */
export async function getDevoirsForParent(): Promise<ActionResult<any[]>> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: 'Non authentifié' };
    }

    const parentAccount = await queryOne<{ id: string }>(
      `SELECT id FROM professeur_accounts
       WHERE user_id = $1
       AND (role = 'parent' OR active_role = 'parent' OR 'parent' = ANY(roles))`,
      [session.user.id]
    );

    if (!parentAccount) {
      return { success: false, error: 'Compte parent introuvable' };
    }

    // Enfants rattaches au parent : un devoir ne le concerne que via l'un d'eux
    const enfants = await query<{ eleve_id: string; classe_id: string | null }>(
      `SELECT pe.eleve_id, e.classe_id
       FROM parent_eleves pe
       JOIN eleves e ON e.id = pe.eleve_id
       WHERE pe.parent_account_id = $1 AND pe.actif = true`,
      [parentAccount.id]
    );

    if (enfants.length === 0) {
      return { success: true, data: [] };
    }

    const eleveIds = enfants.map((e) => e.eleve_id);
    const classeIds = [...new Set(enfants.map((e) => e.classe_id).filter((c): c is string => !!c))];

    // Récupérer les devoirs avec relations et statut "vu"
    const devoirs = await query<any>(
      `SELECT d.*,
              CASE WHEN e.id IS NOT NULL
                   THEN json_build_object(
                     'id', e.id,
                     'nom', e.nom,
                     'prenom', e.prenom,
                     'classe_id', e.classe_id,
                     'classe', CASE WHEN ec.id IS NOT NULL THEN json_build_object('id', ec.id, 'nom', ec.nom) ELSE NULL END
                   )
                   ELSE NULL
              END as eleve,
              CASE WHEN c.id IS NOT NULL
                   THEN json_build_object('id', c.id, 'nom', c.nom)
                   ELSE NULL
              END as classe,
              COALESCE(
                (SELECT json_agg(json_build_object('id', dv.id, 'vu_at', dv.vu_at, 'eleve_id', dv.eleve_id))
                 FROM devoirs_vus dv WHERE dv.devoir_id = d.id),
                '[]'::json
              ) as devoirs_vus,
              COALESCE(
                (SELECT json_agg(json_build_object('eleve_id', dval.eleve_id, 'statut', dval.statut, 'commentaire', dval.commentaire, 'valide_at', dval.valide_at))
                 FROM devoirs_validations dval WHERE dval.devoir_id = d.id),
                '[]'::json
              ) as devoirs_validations
       FROM devoirs d
       LEFT JOIN eleves e ON e.id = d.eleve_id
       LEFT JOIN classes ec ON ec.id = e.classe_id
       LEFT JOIN classes c ON c.id = d.classe_id
       WHERE (
         d.eleve_id = ANY($1::uuid[])
         OR (d.classe_id IS NOT NULL AND d.classe_id = ANY($2::uuid[]))
       )
       ORDER BY d.created_at DESC`,
      [eleveIds, classeIds]
    );

    return { success: true, data: devoirs };
  } catch (error: unknown) {
    logger.error('Erreur getDevoirsForParent:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Erreur inconnue' };
  }
}

/**
 * Marquer des devoirs comme vus par un parent : appele des que le parent
 * affiche les devoirs (accueil ou onglet Devoirs), sans action de sa part.
 */
export async function marquerDevoirsVus(data: MarquerDevoirsVusData): Promise<ActionResult> {
  try {
    const validated = marquerDevoirsVusSchema.parse(data);

    if (validated.length === 0) {
      return { success: true };
    }

    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: 'Non authentifié' };
    }

    // Récupérer le compte parent (peut avoir 'parent' comme rôle principal, actif, ou dans le tableau roles)
    const parentAccount = await queryOne<{ id: string }>(
      `SELECT id FROM professeur_accounts
       WHERE user_id = $1
       AND (role = 'parent' OR active_role = 'parent' OR 'parent' = ANY(roles))`,
      [session.user.id]
    );

    if (!parentAccount) {
      return { success: false, error: 'Compte parent introuvable' };
    }

    // Ne garder que les eleves reellement rattaches au parent
    const eleveIds = [...new Set(validated.map((v) => v.eleve_id))];
    const enfants = await query<{ eleve_id: string }>(
      `SELECT eleve_id FROM parent_eleves
       WHERE parent_account_id = $1 AND eleve_id = ANY($2::uuid[])`,
      [parentAccount.id, eleveIds]
    );

    const eleveIdsAutorises = new Set(enfants.map((e) => e.eleve_id));
    const aInserer = validated.filter((v) => eleveIdsAutorises.has(v.eleve_id));

    if (aInserer.length === 0) {
      return { success: false, error: 'Vous n\'êtes pas autorisé à voir ces devoirs' };
    }

    // Insérer ou ignorer les devoirs déjà vus (upsert)
    await execute(
      `INSERT INTO devoirs_vus (devoir_id, eleve_id, parent_user_id)
       SELECT devoir_id, eleve_id, $3
       FROM UNNEST($1::uuid[], $2::uuid[]) AS t(devoir_id, eleve_id)
       ON CONFLICT (devoir_id, eleve_id, parent_user_id) DO NOTHING`,
      [aInserer.map((v) => v.devoir_id), aInserer.map((v) => v.eleve_id), session.user.id]
    );

    revalidatePath('/parent/devoirs');
    revalidatePath('/parent/dashboard');

    return { success: true };
  } catch (error: unknown) {
    logger.error('Erreur marquerDevoirsVus:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Erreur inconnue' };
  }
}

/**
 * Vérifier que l'utilisateur (admin/prof) a accès à ce devoir.
 * Un professeur est limité aux devoirs de ses classes.
 */
async function getDevoirAutorise(devoirId: string) {
  const { user, account, error: authError } = await getCurrentUserAccount();
  if (authError) {
    return { error: authError };
  }

  const userRole = account!.active_role || account!.role;
  if (!['admin', 'professeur'].includes(userRole)) {
    return { error: 'Accès non autorisé' };
  }

  const devoir = await queryOne<{
    id: string;
    classe_id: string | null;
    eleve_id: string | null;
    eleve_classe_id: string | null;
  }>(
    `SELECT d.id, d.classe_id, d.eleve_id, e.classe_id as eleve_classe_id
     FROM devoirs d
     LEFT JOIN eleves e ON e.id = d.eleve_id
     WHERE d.id = $1 AND d.organisation_id = $2`,
    [devoirId, await requireOrganisationId()]
  );

  if (!devoir) {
    return { error: 'Devoir non trouvé' };
  }

  const classeIds = await getClasseIdsDuProfesseur();
  if (classeIds !== null) {
    const classeDuDevoir = devoir.classe_id || devoir.eleve_classe_id;
    if (!classeDuDevoir || !classeIds.includes(classeDuDevoir)) {
      return { error: 'Accès non autorisé' };
    }
  }

  return { userId: user!.id, devoir };
}

/**
 * Valider un devoir pour un élève (prof/admin)
 */
export async function validerDevoirEleve(data: ValiderDevoirData): Promise<ActionResult> {
  try {
    const validated = validerDevoirSchema.parse(data);

    const { userId, devoir, error: accesError } = await getDevoirAutorise(validated.devoir_id);
    if (accesError) {
      return { success: false, error: accesError };
    }

    // L'élève doit bien être concerné par ce devoir
    const eleve = await queryOne<{ classe_id: string | null }>(
      'SELECT classe_id FROM eleves WHERE id = $1',
      [validated.eleve_id]
    );

    const eleveConcerne = devoir!.eleve_id
      ? devoir!.eleve_id === validated.eleve_id
      : !!eleve && eleve.classe_id === devoir!.classe_id;

    if (!eleveConcerne) {
      return { success: false, error: 'Cet élève n\'est pas concerné par ce devoir' };
    }

    await execute(
      `INSERT INTO devoirs_validations (devoir_id, eleve_id, statut, commentaire, valide_par)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (devoir_id, eleve_id)
       DO UPDATE SET statut = EXCLUDED.statut,
                     commentaire = EXCLUDED.commentaire,
                     valide_par = EXCLUDED.valide_par,
                     valide_at = now()`,
      [validated.devoir_id, validated.eleve_id, validated.statut, validated.commentaire || null, userId]
    );

    // Prévenir les parents du résultat
    try {
      const infos = await queryOne<{ titre: string; nom: string; prenom: string }>(
        `SELECT d.titre, e.nom, e.prenom
         FROM devoirs d, eleves e
         WHERE d.id = $1 AND e.id = $2`,
        [validated.devoir_id, validated.eleve_id]
      );

      const subscriptions = await getParentSubscriptionsForEleve(validated.eleve_id);

      // Appel meme sans appareil abonne : trace l'accuse de lecture
      if (infos) {
        await sendPushToSubscriptions(subscriptions, {
          title: `${infos.prenom} ${infos.nom}`,
          body: `Devoir « ${infos.titre} » : ${DEVOIR_STATUTS[validated.statut]}`,
          icon: '/icon-192x192.png',
          data: {
            type: 'devoir',
            eleveId: validated.eleve_id,
            url: '/parent/devoirs',
            refId: validated.devoir_id,
          },
        }).catch((error) => {
          logger.error('❌ [validerDevoirEleve] Erreur envoi notification:', error);
        });
      }
    } catch (error) {
      logger.error('❌ [validerDevoirEleve] Erreur envoi notifications:', error);
      // Ne pas bloquer la validation si les notifications échouent
    }

    revalidatePath('/admin/devoirs');
    revalidatePath('/prof/devoirs');
    revalidatePath('/parent/devoirs');

    return { success: true };
  } catch (error: unknown) {
    logger.error('Erreur validerDevoirEleve:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Erreur inconnue' };
  }
}

/**
 * Supprimer la validation d'un devoir pour un élève (prof/admin)
 */
export async function supprimerValidationDevoir(
  devoirId: string,
  eleveId: string
): Promise<ActionResult> {
  try {
    const { error: accesError } = await getDevoirAutorise(devoirId);
    if (accesError) {
      return { success: false, error: accesError };
    }

    await execute(
      'DELETE FROM devoirs_validations WHERE devoir_id = $1 AND eleve_id = $2',
      [devoirId, eleveId]
    );

    revalidatePath('/admin/devoirs');
    revalidatePath('/prof/devoirs');
    revalidatePath('/parent/devoirs');

    return { success: true };
  } catch (error: unknown) {
    logger.error('Erreur supprimerValidationDevoir:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Erreur inconnue' };
  }
}

/**
 * Récupérer les statuts "vu" pour un devoir (admin/prof)
 */
export async function getDevoirStatutsVus(devoirId: string): Promise<ActionResult> {
  try {
    const { error: accesError } = await getDevoirAutorise(devoirId);
    if (accesError) {
      return { success: false, error: accesError };
    }

    // Récupérer le devoir avec ses vus
    const devoir = await queryOne<{
      id: string;
      classe_id: string | null;
      eleve_id: string | null;
      devoirs_vus: unknown[];
      eleve: { id: string; nom: string; prenom: string } | null;
      classe: { id: string; nom: string } | null;
    }>(
      `SELECT d.*,
              COALESCE(
                (SELECT json_agg(json_build_object('id', dv.id, 'vu_at', dv.vu_at, 'eleve_id', dv.eleve_id, 'parent_user_id', dv.parent_user_id))
                 FROM devoirs_vus dv WHERE dv.devoir_id = d.id),
                '[]'::json
              ) as devoirs_vus,
              COALESCE(
                (SELECT json_agg(json_build_object('eleve_id', dval.eleve_id, 'statut', dval.statut, 'commentaire', dval.commentaire, 'valide_at', dval.valide_at))
                 FROM devoirs_validations dval WHERE dval.devoir_id = d.id),
                '[]'::json
              ) as devoirs_validations,
              CASE WHEN e.id IS NOT NULL
                   THEN json_build_object('id', e.id, 'nom', e.nom, 'prenom', e.prenom)
                   ELSE NULL
              END as eleve,
              CASE WHEN c.id IS NOT NULL
                   THEN json_build_object('id', c.id, 'nom', c.nom)
                   ELSE NULL
              END as classe
       FROM devoirs d
       LEFT JOIN eleves e ON e.id = d.eleve_id
       LEFT JOIN classes c ON c.id = d.classe_id
       WHERE d.id = $1`,
      [devoirId]
    );

    if (!devoir) {
      return { success: false, error: 'Devoir non trouvé' };
    }

    // Si devoir de classe, récupérer tous les élèves
    let eleves: { id: string; nom: string; prenom: string }[] = [];
    if (devoir.classe_id) {
      eleves = await query<{ id: string; nom: string; prenom: string }>(
        'SELECT id, nom, prenom FROM eleves WHERE classe_id = $1 AND actif = true',
        [devoir.classe_id]
      );
    } else if (devoir.eleve_id && devoir.eleve) {
      eleves = [devoir.eleve];
    }

    return { success: true, data: { devoir, eleves } };
  } catch (error: unknown) {
    logger.error('Erreur getDevoirStatutsVus:', error);
    return { success: false, error: error instanceof Error ? error.message : 'Erreur inconnue' };
  }
}

/**
 * Supprimer tous les devoirs (pour admin uniquement)
 */
export async function supprimerTousDevoirs(): Promise<ActionResult<{ count: number }>> {
  try {
    const { account, error: authError } = await getCurrentUserAccount();
    if (authError) {
      return { success: false, error: authError };
    }

    const userRole = account!.active_role || account!.role;
    if (userRole !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const organisationId = account!.organisation_id;
    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    // Compter les devoirs à supprimer
    const countResult = await queryOne<{ count: number }>(
      `SELECT COUNT(*) as count FROM devoirs WHERE organisation_id = $1`,
      [organisationId]
    );

    // Supprimer tous les devoirs de l'organisation
    await execute(
      `DELETE FROM devoirs WHERE organisation_id = $1`,
      [organisationId]
    );

    revalidatePath('/admin/devoirs');
    revalidatePath('/prof/devoirs');
    revalidatePath('/parent/devoirs');

    return {
      success: true,
      data: { count: Number(countResult?.count) || 0 },
    };
  } catch (error) {
    logger.error('Erreur supprimerTousDevoirs:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression',
    };
  }
}
