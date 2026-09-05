'use server';

import { revalidatePath } from 'next/cache';
import { query, queryOne, execute } from '@/lib/db';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import { getCurrentUserOrganisationId, requireOrganisationId } from '@/lib/helpers/organisation';
import type { Tables } from '@/types/database.types';
import { getParentSubscriptionsForEleve } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
import { logger } from '@/lib/utils/logger';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

type PriseEnCharge = Tables<'prises_en_charge'>;

// =====================================================
// Types étendus avec relations
// =====================================================

type PriseEnChargeAvecDetails = PriseEnCharge & {
  eleve: {
    id: string;
    nom: string;
    prenom: string;
    date_naissance: string;
    formule_inscription: string;
    classe_id: string | null;
    classe: { nom: string; niveau: string | null } | null;
  };
  parent_eleve?: { id: string; nom: string; prenom: string } | null;
};

// =====================================================
// ACTIONS ADMIN - GESTION DES PRISES EN CHARGE
// =====================================================

/**
 * Marquer un élève comme ayant besoin d'une prise en charge
 */
export async function marquerBesoinPriseEnCharge(
  eleveId: string,
  besoin: boolean
): Promise<ActionResult<void>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    await execute(
      `UPDATE eleves SET besoin_prise_en_charge = $1 WHERE id = $2`,
      [besoin, eleveId]
    );

    revalidatePath('/admin/eleves');
    revalidatePath(`/admin/eleves/${eleveId}`);
    revalidatePath('/admin/prises-en-charge');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la mise à jour',
    };
  }
}

/**
 * Récupérer les élèves marqués comme ayant besoin d'une prise en charge
 */
export async function getElevesNecessitantPriseEnCharge(): Promise<ActionResult<Array<{
  id: string;
  nom: string;
  prenom: string;
  date_naissance: string;
  formule_inscription: string;
  classe_id: string | null;
  classe: { nom: string; niveau: string | null } | null;
  a_prise_en_charge_active: boolean;
}>>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const eleves = await query<{
      id: string;
      nom: string;
      prenom: string;
      date_naissance: string;
      formule_inscription: string;
      classe_id: string | null;
      classe_nom: string | null;
      classe_niveau: string | null;
    }>(
      `SELECT e.id, e.nom, e.prenom, e.date_naissance, e.formule_inscription, e.classe_id,
              c.nom as classe_nom, c.niveau as classe_niveau
       FROM eleves e
       LEFT JOIN classes c ON c.id = e.classe_id
       WHERE e.actif = true AND e.besoin_prise_en_charge = true
       AND e.organisation_id = $1`,
      [await requireOrganisationId()]
    );

    const elevesAvecStatut = eleves.map((eleve) => ({
      id: eleve.id,
      nom: eleve.nom,
      prenom: eleve.prenom,
      date_naissance: eleve.date_naissance,
      formule_inscription: eleve.formule_inscription,
      classe_id: eleve.classe_id,
      classe: eleve.classe_nom
        ? { nom: eleve.classe_nom, niveau: eleve.classe_niveau }
        : null,
      a_prise_en_charge_active: false,
    }));

    return { success: true, data: elevesAvecStatut };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des élèves',
    };
  }
}

/**
 * Récupérer tous les parents volontaires (depuis les inscriptions validées)
 */
export async function getParentsDisponibles(): Promise<ActionResult<Array<{
  inscription_id: string;
  eleve_id: string;
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  nombre_prises_en_charge: number;
}>>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    // Récupérer les inscriptions validées dont les tuteurs acceptent de prendre en charge
    const inscriptions = await query<{
      id: string;
      eleve_id: string;
      nom_tuteur: string;
      prenom_tuteur: string;
      email_tuteur: string | null;
      telephone_tuteur: string;
      nombre_prises_en_charge: number;
    }>(
      `SELECT i.id, i.eleve_id, i.nom_tuteur, i.prenom_tuteur, i.email_tuteur, i.telephone_tuteur,
              COALESCE((
                SELECT COUNT(*)::int
                FROM prises_en_charge pc
                WHERE pc.parent_eleve_id = i.eleve_id
                AND pc.statut IN ('en_attente', 'accepte')
              ), 0) as nombre_prises_en_charge
       FROM inscriptions i
       WHERE i.statut = 'valide'
       AND i.accepte_prise_en_charge = true
       AND i.eleve_id IS NOT NULL
       AND i.organisation_id = $1`,
      [await requireOrganisationId()]
    );

    const parentsAvecStats = inscriptions.map((insc) => ({
      inscription_id: insc.id,
      eleve_id: insc.eleve_id,
      nom: insc.nom_tuteur,
      prenom: insc.prenom_tuteur,
      email: insc.email_tuteur || '',
      telephone: insc.telephone_tuteur,
      nombre_prises_en_charge: insc.nombre_prises_en_charge,
    }));

    return { success: true, data: parentsAvecStats };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des parents disponibles',
    };
  }
}

/**
 * Assigner un élève nécessitant une prise en charge à un parent volontaire (ADMIN uniquement)
 */
export async function assignerPriseEnCharge(data: {
  eleveId: string;
  parentEleveId: string;
  noteAdmin?: string;
}): Promise<ActionResult<PriseEnCharge>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    // Vérifier que l'élève à prendre en charge existe et besoin prise en charge
    const eleve = await queryOne<{ id: string; nom: string; prenom: string; besoin_prise_en_charge: boolean }>(
      `SELECT id, nom, prenom, besoin_prise_en_charge FROM eleves WHERE id = $1`,
      [data.eleveId]
    );

    if (!eleve) {
      return { success: false, error: 'Élève non trouvé' };
    }

    if (!eleve.besoin_prise_en_charge) {
      return { success: false, error: "Cet élève n'est pas marqué comme nécessitant une prise en charge" };
    }

    // Vérifier que l'élève du parent volontaire existe
    const parentEleve = await queryOne<{ id: string; nom: string; prenom: string }>(
      `SELECT id, nom, prenom FROM eleves WHERE id = $1`,
      [data.parentEleveId]
    );

    if (!parentEleve) {
      return { success: false, error: 'Élève du parent volontaire non trouvé' };
    }

    // Vérifier que l'inscription du parent accepte les prises en charge
    const inscription = await queryOne<{ id: string; accepte_prise_en_charge: boolean }>(
      `SELECT id, accepte_prise_en_charge FROM inscriptions
       WHERE eleve_id = $1 AND statut = 'valide'`,
      [data.parentEleveId]
    );

    if (!inscription || !inscription.accepte_prise_en_charge) {
      return { success: false, error: "Ce parent n'a pas accepté de prendre en charge des élèves" };
    }

    // Vérifier qu'il n'y a pas déjà une prise en charge active pour cet élève
    const existante = await queryOne<{ id: string; statut: string }>(
      `SELECT id, statut FROM prises_en_charge
       WHERE eleve_id = $1 AND statut IN ('en_attente', 'accepte')`,
      [data.eleveId]
    );

    if (existante) {
      return {
        success: false,
        error: `Une prise en charge ${existante.statut === 'en_attente' ? 'en attente' : 'active'} existe déjà pour cet élève`,
      };
    }

    const organisationId = await getCurrentUserOrganisationId();

    // Créer la prise en charge
    const priseEnCharge = await queryOne<PriseEnCharge>(
      `INSERT INTO prises_en_charge (eleve_id, parent_eleve_id, statut, note_admin, actif, date_reponse, organisation_id)
       VALUES ($1, $2, 'accepte', $3, true, NOW(), $4)
       RETURNING *`,
      [data.eleveId, data.parentEleveId, data.noteAdmin || null, organisationId]
    );

    // Marquer automatiquement l'élève comme pris en charge
    await execute(
      `UPDATE eleves SET besoin_prise_en_charge = false WHERE id = $1`,
      [data.eleveId]
    );

    // Envoyer notification au parent de l'enfant
    logger.log('📤 [assignerPriseEnCharge] Préparation notification pour élève:', data.eleveId);

    const eleveNom = `${eleve.prenom} ${eleve.nom}`;
    const subscriptions = await getParentSubscriptionsForEleve(data.eleveId);

    if (subscriptions.length > 0) {
      const notifBody = `Un parent bénévole a été assigné pour la prise en charge`;

      await sendPushToSubscriptions(subscriptions, {
        title: eleveNom,
        body: notifBody,
        icon: '/icon-192x192.png',
        data: {
          type: 'deduction',
          eleveId: data.eleveId,
          url: `/parent/enfants/${data.eleveId}`,
        },
      }).catch((error) => {
        logger.error('❌ [assignerPriseEnCharge] Erreur envoi notification:', error);
      });
    }

    revalidatePath('/admin/prises-en-charge');
    revalidatePath(`/admin/eleves/${data.eleveId}`);

    return { success: true, data: priseEnCharge as PriseEnCharge };
  } catch (error) {
    logger.error('Erreur assignerPriseEnCharge:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de l'assignation",
    };
  }
}

/**
 * Supprimer une prise en charge (ADMIN uniquement)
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

    // Récupérer l'élève concerné avant de supprimer
    const priseEnCharge = await queryOne<{ eleve_id: string }>(
      `SELECT eleve_id FROM prises_en_charge WHERE id = $1`,
      [priseEnChargeId]
    );

    if (!priseEnCharge) {
      return { success: false, error: 'Prise en charge non trouvée' };
    }

    // Supprimer la prise en charge
    await execute(
      `DELETE FROM prises_en_charge WHERE id = $1`,
      [priseEnChargeId]
    );

    // Remettre l'élève en état "besoin_prise_en_charge = true"
    await execute(
      `UPDATE eleves SET besoin_prise_en_charge = true WHERE id = $1`,
      [priseEnCharge.eleve_id]
    );

    revalidatePath('/admin/prises-en-charge');
    revalidatePath(`/admin/eleves/${priseEnCharge.eleve_id}`);

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression de la prise en charge',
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

    const prisesEnCharge = await query<{
      id: string;
      eleve_id: string;
      parent_eleve_id: string | null;
      parent_responsable_id: string | null;
      statut: string;
      date_demande: string;
      date_reponse: string | null;
      note_admin: string | null;
      note_parent: string | null;
      actif: boolean;
      organisation_id: string | null;
      created_at: string;
      updated_at: string;
      eleve_nom: string;
      eleve_prenom: string;
      eleve_date_naissance: string;
      eleve_formule_inscription: string;
      eleve_classe_id: string | null;
      classe_nom: string | null;
      classe_niveau: string | null;
      parent_eleve_nom: string | null;
      parent_eleve_prenom: string | null;
    }>(
      `SELECT pc.*,
              e.nom as eleve_nom,
              e.prenom as eleve_prenom,
              e.date_naissance as eleve_date_naissance,
              e.formule_inscription as eleve_formule_inscription,
              e.classe_id as eleve_classe_id,
              c.nom as classe_nom,
              c.niveau as classe_niveau,
              pe.nom as parent_eleve_nom,
              pe.prenom as parent_eleve_prenom
       FROM prises_en_charge pc
       LEFT JOIN eleves e ON e.id = pc.eleve_id
       LEFT JOIN classes c ON c.id = e.classe_id
       LEFT JOIN eleves pe ON pe.id = pc.parent_eleve_id
       ORDER BY pc.date_demande DESC`
    );

    const formatted = prisesEnCharge.map((pc) => ({
      id: pc.id,
      eleve_id: pc.eleve_id,
      parent_eleve_id: pc.parent_eleve_id,
      parent_responsable_id: pc.parent_responsable_id,
      statut: pc.statut,
      date_demande: pc.date_demande,
      date_reponse: pc.date_reponse,
      note_admin: pc.note_admin,
      note_parent: pc.note_parent,
      actif: pc.actif,
      organisation_id: pc.organisation_id,
      created_at: pc.created_at,
      updated_at: pc.updated_at,
      eleve: {
        id: pc.eleve_id,
        nom: pc.eleve_nom,
        prenom: pc.eleve_prenom,
        date_naissance: pc.eleve_date_naissance,
        formule_inscription: pc.eleve_formule_inscription,
        classe_id: pc.eleve_classe_id,
        classe: pc.classe_nom ? { nom: pc.classe_nom, niveau: pc.classe_niveau } : null,
      },
      parent_eleve: pc.parent_eleve_nom
        ? { id: pc.parent_eleve_id!, nom: pc.parent_eleve_nom, prenom: pc.parent_eleve_prenom! }
        : null,
    }));

    return { success: true, data: formatted as PriseEnChargeAvecDetails[] };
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

    // Récupérer l'account_id dans professeur_accounts
    const profAccount = await queryOne<{ id: string }>(
      `SELECT id FROM professeur_accounts WHERE user_id = $1`,
      [account.id]
    );

    if (!profAccount) {
      return { success: false, error: 'Compte non trouvé' };
    }

    await execute(
      `UPDATE professeur_accounts SET accepte_prise_en_charge = $1 WHERE id = $2`,
      [accepte, profAccount.id]
    );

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

    // Récupérer l'account_id
    const profAccount = await queryOne<{ id: string }>(
      `SELECT id FROM professeur_accounts WHERE user_id = $1`,
      [account.id]
    );

    if (!profAccount) {
      return { success: true, data: [] };
    }

    const prisesEnCharge = await query<{
      id: string;
      eleve_id: string;
      parent_eleve_id: string | null;
      parent_responsable_id: string | null;
      statut: string;
      date_demande: string;
      date_reponse: string | null;
      note_admin: string | null;
      note_parent: string | null;
      actif: boolean;
      organisation_id: string | null;
      created_at: string;
      updated_at: string;
      eleve_nom: string;
      eleve_prenom: string;
      eleve_date_naissance: string;
      eleve_formule_inscription: string;
      eleve_classe_id: string | null;
      classe_nom: string | null;
      classe_niveau: string | null;
    }>(
      `SELECT pc.*,
              e.nom as eleve_nom,
              e.prenom as eleve_prenom,
              e.date_naissance as eleve_date_naissance,
              e.formule_inscription as eleve_formule_inscription,
              e.classe_id as eleve_classe_id,
              c.nom as classe_nom,
              c.niveau as classe_niveau
       FROM prises_en_charge pc
       LEFT JOIN eleves e ON e.id = pc.eleve_id
       LEFT JOIN classes c ON c.id = e.classe_id
       WHERE pc.parent_responsable_id = $1
       ORDER BY pc.date_demande DESC`,
      [profAccount.id]
    );

    const formatted = prisesEnCharge.map((pc) => ({
      id: pc.id,
      eleve_id: pc.eleve_id,
      parent_eleve_id: pc.parent_eleve_id,
      parent_responsable_id: pc.parent_responsable_id,
      statut: pc.statut,
      date_demande: pc.date_demande,
      date_reponse: pc.date_reponse,
      note_admin: pc.note_admin,
      note_parent: pc.note_parent,
      actif: pc.actif,
      organisation_id: pc.organisation_id,
      created_at: pc.created_at,
      updated_at: pc.updated_at,
      eleve: {
        id: pc.eleve_id,
        nom: pc.eleve_nom,
        prenom: pc.eleve_prenom,
        date_naissance: pc.eleve_date_naissance,
        formule_inscription: pc.eleve_formule_inscription,
        classe_id: pc.eleve_classe_id,
        classe: pc.classe_nom ? { nom: pc.classe_nom, niveau: pc.classe_niveau } : null,
      },
    }));

    return { success: true, data: formatted as PriseEnChargeAvecDetails[] };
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

    // Récupérer l'account_id
    const profAccount = await queryOne<{ id: string }>(
      `SELECT id FROM professeur_accounts WHERE user_id = $1`,
      [account.id]
    );

    if (!profAccount) {
      return { success: false, error: 'Compte non trouvé' };
    }

    // Vérifier que cette prise en charge appartient au parent
    const priseEnCharge = await queryOne<{ statut: string; parent_responsable_id: string; eleve_id: string }>(
      `SELECT statut, parent_responsable_id, eleve_id FROM prises_en_charge WHERE id = $1`,
      [priseEnChargeId]
    );

    if (!priseEnCharge) {
      return { success: false, error: 'Prise en charge non trouvée' };
    }

    if (priseEnCharge.parent_responsable_id !== profAccount.id) {
      return { success: false, error: 'Accès refusé' };
    }

    if (priseEnCharge.statut !== 'en_attente') {
      return { success: false, error: 'Vous avez déjà répondu à cette demande' };
    }

    // Mettre à jour le statut
    await execute(
      `UPDATE prises_en_charge
       SET statut = $1, date_reponse = NOW(), note_parent = $2, actif = $3
       WHERE id = $4`,
      [accepte ? 'accepte' : 'refuse', noteParent || null, accepte, priseEnChargeId]
    );

    // Notifier le parent de l'élève pris en charge
    logger.log('📤 [repondrePriseEnCharge] Préparation notification');

    const eleveInfo = await queryOne<{ nom: string; prenom: string }>(
      `SELECT nom, prenom FROM eleves WHERE id = $1`,
      [priseEnCharge.eleve_id]
    );

    if (eleveInfo) {
      const eleveNom = `${eleveInfo.prenom} ${eleveInfo.nom}`;
      const subscriptions = await getParentSubscriptionsForEleve(priseEnCharge.eleve_id);

      if (subscriptions.length > 0) {
        const notifBody = accepte
          ? `Prise en charge acceptée pour ${eleveNom} ✅`
          : `Prise en charge refusée pour ${eleveNom} ❌`;

        await sendPushToSubscriptions(subscriptions, {
          title: 'Réponse prise en charge',
          body: notifBody,
          icon: '/icon-192x192.png',
          data: {
            type: 'deduction',
            eleveId: priseEnCharge.eleve_id,
            url: '/parent/dashboard',
          },
        }).catch((error) => {
          logger.error('❌ [repondrePriseEnCharge] Erreur envoi notification:', error);
        });
      }
    }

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

    // Récupérer l'account_id
    const profAccount = await queryOne<{ id: string }>(
      `SELECT id FROM professeur_accounts WHERE user_id = $1`,
      [account.id]
    );

    if (!profAccount) {
      return { success: true, data: [] };
    }

    // Récupérer les enfants du parent
    const liaisons = await query<{ eleve_id: string }>(
      `SELECT eleve_id FROM parent_eleves
       WHERE parent_account_id = $1 AND actif = true`,
      [profAccount.id]
    );

    if (liaisons.length === 0) {
      return { success: true, data: [] };
    }

    const eleveIds = liaisons.map((l) => l.eleve_id);
    const placeholders = eleveIds.map((_, i) => `$${i + 1}`).join(', ');

    // Vérifier si ces enfants ont des prises en charge actives
    const prisesEnCharge = await query<{
      eleve_id: string;
      statut: string;
      date_reponse: string | null;
      eleve_nom: string;
      eleve_prenom: string;
    }>(
      `SELECT pc.eleve_id, pc.statut, pc.date_reponse,
              e.nom as eleve_nom, e.prenom as eleve_prenom
       FROM prises_en_charge pc
       LEFT JOIN eleves e ON e.id = pc.eleve_id
       WHERE pc.eleve_id IN (${placeholders})
       AND pc.statut IN ('en_attente', 'accepte')`,
      eleveIds
    );

    const result = prisesEnCharge.map((pc) => ({
      eleve_id: pc.eleve_id,
      eleve_nom: pc.eleve_nom || '',
      eleve_prenom: pc.eleve_prenom || '',
      statut_prise_en_charge: pc.statut,
      date_debut: pc.date_reponse || undefined,
    }));

    return { success: true, data: result };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la vérification',
    };
  }
}
