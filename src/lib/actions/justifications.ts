'use server';

import { revalidatePath } from 'next/cache';
import { query, queryOne, execute } from '@/lib/db';
import { getCurrentAccount, getCurrentUserRole, getCurrentUserOrganisationId } from '@/lib/auth/actions';
import { requireOrganisationId, getCurrentUserOrganisationType } from '@/lib/helpers/organisation';
import type { Tables } from '@/types/database.types';
import { getParentSubscriptionsForEleve, getAdminSubscriptionsForOrganisation, getProfSubscriptionsForClasse } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
import { logger } from '@/lib/utils/logger';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

type Justification = Tables<'justifications'>;

export type HistoriqueJustification = {
  motif: string;
  date_demande: string | null;
  raison_refus: string | null;
  date_refus: string | null;
  valideur_id: string | null;
}[];

// =====================================================
// Types étendus avec relations
// =====================================================

type JustificationAvecDetails = {
  id: string;
  presence_id: string;
  parent_account_id: string;
  eleve_id: string;
  motif: string;
  pieces_jointes: any;
  statut: string | null;
  date_demande: string | null;
  date_traitement: string | null;
  valideur_id: string | null;
  note_valideur: string | null;
  raison_refus: string | null;
  created_at: string;
  updated_at: string;
  historique: HistoriqueJustification;
  cloturee: boolean;
  date_cloture: string | null;
  presence: {
    id: string;
    date: string;
    statut: string;
    classe_id: string;
    classe: { nom: string } | null;
  } | null;
  eleve: {
    prenom: string;
    nom: string;
    classe_id: string | null;
    nom_tuteur?: string;
    prenom_tuteur?: string;
    telephone_tuteur?: string;
  } | null;
  valideur: {
    nom: string | null;
    prenom: string | null;
    role: string | null;
  } | null;  parent?: {
    nom: string | null;
    prenom: string | null;
    role: string | null;
  } | null;
};

// =====================================================
// RÉCUPÉRATION JUSTIFICATIONS (Admin/Prof)
// =====================================================

/**
 * Récupère toutes les justifications avec filtres
 * Accessible par admin et professeur uniquement
 */
export async function getToutesJustifications(
  filters?: {
    statut?: 'en_attente' | 'valide' | 'refuse' | 'tous';
    eleveId?: string;
  }
): Promise<ActionResult<JustificationAvecDetails[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin' && role !== 'professeur') {
      return { success: false, error: 'Accès réservé aux administrateurs et professeurs' };
    }

    // Récupérer l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId();

    let sql = `
      SELECT
        j.id, j.presence_id, j.parent_account_id, j.eleve_id, j.motif,
        j.pieces_jointes, j.statut, j.date_demande, j.date_traitement,
        j.valideur_id, j.note_valideur, j.raison_refus, j.created_at, j.updated_at,
        j.historique, j.cloturee, j.date_cloture,
        json_build_object(
          'id', p.id,
          'date', p.date,
          'statut', p.statut,
          'classe_id', p.classe_id,
          'classe', CASE WHEN c.id IS NOT NULL THEN json_build_object('nom', c.nom) ELSE NULL END
        ) as presence,
        json_build_object(
          'prenom', e.prenom,
          'nom', e.nom,
          'classe_id', e.classe_id,
          'nom_tuteur', e.nom_tuteur,
          'prenom_tuteur', e.prenom_tuteur,
          'telephone_tuteur', e.telephone_tuteur
        ) as eleve,
        CASE WHEN va.id IS NOT NULL
             THEN json_build_object('nom', va.nom, 'prenom', va.prenom, 'role', va.role)
             ELSE NULL
        END as valideur,
        CASE WHEN sa.id IS NOT NULL
             THEN json_build_object('nom', sa.nom, 'prenom', sa.prenom, 'role', sa.role)
             ELSE NULL
        END as parent
      FROM justifications j
      LEFT JOIN presences p ON p.id = j.presence_id
      LEFT JOIN classes c ON c.id = p.classe_id
      LEFT JOIN eleves e ON e.id = j.eleve_id
      LEFT JOIN professeur_accounts va ON va.id = j.valideur_id
      LEFT JOIN professeur_accounts sa ON sa.id = j.parent_account_id
      WHERE 1=1
    `;

    const params: any[] = [];
    let paramIndex = 1;

    // Filtrer par organisation
    if (orgId) {
      sql += ` AND j.organisation_id = $${paramIndex}`;
      params.push(orgId);
      paramIndex++;
    }

    // Appliquer filtres
    if (filters?.statut && filters.statut !== 'tous') {
      sql += ` AND j.statut = $${paramIndex}`;
      params.push(filters.statut);
      paramIndex++;
    }

    if (filters?.eleveId) {
      sql += ` AND j.eleve_id = $${paramIndex}`;
      params.push(filters.eleveId);
      paramIndex++;
    }

    sql += ' ORDER BY j.date_demande DESC';

    const data = await query<JustificationAvecDetails>(sql, params);

    return {
      success: true,
      data: data || [],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des justifications',
    };
  }
}

/**
 * Récupère les justifications des classes du professeur connecté (filière Coran).
 * La décision finale lui appartient : il ne voit que ses propres classes.
 */
export async function getJustificationsProf(
  filters?: { statut?: 'en_attente' | 'valide' | 'refuse' | 'tous' }
): Promise<ActionResult<JustificationAvecDetails[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'professeur') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    const organisationType = await getCurrentUserOrganisationType();
    if (organisationType !== 'coran') {
      return { success: false, error: 'La validation des justifications est réservée à l\'administration' };
    }

    const account = await getCurrentAccount();
    if (!account?.professeur_id) {
      return { success: false, error: 'Aucun professeur associé à ce compte' };
    }

    let sql = `
      SELECT
        j.id, j.presence_id, j.parent_account_id, j.eleve_id, j.motif,
        j.pieces_jointes, j.statut, j.date_demande, j.date_traitement,
        j.valideur_id, j.note_valideur, j.raison_refus, j.created_at, j.updated_at,
        j.historique, j.cloturee, j.date_cloture,
        json_build_object(
          'id', p.id,
          'date', p.date,
          'statut', p.statut,
          'classe_id', p.classe_id,
          'classe', CASE WHEN c.id IS NOT NULL THEN json_build_object('nom', c.nom) ELSE NULL END
        ) as presence,
        json_build_object(
          'prenom', e.prenom,
          'nom', e.nom,
          'classe_id', e.classe_id,
          'nom_tuteur', e.nom_tuteur,
          'prenom_tuteur', e.prenom_tuteur,
          'telephone_tuteur', e.telephone_tuteur
        ) as eleve,
        CASE WHEN va.id IS NOT NULL
             THEN json_build_object('nom', va.nom, 'prenom', va.prenom, 'role', va.role)
             ELSE NULL
        END as valideur
      FROM justifications j
      JOIN presences p ON p.id = j.presence_id
      JOIN affectations_profs_classes a
        ON a.classe_id = p.classe_id AND a.actif = true AND a.date_fin IS NULL
      LEFT JOIN classes c ON c.id = p.classe_id
      LEFT JOIN eleves e ON e.id = j.eleve_id
      LEFT JOIN professeur_accounts va ON va.id = j.valideur_id
      WHERE a.professeur_id = $1 AND NOT j.masque_prof
    `;

    const params: unknown[] = [account.professeur_id];

    if (filters?.statut && filters.statut !== 'tous') {
      params.push(filters.statut);
      sql += ` AND j.statut = $${params.length}`;
    }

    sql += ' ORDER BY j.date_demande DESC';

    const data = await query<JustificationAvecDetails>(sql, params);

    return { success: true, data: data || [] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des justifications',
    };
  }
}

/**
 * Récupère les statistiques des justifications
 */
export async function getStatsJustifications(): Promise<ActionResult<{
  en_attente: number;
  validees: number;
  refusees: number;
  total: number;
}>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin' && role !== 'professeur') {
      return { success: false, error: 'Accès réservé aux administrateurs et professeurs' };
    }

    // Récupérer l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId();

    let sql = 'SELECT statut FROM justifications';
    const params: any[] = [];

    if (orgId) {
      sql += ' WHERE organisation_id = $1';
      params.push(orgId);
    }

    const data = await query<{ statut: string | null }>(sql, params);

    const stats = {
      en_attente: data.filter(j => j.statut === 'en_attente').length,
      validees: data.filter(j => j.statut === 'valide').length,
      refusees: data.filter(j => j.statut === 'refuse').length,
      total: data.length,
    };

    return {
      success: true,
      data: stats,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des statistiques',
    };
  }
}

// =====================================================
// RÉCUPÉRATION ABSENCES
// =====================================================

/**
 * Récupère TOUTES les absences (justifiées ou non)
 * Accessible par admin et professeur
 * - Admin : voit toutes les absences de l'organisation
 * - Professeur : voit uniquement les absences des élèves de ses classes
 */
export async function getToutesAbsencesProfesseur(): Promise<ActionResult<any[]>> {
  try {
    const role = await getCurrentUserRole();

    if (role !== 'admin' && role !== 'professeur') {
      return { success: false, error: 'Accès réservé aux administrateurs et professeurs' };
    }

    // Si professeur, récupérer ses classes affectées
    let classeIds: string[] | null = null;
    if (role === 'professeur') {
      const account = await getCurrentAccount();

      if (!account || !account.professeur_id) {
        return { success: false, error: 'Professeur non trouvé' };
      }

      const affectations = await query<{ classe_id: string }>(
        `SELECT classe_id FROM affectations_profs_classes
         WHERE professeur_id = $1 AND actif = true AND date_fin IS NULL`,
        [account.professeur_id]
      );

      classeIds = affectations.map(a => a.classe_id);

      if (classeIds.length === 0) {
        return { success: true, data: [] };
      }
    }

    let sql = `
      SELECT
        p.id, p.eleve_id, p.classe_id, p.professeur_id,
        -- En texte : pg renverrait un objet Date, inutilisable comme cle de jour cote client
        to_char(p.date, 'YYYY-MM-DD') AS date,
        p.statut, p.justifie,
        j.statut as justification_statut,
        json_build_object('nom', c.nom) as classe,
        json_build_object(
          'prenom', e.prenom, 'nom', e.nom,
          'nom_tuteur', e.nom_tuteur, 'prenom_tuteur', e.prenom_tuteur,
          'telephone_tuteur', e.telephone_tuteur, 'telephone_maman', e.telephone_maman,
          'whatsapp_pere', e.whatsapp_pere, 'whatsapp_maman', e.whatsapp_maman
        ) as eleve
      FROM presences p
      LEFT JOIN classes c ON c.id = p.classe_id
      LEFT JOIN eleves e ON e.id = p.eleve_id
      LEFT JOIN justifications j ON j.presence_id = p.id
      WHERE p.statut = 'absent'
    `;

    const params: any[] = [];

    if (role === 'professeur' && classeIds && classeIds.length > 0) {
      const placeholders = classeIds.map((_, i) => `$${i + 1}`).join(', ');
      sql += ` AND p.classe_id IN (${placeholders})`;
      params.push(...classeIds);
    }

    params.push(await requireOrganisationId());
    sql += ` AND p.organisation_id = $${params.length}`;

    sql += ' ORDER BY p.date DESC';

    const data = await query<any>(sql, params);

    return { success: true, data: data || [] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des absences',
    };
  }
}

/**
 * Récupère les absences non justifiées
 * Accessible par admin et professeur
 */
export async function getAbsencesNonJustifiees(): Promise<ActionResult<any[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin' && role !== 'professeur') {
      return { success: false, error: 'Accès réservé aux administrateurs et professeurs' };
    }

    let classeIds: string[] | null = null;
    if (role === 'professeur') {
      const account = await getCurrentAccount();
      if (!account || !account.professeur_id) {
        return { success: false, error: 'Professeur non trouvé' };
      }

      const affectations = await query<{ classe_id: string }>(
        `SELECT classe_id FROM affectations_profs_classes
         WHERE professeur_id = $1 AND actif = true AND date_fin IS NULL`,
        [account.professeur_id]
      );

      classeIds = affectations.map(a => a.classe_id);

      if (classeIds.length === 0) {
        return { success: true, data: [] };
      }
    }

    let sql = `
      SELECT
        p.id, p.eleve_id, p.classe_id, p.professeur_id, p.date, p.statut, p.justifie,
        json_build_object('nom', c.nom) as classe,
        json_build_object(
          'prenom', e.prenom, 'nom', e.nom,
          'nom_tuteur', e.nom_tuteur, 'prenom_tuteur', e.prenom_tuteur,
          'telephone_tuteur', e.telephone_tuteur
        ) as eleve
      FROM presences p
      LEFT JOIN classes c ON c.id = p.classe_id
      LEFT JOIN eleves e ON e.id = p.eleve_id
      WHERE p.statut = 'absent' AND p.justifie = false
    `;

    const params: any[] = [];

    if (role === 'professeur' && classeIds && classeIds.length > 0) {
      const placeholders = classeIds.map((_, i) => `$${i + 1}`).join(', ');
      sql += ` AND p.classe_id IN (${placeholders})`;
      params.push(...classeIds);
    }

    params.push(await requireOrganisationId());
    sql += ` AND p.organisation_id = $${params.length}`;

    sql += ' ORDER BY p.date DESC';

    const data = await query<any>(sql, params);

    return { success: true, data: data || [] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des absences',
    };
  }
}

// =====================================================
// SOUMISSION JUSTIFICATION (Prof/Parent)
// =====================================================

/**
 * Soumettre une justification pour une absence
 * Accessible par professeur et parent
 */
export async function soumettreJustification(data: {
  presence_id: string;
  eleve_id: string;
  motif: string;
  pieces_jointes?: string[];
  validerDirectement?: boolean;
}): Promise<ActionResult<Justification>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'parent') {
      return { success: false, error: 'Accès réservé aux professeurs et parents' };
    }

    // Vérifier que la présence existe et est bien une absence
    const presence = await queryOne<{ id: string; statut: string; justifie: boolean; eleve_id: string; organisation_id: string }>(
      'SELECT id, statut, justifie, eleve_id, organisation_id FROM presences WHERE id = $1',
      [data.presence_id]
    );

    if (!presence || presence.eleve_id !== data.eleve_id) {
      return { success: false, error: 'Présence non trouvée' };
    }

    // Un parent ne peut justifier que les absences de ses propres enfants
    if (role === 'parent') {
      const lien = await queryOne<{ eleve_id: string }>(
        'SELECT eleve_id FROM parent_eleves WHERE parent_account_id = $1 AND eleve_id = $2 AND actif = true',
        [account.id, presence.eleve_id]
      );

      if (!lien) {
        return { success: false, error: 'Présence non trouvée' };
      }
    }

    // Un prof ne peut justifier que les absences de ses propres classes
    if (role === 'professeur') {
      const affectation = await queryOne<{ id: string }>(
        `SELECT a.id
         FROM presences p
         JOIN affectations_profs_classes a ON a.classe_id = p.classe_id
         WHERE p.id = $1 AND a.professeur_id = $2 AND a.actif = true AND a.date_fin IS NULL`,
        [presence.id, account.professeur_id]
      );

      if (!affectation) {
        return { success: false, error: 'Cette absence ne concerne pas l\'une de vos classes' };
      }
    }

    if (presence.statut !== 'absent') {
      return { success: false, error: 'Cette présence n\'est pas une absence' };
    }

    if (presence.justifie) {
      return { success: false, error: 'Cette absence est déjà justifiée' };
    }

    // Empêcher le prof de justifier une absence déjà prise en charge par le parent
    const justificationExistante = await queryOne<{ id: string; statut: string }>(
      'SELECT id, statut FROM justifications WHERE presence_id = $1',
      [data.presence_id]
    );

    if (justificationExistante) {
      if (justificationExistante.statut === 'en_attente') {
        return { success: false, error: 'Une justification est déjà en attente de validation pour cette absence' };
      }
      if (justificationExistante.statut === 'valide') {
        return { success: false, error: 'Cette absence a déjà été justifiée et validée' };
      }
    }

    // Le prof Coran peut trancher lui-même : la justification est créée déjà validée
    if (data.validerDirectement) {
      if (role !== 'professeur') {
        return { success: false, error: 'Validation directe réservée aux professeurs' };
      }
      const droit = await verifierDroitDecision(data.presence_id);
      if (!droit.ok) {
        return { success: false, error: droit.error };
      }
    }

    // Créer la justification
    const justification = await queryOne<Justification>(
      data.validerDirectement
        ? `INSERT INTO justifications (presence_id, parent_account_id, eleve_id, motif, pieces_jointes, statut, organisation_id, date_traitement, valideur_id)
           VALUES ($1, $2, $3, $4, $5, 'valide', $6, NOW(), $2)
           RETURNING *`
        : `INSERT INTO justifications (presence_id, parent_account_id, eleve_id, motif, pieces_jointes, statut, organisation_id)
           VALUES ($1, $2, $3, $4, $5, 'en_attente', $6)
           RETURNING *`,
      [data.presence_id, account.id, data.eleve_id, data.motif, data.pieces_jointes || null, presence.organisation_id]
    );

    if (data.validerDirectement) {
      await execute(
        'UPDATE presences SET justifie = true WHERE id = $1',
        [data.presence_id]
      );

      // Envoyer notification push au parent
      try {
        const eleve = await queryOne<{ nom: string; prenom: string }>(
          'SELECT nom, prenom FROM eleves WHERE id = $1',
          [presence.eleve_id]
        );

        if (eleve) {
          const subscriptions = await getParentSubscriptionsForEleve(presence.eleve_id);

          if (subscriptions.length > 0) {
            await sendPushToSubscriptions(subscriptions, {
              title: `${eleve.prenom} ${eleve.nom}`,
              body: `Justification d'absence validée ✅`,
              icon: '/icon-192x192.png',
              data: {
                type: 'absence',
                eleveId: presence.eleve_id,
                url: `/parent/enfants/${presence.eleve_id}`,
              },
            }).catch((error) => {
              logger.error('❌ [soumettreJustification] Erreur envoi notification parent:', error);
            });
          }
        }
      } catch (notifError) {
        logger.error('❌ [soumettreJustification] Erreur notification parent:', notifError);
      }
    }

    // Envoyer notification push au valideur : le prof de la classe en filière Coran, sinon les admins
    if (presence.organisation_id && !data.validerDirectement) {
      try {
        const eleve = await queryOne<{ nom: string; prenom: string }>(
          'SELECT nom, prenom FROM eleves WHERE id = $1',
          [data.eleve_id]
        );

        const contexte = await queryOne<{ classe_id: string | null; coran: boolean }>(
          `SELECT p.classe_id, (o.nom ILIKE '%coran%' OR o.nom ILIKE '%qoran%') AS coran
           FROM presences p
           JOIN organisations o ON o.id = p.organisation_id
           WHERE p.id = $1`,
          [data.presence_id]
        );

        if (eleve && contexte) {
          const eleveNom = `${eleve.prenom} ${eleve.nom}`;
          const versProf = contexte.coran && !!contexte.classe_id;
          logger.log(`📤 [soumettreJustification] Envoi notification ${versProf ? 'prof' : 'admin'} pour ${eleveNom}`);

          const subscriptions = versProf
            ? await getProfSubscriptionsForClasse(contexte.classe_id as string)
            : await getAdminSubscriptionsForOrganisation(presence.organisation_id);

          if (subscriptions.length > 0) {
            await sendPushToSubscriptions(subscriptions, {
              title: 'Nouvelle justification à valider',
              body: `${eleveNom} - ${data.motif.substring(0, 50)}${data.motif.length > 50 ? '...' : ''}`,
              icon: '/icon-192x192.png',
              data: {
                type: 'absence',
                eleveId: data.eleve_id,
                url: versProf ? '/prof/justifications' : '/admin/justifications',
              },
            }).catch((error) => {
              logger.error('❌ [soumettreJustification] Erreur envoi notification:', error);
            });

            logger.log(`✅ [soumettreJustification] Notification ${versProf ? 'prof' : 'admin'} envoyée`);
          }
        }
      } catch (notifError) {
        logger.error('❌ [soumettreJustification] Erreur notification:', notifError);
      }
    }

    revalidatePath('/admin/justifications');
    revalidatePath('/prof/justifications');
    revalidatePath('/prof/presences');
    revalidatePath('/parent/justifications');
    revalidatePath('/admin/presences');

    return {
      success: true,
      data: justification as Justification,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la soumission',
    };
  }
}

// =====================================================
// VALIDATION JUSTIFICATIONS (Admin/Prof)
// =====================================================

/**
 * Valide une justification d'absence
 * Met à jour automatiquement presences.justifie = true
 */
type DroitDecision =
  | { ok: true; accountId: string; peutReviser: boolean }
  | { ok: false; error: string };

/**
 * Qui tranche une justification :
 * - admin : toujours, et peut revenir sur une décision déjà prise
 * - professeur : filière Coran uniquement, et seulement sur ses classes (décision finale)
 */
async function verifierDroitDecision(presenceId: string): Promise<DroitDecision> {
  const account = await getCurrentAccount();
  if (!account) {
    return { ok: false, error: 'Non authentifié' };
  }

  const role = await getCurrentUserRole();

  if (role === 'admin') {
    return { ok: true, accountId: account.id, peutReviser: true };
  }

  if (role !== 'professeur') {
    return { ok: false, error: 'Accès réservé aux administrateurs et professeurs' };
  }

  const organisationType = await getCurrentUserOrganisationType();
  if (organisationType !== 'coran') {
    return { ok: false, error: 'La validation des justifications est réservée à l\'administration' };
  }

  if (!account.professeur_id) {
    return { ok: false, error: 'Aucun professeur associé à ce compte' };
  }

  const affectation = await queryOne<{ id: string }>(
    `SELECT a.id
     FROM presences p
     JOIN affectations_profs_classes a ON a.classe_id = p.classe_id
     WHERE p.id = $1 AND a.professeur_id = $2 AND a.actif = true AND a.date_fin IS NULL`,
    [presenceId, account.professeur_id]
  );

  if (!affectation) {
    return { ok: false, error: 'Cette absence ne concerne pas l\'une de vos classes' };
  }

  return { ok: true, accountId: account.id, peutReviser: false };
}

export async function validerJustification(
  justificationId: string,
  noteValideur?: string
): Promise<ActionResult<Justification>> {
  try {
    // Récupérer la justification
    const justification = await queryOne<{ presence_id: string; statut: string; cloturee: boolean }>(
      'SELECT presence_id, statut, cloturee FROM justifications WHERE id = $1',
      [justificationId]
    );

    if (!justification) {
      return { success: false, error: 'Justification non trouvée' };
    }

    const droit = await verifierDroitDecision(justification.presence_id);
    if (!droit.ok) {
      return { success: false, error: droit.error };
    }

    if (justification.cloturee) {
      return { success: false, error: 'Cette justification est clôturée' };
    }

    if (justification.statut === 'valide') {
      return { success: false, error: 'Cette justification est déjà validée' };
    }

    if (justification.statut !== 'en_attente' && !droit.peutReviser) {
      return { success: false, error: 'Cette justification a déjà été traitée' };
    }

    // Update justification
    const updatedJustification = await queryOne<Justification>(
      `UPDATE justifications
       SET statut = 'valide', date_traitement = NOW(), valideur_id = $1, note_valideur = $2, raison_refus = NULL
       WHERE id = $3
       RETURNING *`,
      [droit.accountId, noteValideur || null, justificationId]
    );

    // Update presence.justifie = true
    await execute(
      'UPDATE presences SET justifie = true WHERE id = $1',
      [justification.presence_id]
    );

    // Envoyer notification push au parent
    logger.log('📤 [validerJustification] Préparation notification');

    const presenceData = await queryOne<{ eleve_id: string }>(
      'SELECT eleve_id FROM presences WHERE id = $1',
      [justification.presence_id]
    );

    if (presenceData) {
      const eleve = await queryOne<{ id: string; nom: string; prenom: string }>(
        'SELECT id, nom, prenom FROM eleves WHERE id = $1',
        [presenceData.eleve_id]
      );

      if (eleve) {
        const eleveNom = `${eleve.prenom} ${eleve.nom}`;
        logger.log('📤 [validerJustification] Élève trouvé:', eleveNom);

        const subscriptions = await getParentSubscriptionsForEleve(eleve.id);
        logger.log(`📤 [validerJustification] ${subscriptions.length} subscription(s) trouvée(s)`);

        if (subscriptions.length > 0) {
          const notifBody = `Justification d'absence validée ✅`;

          const result = await sendPushToSubscriptions(subscriptions, {
            title: eleveNom,
            body: notifBody,
            icon: '/icon-192x192.png',
            data: {
              type: 'absence',
              eleveId: eleve.id,
              url: `/parent/enfants/${eleve.id}`,
            },
          }).catch((error) => {
            logger.error('❌ [validerJustification] Erreur envoi notification:', error);
            return { sent: 0, failed: subscriptions.length };
          });

          logger.log(`✅ [validerJustification] Résultat: ${result.sent} envoyées, ${result.failed} échouées`);
        }
      }
    }

    revalidatePath('/admin/justifications');
    revalidatePath('/prof/justifications');
    revalidatePath('/prof/presences');
    revalidatePath('/parent/justifications');
    revalidatePath('/admin/presences');

    return {
      success: true,
      data: updatedJustification as Justification,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la validation',
    };
  }
}

/**
 * Refuse une justification d'absence
 */
export async function refuserJustification(
  justificationId: string,
  raisonRefus: string
): Promise<ActionResult<Justification>> {
  try {
    if (!raisonRefus || raisonRefus.trim().length === 0) {
      return { success: false, error: 'La raison du refus est obligatoire' };
    }

    const justification = await queryOne<{ statut: string; presence_id: string; cloturee: boolean }>(
      'SELECT statut, presence_id, cloturee FROM justifications WHERE id = $1',
      [justificationId]
    );

    if (!justification) {
      return { success: false, error: 'Justification non trouvée' };
    }

    const droit = await verifierDroitDecision(justification.presence_id);
    if (!droit.ok) {
      return { success: false, error: droit.error };
    }

    if (justification.cloturee) {
      return { success: false, error: 'Cette justification est clôturée' };
    }

    if (justification.statut === 'refuse') {
      return { success: false, error: 'Cette justification est déjà refusée' };
    }

    if (justification.statut !== 'en_attente' && !droit.peutReviser) {
      return { success: false, error: 'Cette justification a déjà été traitée' };
    }

    // Update justification
    const updatedJustification = await queryOne<Justification>(
      `UPDATE justifications
       SET statut = 'refuse', date_traitement = NOW(), valideur_id = $1, raison_refus = $2, note_valideur = NULL
       WHERE id = $3
       RETURNING *`,
      [droit.accountId, raisonRefus, justificationId]
    );

    // L'absence redevient non justifiée (cas d'une validation annulée par l'admin)
    await execute(
      'UPDATE presences SET justifie = false WHERE id = $1',
      [justification.presence_id]
    );

    // Envoyer notification push au parent
    logger.log('📤 [refuserJustification] Préparation notification');

    const presenceData = await queryOne<{ eleve_id: string }>(
      'SELECT eleve_id FROM presences WHERE id = $1',
      [justification.presence_id]
    );

    if (presenceData) {
      const eleve = await queryOne<{ id: string; nom: string; prenom: string }>(
        'SELECT id, nom, prenom FROM eleves WHERE id = $1',
        [presenceData.eleve_id]
      );

      if (eleve) {
        const eleveNom = `${eleve.prenom} ${eleve.nom}`;
        logger.log('📤 [refuserJustification] Élève trouvé:', eleveNom);

        const subscriptions = await getParentSubscriptionsForEleve(eleve.id);
        logger.log(`📤 [refuserJustification] ${subscriptions.length} subscription(s) trouvée(s)`);

        if (subscriptions.length > 0) {
          const notifBody = `Justification d'absence refusée ❌ - ${raisonRefus}`;

          const result = await sendPushToSubscriptions(subscriptions, {
            title: eleveNom,
            body: notifBody,
            icon: '/icon-192x192.png',
            data: {
              type: 'absence',
              eleveId: eleve.id,
              url: `/parent/enfants/${eleve.id}`,
            },
          }).catch((error) => {
            logger.error('❌ [refuserJustification] Erreur envoi notification:', error);
            return { sent: 0, failed: subscriptions.length };
          });

          logger.log(`✅ [refuserJustification] Résultat: ${result.sent} envoyées, ${result.failed} échouées`);
        }
      }
    }

    revalidatePath('/admin/justifications');
    revalidatePath('/prof/justifications');
    revalidatePath('/prof/presences');
    revalidatePath('/parent/justifications');

    return {
      success: true,
      data: updatedJustification as Justification,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors du refus',
    };
  }
}

/**
 * Clôt une justification traitée : la décision devient définitive,
 * le parent ne peut plus rejustifier.
 */
export async function cloturerJustification(
  justificationId: string
): Promise<ActionResult<Justification>> {
  try {
    const justification = await queryOne<{ statut: string; presence_id: string; eleve_id: string; cloturee: boolean }>(
      'SELECT statut, presence_id, eleve_id, cloturee FROM justifications WHERE id = $1',
      [justificationId]
    );

    if (!justification) {
      return { success: false, error: 'Justification non trouvée' };
    }

    const droit = await verifierDroitDecision(justification.presence_id);
    if (!droit.ok) {
      return { success: false, error: droit.error };
    }

    if (justification.cloturee) {
      return { success: false, error: 'Cette justification est déjà clôturée' };
    }

    if (justification.statut === 'en_attente') {
      return { success: false, error: 'Validez ou refusez la justification avant de la clore' };
    }

    const updated = await queryOne<Justification>(
      `UPDATE justifications SET cloturee = true, date_cloture = NOW() WHERE id = $1 RETURNING *`,
      [justificationId]
    );

    try {
      const eleve = await queryOne<{ nom: string; prenom: string }>(
        'SELECT nom, prenom FROM eleves WHERE id = $1',
        [justification.eleve_id]
      );
      const subscriptions = await getParentSubscriptionsForEleve(justification.eleve_id);

      if (eleve && subscriptions.length > 0) {
        await sendPushToSubscriptions(subscriptions, {
          title: `${eleve.prenom} ${eleve.nom}`,
          body: `Justification d'absence clôturée (${justification.statut === 'valide' ? 'validée' : 'refusée'})`,
          icon: '/icon-192x192.png',
          data: {
            type: 'absence',
            eleveId: justification.eleve_id,
            url: '/parent/justifications',
          },
        }).catch((error) => {
          logger.error('❌ [cloturerJustification] Erreur envoi notification:', error);
        });
      }
    } catch (notifError) {
      logger.error('❌ [cloturerJustification] Erreur notification:', notifError);
    }

    revalidatePath('/admin/justifications');
    revalidatePath('/prof/justifications');
    revalidatePath('/parent/justifications');

    return { success: true, data: updated as Justification };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la clôture',
    };
  }
}

/**
 * Rouvre une justification clôturée (admin uniquement)
 */
export async function rouvrirJustification(
  justificationId: string
): Promise<ActionResult<Justification>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Réservé aux administrateurs' };
    }

    const orgId = await requireOrganisationId();

    const updated = await queryOne<Justification>(
      `UPDATE justifications SET cloturee = false, date_cloture = NULL
       WHERE id = $1 AND organisation_id = $2 AND cloturee = true
       RETURNING *`,
      [justificationId, orgId]
    );

    if (!updated) {
      return { success: false, error: 'Justification non trouvée ou non clôturée' };
    }

    revalidatePath('/admin/justifications');
    revalidatePath('/prof/justifications');
    revalidatePath('/parent/justifications');

    return { success: true, data: updated };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la réouverture',
    };
  }
}

/**
 * Supprime une justification (historique traitée uniquement)
 */
export async function supprimerJustification(
  justificationId: string
): Promise<ActionResult> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const orgId = await getCurrentUserOrganisationId();

    // Vérifier que la justification existe et est traitée
    const justification = await queryOne<{ statut: string; organisation_id: string | null }>(
      'SELECT statut, organisation_id FROM justifications WHERE id = $1',
      [justificationId]
    );

    if (!justification) {
      return { success: false, error: 'Justification non trouvée' };
    }

    // Vérifier l'organisation
    if (orgId !== undefined && orgId !== null && justification.organisation_id !== orgId) {
      return { success: false, error: 'Accès non autorisé' };
    }

    // Seules les justifications traitées peuvent être supprimées
    if (justification.statut === 'en_attente') {
      return { success: false, error: 'Impossible de supprimer une justification en attente. Veuillez d\'abord la valider ou la refuser.' };
    }

    await execute('DELETE FROM justifications WHERE id = $1', [justificationId]);

    revalidatePath('/admin/justifications');

    return { success: true };
  } catch (error) {
    logger.error('Erreur supprimerJustification:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression',
    };
  }
}

/**
 * Retire une justification validée de l'historique du professeur.
 * La ligne reste en base et reste visible pour l'admin.
 */
export async function masquerJustificationProf(
  justificationId: string
): Promise<ActionResult> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'professeur') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    const account = await getCurrentAccount();
    if (!account?.professeur_id) {
      return { success: false, error: 'Aucun professeur associé à ce compte' };
    }

    const justification = await queryOne<{ statut: string }>(
      `SELECT j.statut
       FROM justifications j
       JOIN presences p ON p.id = j.presence_id
       JOIN affectations_profs_classes a
         ON a.classe_id = p.classe_id AND a.actif = true AND a.date_fin IS NULL
       WHERE j.id = $1 AND a.professeur_id = $2
       LIMIT 1`,
      [justificationId, account.professeur_id]
    );

    if (!justification) {
      return { success: false, error: 'Justification non trouvée' };
    }

    if (justification.statut !== 'valide') {
      return { success: false, error: 'Seules les justifications validées peuvent être supprimées' };
    }

    await execute('UPDATE justifications SET masque_prof = true WHERE id = $1', [justificationId]);

    revalidatePath('/prof/justifications');

    return { success: true };
  } catch (error) {
    logger.error('Erreur masquerJustificationProf:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression',
    };
  }
}

/**
 * Supprime toutes les justifications traitées (historique)
 */
export async function supprimerToutesJustifications(): Promise<ActionResult<{ count: number }>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const orgId = await getCurrentUserOrganisationId();

    if (orgId === undefined || orgId === null) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    // Compter les justifications traitées à supprimer
    const countResult = await queryOne<{ count: number }>(
      `SELECT COUNT(*) as count FROM justifications
       WHERE organisation_id = $1 AND statut IN ('valide', 'refuse')`,
      [orgId]
    );

    // Supprimer uniquement les justifications traitées
    await execute(
      `DELETE FROM justifications WHERE organisation_id = $1 AND statut IN ('valide', 'refuse')`,
      [orgId]
    );

    revalidatePath('/admin/justifications');

    return {
      success: true,
      data: { count: Number(countResult?.count) || 0 },
    };
  } catch (error) {
    logger.error('Erreur supprimerToutesJustifications:', error);
    return {
      success: false,
      error: 'Erreur lors de la suppression des justifications',
    };
  }
}
