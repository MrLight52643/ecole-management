'use server';

import { revalidatePath } from 'next/cache';
import { query, queryOne, execute } from '@/lib/db';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import { requireOrganisationId, getCurrentUserOrganisationType } from '@/lib/helpers/organisation';
import { getParentSubscriptionsForEleve, getAdminSubscriptionsForOrganisation, getSubscriptionsForUsers } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
import { logger } from '@/lib/utils/logger';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

export type SeanceDisponible = {
  date: string;
  jour: string;
  heure_debut: string | null;
  heure_fin: string | null;
};

export type AbsencePrevueAvecDetails = {
  id: string;
  eleve_id: string;
  classe_id: string;
  date: string;
  motif: string;
  statut: string;
  remarque: string | null;
  date_demande: string;
  date_traitement: string | null;
  eleve_prenom: string;
  eleve_nom: string;
  classe_nom: string | null;
  // null : aucune notification tracee (anterieure a l'accuse de lecture)
  vu_parent?: boolean | null;
};

const JOURS_SEMAINE = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

const NB_JOURS_PROPOSES = 28;

function formatDateLocale(date: Date): string {
  const mois = String(date.getMonth() + 1).padStart(2, '0');
  const jour = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${mois}-${jour}`;
}

/**
 * Récupère les classes d'un professeur (affectations actives)
 */
async function getClassesProfesseur(professeurId: string): Promise<string[]> {
  const affectations = await query<{ classe_id: string }>(
    `SELECT classe_id FROM affectations_profs_classes
     WHERE professeur_id = $1 AND actif = true AND date_fin IS NULL`,
    [professeurId]
  );

  return affectations.map(a => a.classe_id);
}

// =====================================================
// PARENT
// =====================================================

/**
 * Liste les prochaines séances de la classe d'un enfant
 * pour lesquelles le parent peut déclarer une absence
 */
export async function getProchainesSeances(eleveId: string): Promise<ActionResult<SeanceDisponible[]>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'parent') {
      return { success: false, error: 'Accès réservé aux parents' };
    }

    const enfant = await queryOne<{
      classe_id: string | null;
      jours_semaine: string[] | null;
      horaires_par_jour: Record<string, { debut?: string; fin?: string }> | null;
      horaire_debut: string | null;
      horaire_fin: string | null;
    }>(
      `SELECT e.classe_id, c.jours_semaine, c.horaires_par_jour, c.horaire_debut, c.horaire_fin
       FROM parent_eleves pe
       JOIN eleves e ON e.id = pe.eleve_id
       LEFT JOIN classes c ON c.id = e.classe_id
       WHERE pe.parent_account_id = $1 AND pe.eleve_id = $2 AND pe.actif = true AND e.actif = true`,
      [account.id, eleveId]
    );

    if (!enfant) {
      return { success: false, error: 'Enfant non trouvé' };
    }

    if (!enfant.classe_id) {
      return { success: false, error: "Cet élève n'est affecté à aucune classe" };
    }

    const jours = enfant.jours_semaine || [];
    if (jours.length === 0) {
      return { success: false, error: "Aucun jour de cours n'est défini pour cette classe" };
    }

    // Dates déjà déclarées ou déjà pointées : elles ne sont plus proposées
    const [demandes, presences] = await Promise.all([
      query<{ date: string }>(
        "SELECT date::text as date FROM absences_prevues WHERE eleve_id = $1 AND date >= CURRENT_DATE AND statut <> 'refuse'",
        [eleveId]
      ),
      query<{ date: string }>(
        'SELECT date::text as date FROM presences WHERE eleve_id = $1 AND date >= CURRENT_DATE',
        [eleveId]
      ),
    ]);

    const datesIndisponibles = new Set([
      ...demandes.map(d => d.date),
      ...presences.map(p => p.date),
    ]);

    const seances: SeanceDisponible[] = [];
    const aujourdhui = new Date();
    aujourdhui.setHours(0, 0, 0, 0);

    for (let i = 0; i < NB_JOURS_PROPOSES; i++) {
      const jourCourant = new Date(aujourdhui);
      jourCourant.setDate(aujourdhui.getDate() + i);

      const nomJour = JOURS_SEMAINE[jourCourant.getDay()];
      if (!jours.includes(nomJour)) continue;

      const dateStr = formatDateLocale(jourCourant);
      if (datesIndisponibles.has(dateStr)) continue;

      const horaires = enfant.horaires_par_jour?.[nomJour];

      seances.push({
        date: dateStr,
        jour: nomJour,
        heure_debut: horaires?.debut || enfant.horaire_debut,
        heure_fin: horaires?.fin || enfant.horaire_fin,
      });
    }

    return { success: true, data: seances };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des séances',
    };
  }
}

/**
 * Déclare l'absence prévue d'un enfant sur une séance
 * La demande reste sans effet tant qu'un prof ou un admin ne l'a pas validée
 */
export async function declarerAbsencePrevue(data: {
  eleve_id: string;
  date: string;
  motif: string;
}): Promise<ActionResult<{ id: string }>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'parent') {
      return { success: false, error: 'Accès réservé aux parents' };
    }

    const motif = data.motif.trim();
    if (motif.length < 3) {
      return { success: false, error: 'Le motif doit contenir au moins 3 caractères' };
    }

    const enfant = await queryOne<{
      prenom: string;
      nom: string;
      classe_id: string | null;
      organisation_id: string | null;
      jours_semaine: string[] | null;
    }>(
      `SELECT e.prenom, e.nom, e.classe_id, e.organisation_id, c.jours_semaine
       FROM parent_eleves pe
       JOIN eleves e ON e.id = pe.eleve_id
       LEFT JOIN classes c ON c.id = e.classe_id
       WHERE pe.parent_account_id = $1 AND pe.eleve_id = $2 AND pe.actif = true AND e.actif = true`,
      [account.id, data.eleve_id]
    );

    if (!enfant) {
      return { success: false, error: 'Enfant non trouvé' };
    }

    if (!enfant.classe_id) {
      return { success: false, error: "Cet élève n'est affecté à aucune classe" };
    }

    const aujourdhui = new Date();
    aujourdhui.setHours(0, 0, 0, 0);
    const dateSeance = new Date(`${data.date}T00:00:00`);

    if (Number.isNaN(dateSeance.getTime()) || dateSeance < aujourdhui) {
      return { success: false, error: 'La date doit être aujourd\'hui ou dans le futur' };
    }

    const nomJour = JOURS_SEMAINE[dateSeance.getDay()];
    if (!enfant.jours_semaine?.includes(nomJour)) {
      return { success: false, error: 'Aucun cours prévu ce jour pour cette classe' };
    }

    const presenceExistante = await queryOne<{ id: string }>(
      'SELECT id FROM presences WHERE eleve_id = $1 AND date = $2 AND classe_id = $3',
      [data.eleve_id, data.date, enfant.classe_id]
    );

    if (presenceExistante) {
      return { success: false, error: "L'appel a déjà été fait pour cette séance" };
    }

    const demandeExistante = await queryOne<{ id: string; statut: string }>(
      'SELECT id, statut FROM absences_prevues WHERE eleve_id = $1 AND date = $2',
      [data.eleve_id, data.date]
    );

    if (demandeExistante && demandeExistante.statut !== 'refuse') {
      return { success: false, error: 'Une demande existe déjà pour cette date' };
    }

    // Une demande refusee ne bloque pas une nouvelle demande sur la meme date
    if (demandeExistante) {
      await execute('DELETE FROM absences_prevues WHERE id = $1', [demandeExistante.id]);
    }

    const demande = await queryOne<{ id: string }>(
      `INSERT INTO absences_prevues (eleve_id, classe_id, parent_account_id, organisation_id, date, motif)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [data.eleve_id, enfant.classe_id, account.id, enfant.organisation_id, data.date, motif]
    );

    // Le contenu de la demande est dans la notification : pas besoin d'ouvrir l'app pour le lire
    const jour = dateSeance.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    const titre = `Absence annoncée – ${enfant.prenom} ${enfant.nom}`;
    const corps = `${jour.charAt(0).toUpperCase()}${jour.slice(1)} · Motif : ${motif}`;

    try {
      const profs = await query<{ user_id: string }>(
        `SELECT DISTINCT pa.user_id
         FROM affectations_profs_classes apc
         JOIN professeur_accounts pa ON pa.professeur_id = apc.professeur_id
         WHERE apc.classe_id = $1 AND apc.actif = true AND apc.date_fin IS NULL AND pa.actif = true`,
        [enfant.classe_id]
      );
      const profUserIds = profs.map((p) => p.user_id);
      const profSubscriptions = await getSubscriptionsForUsers(profUserIds);

      if (profSubscriptions.length > 0) {
        await sendPushToSubscriptions(profSubscriptions, {
          title: titre,
          body: corps,
          icon: '/icon-192x192.png',
          data: {
            type: 'absence',
            eleveId: data.eleve_id,
            url: '/prof/absences-prevues',
          },
        }).catch((error) => {
          logger.error('❌ [declarerAbsencePrevue] Erreur envoi notification prof:', error);
        });
      }

      if (enfant.organisation_id) {
        // Un admin qui est aussi prof de la classe a deja recu la notification prof
        const adminSubscriptions = (await getAdminSubscriptionsForOrganisation(enfant.organisation_id))
          .filter((s) => !profUserIds.includes(s.user_id));

        if (adminSubscriptions.length > 0) {
          await sendPushToSubscriptions(adminSubscriptions, {
            title: titre,
            body: corps,
            icon: '/icon-192x192.png',
            data: {
              type: 'absence',
              eleveId: data.eleve_id,
              url: '/admin/absences-prevues',
            },
          }).catch((error) => {
            logger.error('❌ [declarerAbsencePrevue] Erreur envoi notification admin:', error);
          });
        }
      }
    } catch (notifError) {
      logger.error('❌ [declarerAbsencePrevue] Erreur notification:', notifError);
    }

    revalidatePath('/parent/absences');
    revalidatePath('/prof/absences-prevues');
    revalidatePath('/admin/absences-prevues');

    return { success: true, data: demande as { id: string } };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la déclaration',
    };
  }
}

/**
 * Absences prévues des enfants du parent connecté
 * Inclut les demandes refusées avec la remarque éventuelle
 */
export async function getMesAbsencesPrevues(): Promise<ActionResult<AbsencePrevueAvecDetails[]>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'parent') {
      return { success: false, error: 'Accès réservé aux parents' };
    }

    const demandes = await query<AbsencePrevueAvecDetails>(
      `SELECT
         ap.id, ap.eleve_id, ap.classe_id, ap.date::text as date, ap.motif, ap.statut, ap.remarque,
         ap.date_demande, ap.date_traitement,
         e.prenom as eleve_prenom, e.nom as eleve_nom, c.nom as classe_nom
       FROM absences_prevues ap
       JOIN eleves e ON e.id = ap.eleve_id
       LEFT JOIN classes c ON c.id = ap.classe_id
       JOIN parent_eleves pe ON pe.eleve_id = ap.eleve_id AND pe.actif = true
       WHERE pe.parent_account_id = $1 AND ap.parent_account_id = $1
       ORDER BY ap.date DESC`,
      [account.id]
    );

    return { success: true, data: demandes };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des absences prévues',
    };
  }
}

/**
 * Annule une demande en attente (parent uniquement, sur ses propres demandes)
 */
export async function annulerAbsencePrevue(id: string): Promise<ActionResult> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'parent') {
      return { success: false, error: 'Accès réservé aux parents' };
    }

    const { rowCount } = await execute(
      `DELETE FROM absences_prevues
       WHERE id = $1 AND parent_account_id = $2 AND statut = 'en_attente'`,
      [id, account.id]
    );

    if (rowCount === 0) {
      return { success: false, error: 'Demande introuvable ou déjà traitée' };
    }

    revalidatePath('/parent/absences');
    revalidatePath('/prof/absences-prevues');
    revalidatePath('/admin/absences-prevues');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de l\'annulation',
    };
  }
}

// =====================================================
// PROF / ADMIN
// =====================================================

/**
 * Absences prévues à traiter et historique des demandes traitées
 * - Admin : toute l'organisation
 * - Professeur : uniquement les élèves de ses classes affectées
 */
export async function getAbsencesPrevues(): Promise<ActionResult<AbsencePrevueAvecDetails[]>> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin' && role !== 'professeur') {
      return { success: false, error: 'Accès réservé aux administrateurs et professeurs' };
    }

    const params: any[] = [await requireOrganisationId()];

    let sql = `
      SELECT
        ap.id, ap.eleve_id, ap.classe_id, ap.date::text as date, ap.motif, ap.statut, ap.remarque,
        ap.date_demande, ap.date_traitement,
        e.prenom as eleve_prenom, e.nom as eleve_nom, c.nom as classe_nom,
        (SELECT bool_or(n.clique_at IS NOT NULL) FROM notifications_envoyees n
         WHERE n.ref_id = ap.id AND n.eleve_id = ap.eleve_id) as vu_parent
      FROM absences_prevues ap
      JOIN eleves e ON e.id = ap.eleve_id
      LEFT JOIN classes c ON c.id = ap.classe_id
      WHERE ap.organisation_id = $1
    `;

    if (role === 'professeur') {
      const account = await getCurrentAccount();
      if (!account?.professeur_id) {
        return { success: false, error: 'Professeur non trouvé' };
      }

      const classeIds = await getClassesProfesseur(account.professeur_id);
      if (classeIds.length === 0) {
        return { success: true, data: [] };
      }

      const placeholders = classeIds.map((_, i) => `$${i + 2}`).join(', ');
      sql += ` AND ap.classe_id IN (${placeholders}) AND NOT ap.masque_prof`;
      params.push(...classeIds);
    }

    sql += ' ORDER BY ap.statut ASC, ap.date ASC';

    const demandes = await query<AbsencePrevueAvecDetails>(sql, params);

    return { success: true, data: demandes };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des absences prévues',
    };
  }
}

/**
 * Vérifie que l'utilisateur courant peut traiter la demande
 * (même organisation, et classe affectée s'il est professeur)
 */
async function getDemandeTraitable(id: string) {
  const role = await getCurrentUserRole();
  if (role !== 'admin' && role !== 'professeur') {
    return { erreur: 'Accès réservé aux administrateurs et professeurs' as const };
  }

  const account = await getCurrentAccount();
  if (!account) {
    return { erreur: 'Non authentifié' as const };
  }

  const organisationId = await requireOrganisationId();

  const demande = await queryOne<{
    id: string;
    eleve_id: string;
    classe_id: string;
    date: string;
    motif: string;
    statut: string;
    organisation_id: string | null;
  }>(
    `SELECT id, eleve_id, classe_id, date::text as date, motif, statut, organisation_id
     FROM absences_prevues WHERE id = $1`,
    [id]
  );

  if (!demande || demande.organisation_id !== organisationId) {
    return { erreur: 'Demande introuvable' as const };
  }

  if (demande.statut !== 'en_attente') {
    return { erreur: 'Cette demande a déjà été traitée' as const };
  }

  if (role === 'professeur') {
    // Cote Arabe la decision reste a l'admin, comme pour les justifications
    const organisationType = await getCurrentUserOrganisationType();
    if (organisationType !== 'coran') {
      return { erreur: 'La validation des absences prévues est réservée à l\'administration' as const };
    }

    if (!account.professeur_id) {
      return { erreur: 'Professeur non trouvé' as const };
    }

    const classeIds = await getClassesProfesseur(account.professeur_id);
    if (!classeIds.includes(demande.classe_id)) {
      return { erreur: 'Cet élève ne fait pas partie de vos classes' as const };
    }
  }

  return { account, role, demande, organisationId };
}

/**
 * Notifie le parent de la décision prise sur sa demande
 */
async function notifierParent(eleveId: string, title: string, body: string, url: string, refId: string) {
  try {
    const subscriptions = await getParentSubscriptionsForEleve(eleveId);

    if (subscriptions.length > 0) {
      await sendPushToSubscriptions(subscriptions, {
        title,
        body,
        icon: '/icon-192x192.png',
        data: { type: 'absence', eleveId, url, refId },
      }).catch((error) => {
        logger.error('❌ [absences-prevues] Erreur envoi notification parent:', error);
      });
    }
  } catch (notifError) {
    logger.error('❌ [absences-prevues] Erreur notification:', notifError);
  }
}

/**
 * Valide une absence prévue : l'absence devient effective
 * La présence est créée (ou mise à jour) en absent justifié
 */
export async function validerAbsencePrevue(id: string, remarque: string): Promise<ActionResult> {
  try {
    const verification = await getDemandeTraitable(id);
    if ('erreur' in verification) {
      return { success: false, error: verification.erreur };
    }

    const { account, role, demande, organisationId } = verification;

    const presence = await queryOne<{ id: string }>(
      `INSERT INTO presences (eleve_id, classe_id, professeur_id, date, statut, justifie, motif_justification, date_justification, organisation_id)
       VALUES ($1, $2, $3, $4, 'absent', true, $5, now(), $6)
       ON CONFLICT (eleve_id, date, classe_id) DO UPDATE
         SET statut = 'absent',
             justifie = true,
             motif_justification = EXCLUDED.motif_justification,
             date_justification = now(),
             updated_at = now()
       RETURNING id`,
      [
        demande.eleve_id,
        demande.classe_id,
        role === 'professeur' ? account.professeur_id : null,
        demande.date,
        demande.motif,
        organisationId,
      ]
    );

    const remarqueNettoyee = remarque.trim();

    await execute(
      `UPDATE absences_prevues
       SET statut = 'valide', date_traitement = now(), valideur_id = $2, presence_id = $3, remarque = $4, updated_at = now()
       WHERE id = $1`,
      [id, account.id, presence?.id || null, remarqueNettoyee || null]
    );

    await notifierParent(
      demande.eleve_id,
      'Absence validée',
      remarqueNettoyee
        ? `Absence du ${new Date(`${demande.date}T00:00:00`).toLocaleDateString('fr-FR')} acceptée : ${remarqueNettoyee}`
        : `L'absence du ${new Date(`${demande.date}T00:00:00`).toLocaleDateString('fr-FR')} a été acceptée`,
      '/parent/absences',
      id
    );

    revalidatePath('/parent/absences');
    revalidatePath('/prof/absences-prevues');
    revalidatePath('/admin/absences-prevues');
    revalidatePath('/admin/presences');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la validation',
    };
  }
}

/**
 * Refuse une absence prévue : la demande est conservée en statut 'refuse'
 * pour que le parent retrouve la remarque dans son historique
 */
export async function refuserAbsencePrevue(id: string, raison: string): Promise<ActionResult> {
  try {
    const verification = await getDemandeTraitable(id);
    if ('erreur' in verification) {
      return { success: false, error: verification.erreur };
    }

    const { account, demande } = verification;

    const motifRefus = raison.trim();

    await execute(
      `UPDATE absences_prevues
       SET statut = 'refuse', date_traitement = now(), valideur_id = $2, remarque = $3, updated_at = now()
       WHERE id = $1`,
      [id, account.id, motifRefus || null]
    );

    await notifierParent(
      demande.eleve_id,
      'Absence refusée',
      motifRefus
        ? `Absence du ${new Date(`${demande.date}T00:00:00`).toLocaleDateString('fr-FR')} refusée : ${motifRefus}`
        : `L'absence du ${new Date(`${demande.date}T00:00:00`).toLocaleDateString('fr-FR')} a été refusée`,
      '/parent/absences',
      id
    );

    revalidatePath('/parent/absences');
    revalidatePath('/prof/absences-prevues');
    revalidatePath('/admin/absences-prevues');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors du refus',
    };
  }
}

/**
 * Supprime une absence prévue validée de l'historique.
 * - Admin : suppression en base (la présence 'absent' créée à la validation reste)
 * - Professeur : masquée de son historique uniquement, l'admin la voit toujours
 */
export async function supprimerAbsencePrevue(id: string): Promise<ActionResult> {
  try {
    const role = await getCurrentUserRole();
    if (role !== 'admin' && role !== 'professeur') {
      return { success: false, error: 'Accès réservé aux administrateurs et professeurs' };
    }

    const organisationId = await requireOrganisationId();

    const demande = await queryOne<{ statut: string; classe_id: string | null }>(
      'SELECT statut, classe_id FROM absences_prevues WHERE id = $1 AND organisation_id = $2',
      [id, organisationId]
    );

    if (!demande) {
      return { success: false, error: 'Demande introuvable' };
    }

    if (demande.statut !== 'valide') {
      return { success: false, error: 'Seules les absences validées peuvent être supprimées' };
    }

    if (role === 'admin') {
      await execute('DELETE FROM absences_prevues WHERE id = $1', [id]);
    } else {
      const account = await getCurrentAccount();
      if (!account?.professeur_id) {
        return { success: false, error: 'Professeur non trouvé' };
      }

      const classeIds = await getClassesProfesseur(account.professeur_id);
      if (!demande.classe_id || !classeIds.includes(demande.classe_id)) {
        return { success: false, error: 'Accès non autorisé' };
      }

      await execute('UPDATE absences_prevues SET masque_prof = true WHERE id = $1', [id]);
    }

    revalidatePath('/admin/absences-prevues');
    revalidatePath('/prof/absences-prevues');

    return { success: true };
  } catch (error) {
    logger.error('Erreur supprimerAbsencePrevue:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression',
    };
  }
}
