'use server';

import { revalidatePath } from 'next/cache';
import { query, queryOne, execute } from '@/lib/db';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import { getCurrentUserOrganisationId, getCurrentUserOrganisationType, requireOrganisationId } from '@/lib/helpers/organisation';
import { getParentSubscriptionsForEleve } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
import { logger } from '@/lib/utils/logger';
import { dateLocale } from '@/lib/utils/dates';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

// Types pour les récitations
export type NoteRecitation = 'a_refaire' | 'assez_bien' | 'bien' | 'tres_bien' | 'excellent';

export type Recitation = {
  id: string;
  eleve_id: string;
  professeur_id: string;
  classe_id: string;
  sourate_debut_numero: number;
  sourate_debut_nom: string;
  sourate_fin_numero: number;
  sourate_fin_nom: string;
  verset_debut: number;
  verset_fin: number;
  note: NoteRecitation;
  remarque: string | null;
  date_recitation: string;
  created_at: string;
  updated_at: string;
};

export type RecitationAvecDetails = Recitation & {
  eleve: { prenom: string; nom: string } | null;
  professeur: { nom: string; prenom: string } | null;
  classe: { nom: string } | null;
};

export type DerniereProgression = {
  sourate_debut_numero: number;
  sourate_debut_nom: string;
  sourate_fin_numero: number;
  sourate_fin_nom: string;
  dernier_verset_fin: number;
};

// Types pour les évaluations arabe
export type EvaluationArabe = {
  id: string;
  eleve_id: string;
  professeur_id: string;
  classe_id: string;
  date_evaluation: string;
  appreciation: string;
  commentaire: string | null;
  created_at: string;
  updated_at: string;
  organisation_id: string | null;
};

export type EvaluationArabeAvecDetails = EvaluationArabe & {
  eleve: { prenom: string; nom: string } | null;
  professeur: { nom: string; prenom: string } | null;
  classe: { nom: string } | null;
};

// Type unifié pour affichage
export type RecitationOuEvaluation =
  | (RecitationAvecDetails & { type: 'coran' })
  | (EvaluationArabeAvecDetails & { type: 'arabe' });

// =====================================================
// CRÉATION RÉCITATION (Professeur)
// =====================================================

/**
 * Créer une nouvelle récitation pour un élève
 */
export async function creerRecitation(data: {
  eleveId: string;
  classeId: string;
  sourateDebutNumero: number;
  sourateDebutNom: string;
  sourateFinNumero: number;
  sourateFinNom: string;
  versetDebut: number;
  versetFin: number;
  note: NoteRecitation;
  remarque?: string;
  devoirId?: string;
  punition?: { type: 'petite' | 'grosse'; description: string };
}): Promise<ActionResult<Recitation>> {
  try {
    logger.log('🚀 [creerRecitation] Début création récitation:', data);

    const account = await getCurrentAccount();
    if (!account) {
      logger.error('❌ [creerRecitation] Non authentifié');
      return { success: false, error: 'Non authentifié' };
    }
    logger.log('🔍 [creerRecitation] Account:', account);

    const role = await getCurrentUserRole();
    logger.log('🔍 [creerRecitation] Role:', role);

    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    // Utiliser directement professeur_id de professeur_accounts
    let professeurId = account.professeur_id;
    logger.log('🔍 [creerRecitation] Professeur ID (depuis account):', professeurId);

    if (!professeurId && role === 'professeur') {
      logger.error('❌ [creerRecitation] professeur_id manquant dans professeur_accounts');
      return { success: false, error: 'Profil professeur non trouvé' };
    }

    // Vérifier que le professeur est bien affecté à cette classe (si professeur)
    if (role === 'professeur') {
      const affectation = await queryOne<{ id: string }>(
        `SELECT id FROM affectations_profs_classes
         WHERE professeur_id = $1 AND classe_id = $2 AND actif = true`,
        [professeurId, data.classeId]
      );

      logger.log('🔍 [creerRecitation] Affectation:', affectation);

      if (!affectation) {
        logger.error('❌ [creerRecitation] Pas affecté à cette classe');
        return { success: false, error: 'Vous n\'êtes pas affecté à cette classe' };
      }
    }

    // Admin sans profil professeur : rattacher la récitation au prof de la classe
    if (!professeurId) {
      const profClasse = await queryOne<{ professeur_id: string }>(
        `SELECT professeur_id FROM affectations_profs_classes
         WHERE classe_id = $1 AND actif = true
         LIMIT 1`,
        [data.classeId]
      );

      if (!profClasse) {
        logger.error('❌ [creerRecitation] Aucun professeur affecté à la classe');
        return { success: false, error: 'Aucun professeur affecté à cette classe' };
      }

      professeurId = profClasse.professeur_id;
    }

    // Validations
    if (data.sourateDebutNumero < 1 || data.sourateDebutNumero > 114) {
      return { success: false, error: 'Numéro de sourate de début invalide (1-114)' };
    }

    if (data.sourateFinNumero < 1 || data.sourateFinNumero > 114) {
      return { success: false, error: 'Numéro de sourate de fin invalide (1-114)' };
    }

    if (data.sourateFinNumero < data.sourateDebutNumero) {
      return { success: false, error: 'La sourate de fin doit être >= à la sourate de début' };
    }

    if (data.versetDebut < 1) {
      return { success: false, error: 'Verset de début invalide' };
    }

    if (data.versetFin < 1) {
      return { success: false, error: 'Verset de fin invalide' };
    }

    // Si même sourate, vérifier que verset_fin >= verset_debut
    if (data.sourateDebutNumero === data.sourateFinNumero && data.versetFin < data.versetDebut) {
      return { success: false, error: 'Verset de fin doit être >= verset de début pour une même sourate' };
    }

    // Récupérer l'organisation
    const organisationId = await getCurrentUserOrganisationId();
    logger.log('🔍 [creerRecitation] Organisation ID:', organisationId);

    logger.log('📝 [creerRecitation] Données à insérer');

    // Vérifier que le devoir honoré appartient bien à cet élève (si fourni)
    if (data.devoirId) {
      const devoir = await queryOne<{ id: string }>(
        `SELECT id FROM recitations_devoirs WHERE id = $1 AND eleve_id = $2 AND statut = 'a_faire'`,
        [data.devoirId, data.eleveId]
      );

      if (!devoir) {
        return { success: false, error: 'Devoir introuvable ou déjà honoré' };
      }
    }

    // Créer la récitation
    logger.log('⏳ [creerRecitation] Insertion dans PostgreSQL...');
    const recitation = await queryOne<Recitation>(
      `INSERT INTO recitations_coran (
        eleve_id, professeur_id, classe_id, sourate_debut_numero, sourate_debut_nom,
        sourate_fin_numero, sourate_fin_nom, verset_debut, verset_fin, note, remarque, organisation_id, devoir_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *`,
      [
        data.eleveId,
        professeurId,
        data.classeId,
        data.sourateDebutNumero,
        data.sourateDebutNom,
        data.sourateFinNumero,
        data.sourateFinNom,
        data.versetDebut,
        data.versetFin,
        data.note,
        data.remarque || null,
        organisationId || null,
        data.devoirId || null,
      ]
    );

    if (!recitation) {
      throw new Error('Échec de la création de la récitation');
    }

    // Punition saisie par le prof quand la recitation est a refaire
    if (data.note === 'a_refaire' && data.punition?.description.trim()) {
      await execute(
        `INSERT INTO punitions (
          eleve_id, recitation_id, type_punition, seuil_atteint, description, statut, date_punition, organisation_id
        ) VALUES ($1, $2, $3, 0, $4, 'en_attente', CURRENT_DATE, $5)`,
        [
          data.eleveId,
          recitation.id,
          data.punition.type,
          data.punition.description.trim(),
          organisationId || null,
        ]
      );
    }

    // Marquer le devoir comme honoré
    if (data.devoirId) {
      await execute(
        `UPDATE recitations_devoirs SET statut = 'fait', updated_at = now() WHERE id = $1`,
        [data.devoirId]
      );
    }

    logger.log('✅ [creerRecitation] Récitation créée:', recitation);

    // Envoyer notification push aux parents
    const eleve = await queryOne<{ nom: string; prenom: string }>(
      `SELECT nom, prenom FROM eleves WHERE id = $1`,
      [data.eleveId]
    );

    if (eleve) {
      const eleveNom = `${eleve.prenom} ${eleve.nom}`;
      const subscriptions = await getParentSubscriptionsForEleve(data.eleveId);

      if (subscriptions.length > 0) {
        const notifBody = `a récité ${data.sourateDebutNom} (v.${data.versetDebut}-${data.versetFin}) - Note: ${data.note}`;

        await sendPushToSubscriptions(subscriptions, {
          title: `Nouvelle récitation - ${eleveNom}`,
          body: notifBody,
          icon: '/icon-192x192.png',
          data: {
            type: 'recitation',
            eleveId: data.eleveId,
            url: `/parent/enfants/${data.eleveId}`,
          },
        }).catch((error) => {
          logger.error('[creerRecitation] Erreur envoi notification:', error);
        });
      }
    }

    revalidatePath('/prof/recitations');
    revalidatePath(`/prof/eleves/${data.eleveId}`);
    revalidatePath(`/parent/enfants/${data.eleveId}`);

    return {
      success: true,
      data: recitation as Recitation,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la création',
    };
  }
}

// =====================================================
// LECTURE RÉCITATIONS
// =====================================================

/**
 * Récupérer les récitations d'un élève (Professeur ou Parent)
 */
export async function getRecitationsEleve(
  eleveId: string,
  options?: {
    limit?: number;
    sourateNumero?: number;
  }
): Promise<ActionResult<RecitationAvecDetails[]>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (!role) {
      return { success: false, error: 'Rôle non défini' };
    }

    // Vérifier accès selon le rôle
    if (role === 'parent') {
      const liaison = await queryOne<{ id: string }>(
        `SELECT id FROM parent_eleves
         WHERE parent_account_id = $1 AND eleve_id = $2 AND actif = true`,
        [account.id, eleveId]
      );

      if (!liaison) {
        return { success: false, error: 'Accès refusé' };
      }
    } else if (role === 'professeur') {
      // Vérifier que l'élève est dans une classe du professeur
      const affData = await queryOne<{ classe_id: string | null }>(
        `SELECT classe_id FROM eleves WHERE id = $1`,
        [eleveId]
      );

      if (!affData?.classe_id) {
        return { success: false, error: 'Élève sans classe' };
      }

      const profAffectation = await queryOne<{ id: string }>(
        `SELECT id FROM affectations_profs_classes
         WHERE professeur_id = $1 AND classe_id = $2 AND actif = true`,
        [account.professeur_id!, affData.classe_id]
      );

      if (!profAffectation) {
        return { success: false, error: 'Accès refusé' };
      }
    }

    // Construire la query
    let sql = `
      SELECT r.*,
        json_build_object('prenom', e.prenom, 'nom', e.nom) as eleve,
        json_build_object('nom', p.nom, 'prenom', p.prenom) as professeur,
        json_build_object('nom', c.nom) as classe
      FROM recitations_coran r
      LEFT JOIN eleves e ON e.id = r.eleve_id
      LEFT JOIN professeurs p ON p.id = r.professeur_id
      LEFT JOIN classes c ON c.id = r.classe_id
      WHERE r.eleve_id = $1
    `;
    const params: unknown[] = [eleveId];
    let paramIndex = 2;

    if (options?.sourateNumero) {
      sql += ` AND r.sourate_numero = $${paramIndex++}`;
      params.push(options.sourateNumero);
    }

    sql += ` ORDER BY r.date_recitation DESC`;

    if (options?.limit) {
      sql += ` LIMIT $${paramIndex++}`;
      params.push(options.limit);
    }

    const recitations = await query<RecitationAvecDetails>(sql, params);

    return {
      success: true,
      data: recitations as RecitationAvecDetails[],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

/**
 * Récupérer les récitations d'une classe (Professeur)
 */
export async function getRecitationsClasse(
  classeId: string,
  options?: {
    dateDebut?: string;
    dateFin?: string;
  }
): Promise<ActionResult<RecitationAvecDetails[]>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    // Vérifier affectation si professeur
    if (role === 'professeur') {
      const affectation = await queryOne<{ id: string }>(
        `SELECT id FROM affectations_profs_classes
         WHERE professeur_id = $1 AND classe_id = $2 AND actif = true`,
        [account.professeur_id!, classeId]
      );

      if (!affectation) {
        return { success: false, error: 'Accès refusé' };
      }
    }

    let sql = `
      SELECT r.*,
        json_build_object('prenom', e.prenom, 'nom', e.nom) as eleve,
        json_build_object('nom', p.nom, 'prenom', p.prenom) as professeur,
        json_build_object('nom', c.nom) as classe
      FROM recitations_coran r
      LEFT JOIN eleves e ON e.id = r.eleve_id
      LEFT JOIN professeurs p ON p.id = r.professeur_id
      LEFT JOIN classes c ON c.id = r.classe_id
      WHERE r.classe_id = $1
    `;
    const params: unknown[] = [classeId];
    let paramIndex = 2;

    if (options?.dateDebut) {
      sql += ` AND r.date_recitation >= $${paramIndex++}`;
      params.push(options.dateDebut);
    }
    if (options?.dateFin) {
      sql += ` AND r.date_recitation <= $${paramIndex++}`;
      params.push(options.dateFin);
    }

    sql += ` ORDER BY r.date_recitation DESC`;

    const recitations = await query<RecitationAvecDetails>(sql, params);

    return {
      success: true,
      data: recitations as RecitationAvecDetails[],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

// =====================================================
// MÉMOIRE PROGRESSION
// =====================================================

/**
 * Récupérer la dernière progression d'un élève pour suggérer la suite
 */
export async function getDerniereProgression(
  eleveId: string
): Promise<ActionResult<DerniereProgression | null>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    // Appeler la fonction PostgreSQL
    const data = await query<DerniereProgression>(
      `SELECT * FROM get_derniere_progression_eleve($1)`,
      [eleveId]
    );

    // Si aucune progression trouvée, retourner null
    if (!data || data.length === 0) {
      return { success: true, data: null };
    }

    return {
      success: true,
      data: data[0] as DerniereProgression,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

// =====================================================
// DEVOIRS DE RÉCITATION (assignation à l'avance)
// =====================================================

export type StatutDevoirRecitation = 'a_faire' | 'fait';

export type DevoirRecitation = {
  id: string;
  eleve_id: string;
  classe_id: string;
  professeur_id: string;
  sourate_debut_numero: number;
  sourate_debut_nom: string;
  sourate_fin_numero: number;
  sourate_fin_nom: string;
  verset_debut: number;
  verset_fin: number;
  consignes: string | null;
  date_prevue: string;
  statut: StatutDevoirRecitation;
  created_at: string;
  updated_at: string;
};

export type DevoirRecitationAvecDetails = DevoirRecitation & {
  eleve: { prenom: string; nom: string } | null;
  classe: { nom: string } | null;
};

/**
 * Assigner un devoir de récitation à un élève (ex: pour la semaine prochaine)
 */
export type PlageSourate = {
  sourateDebutNumero: number;
  sourateDebutNom: string;
  sourateFinNumero: number;
  sourateFinNom: string;
  versetDebut: number;
  versetFin: number;
};

function validerPlages(plages: PlageSourate[]): string | null {
  if (plages.length === 0) {
    return 'Sélectionnez au moins une sourate';
  }

  for (const plage of plages) {
    if (plage.sourateFinNumero < plage.sourateDebutNumero) {
      return 'La sourate de fin doit être >= à la sourate de début';
    }

    if (plage.versetDebut < 1 || plage.versetFin < 1) {
      return 'Versets invalides';
    }

    if (plage.sourateDebutNumero === plage.sourateFinNumero && plage.versetFin < plage.versetDebut) {
      return 'Verset de fin doit être >= verset de début pour une même sourate';
    }
  }

  return null;
}

// Corps de la notification push : "An-Nas (v.1-6), Al-Kafirun (v.1-6)"
function resumePlages(plages: PlageSourate[]): string {
  return plages
    .map((plage) =>
      plage.sourateDebutNumero === plage.sourateFinNumero
        ? `${plage.sourateDebutNom} (v.${plage.versetDebut}-${plage.versetFin})`
        : `${plage.sourateDebutNom} (v.${plage.versetDebut}) à ${plage.sourateFinNom} (v.${plage.versetFin})`
    )
    .join(', ');
}

export async function creerDevoirRecitation(data: {
  eleveId: string;
  classeId: string;
  plages: PlageSourate[];
  datePrevue: string;
  consignes?: string;
}): Promise<ActionResult<DevoirRecitation[]>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    let professeurId = account.professeur_id;

    if (role === 'professeur') {
      if (!professeurId) {
        return { success: false, error: 'Profil professeur non trouvé' };
      }

      const affectation = await queryOne<{ id: string }>(
        `SELECT id FROM affectations_profs_classes
         WHERE professeur_id = $1 AND classe_id = $2 AND actif = true`,
        [professeurId, data.classeId]
      );

      if (!affectation) {
        return { success: false, error: "Vous n'êtes pas affecté à cette classe" };
      }
    }

    if (!professeurId) {
      const profClasse = await queryOne<{ professeur_id: string }>(
        `SELECT professeur_id FROM affectations_profs_classes
         WHERE classe_id = $1 AND actif = true
         LIMIT 1`,
        [data.classeId]
      );

      if (!profClasse) {
        return { success: false, error: 'Aucun professeur affecté à cette classe' };
      }

      professeurId = profClasse.professeur_id;
    }

    const erreurPlages = validerPlages(data.plages);
    if (erreurPlages) {
      return { success: false, error: erreurPlages };
    }

    const organisationId = await getCurrentUserOrganisationId();

    // Une ligne par sourate : les sourates d'un devoir peuvent ne pas se suivre
    const devoirs: DevoirRecitation[] = [];

    for (const plage of data.plages) {
      const devoir = await queryOne<DevoirRecitation>(
        `INSERT INTO recitations_devoirs (
          eleve_id, classe_id, professeur_id, sourate_debut_numero, sourate_debut_nom,
          sourate_fin_numero, sourate_fin_nom, verset_debut, verset_fin, consignes, date_prevue, organisation_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        RETURNING *`,
        [
          data.eleveId,
          data.classeId,
          professeurId,
          plage.sourateDebutNumero,
          plage.sourateDebutNom,
          plage.sourateFinNumero,
          plage.sourateFinNom,
          plage.versetDebut,
          plage.versetFin,
          data.consignes || null,
          data.datePrevue,
          organisationId || null,
        ]
      );

      if (!devoir) {
        throw new Error('Échec de la création du devoir');
      }

      devoirs.push(devoir);
    }

    // Notifier le parent du devoir donné (une seule notification, toutes sourates confondues)
    const eleve = await queryOne<{ nom: string; prenom: string }>(
      `SELECT nom, prenom FROM eleves WHERE id = $1`,
      [data.eleveId]
    );

    if (eleve) {
      const subscriptions = await getParentSubscriptionsForEleve(data.eleveId);

      if (subscriptions.length > 0) {
        await sendPushToSubscriptions(subscriptions, {
          title: `Devoir de récitation - ${eleve.prenom} ${eleve.nom}`,
          body: `À réviser pour le ${new Date(`${data.datePrevue}T00:00:00`).toLocaleDateString('fr-FR')} : ${resumePlages(data.plages)}`,
          icon: '/icon-192x192.png',
          data: {
            type: 'recitation',
            eleveId: data.eleveId,
            url: `/parent/enfants/${data.eleveId}`,
          },
        }).catch((error) => {
          logger.error('[creerDevoirRecitation] Erreur envoi notification:', error);
        });
      }
    }

    revalidatePath('/prof/recitations');
    revalidatePath(`/prof/eleves/${data.eleveId}`);
    revalidatePath(`/parent/enfants/${data.eleveId}`);

    return { success: true, data: devoirs };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la création du devoir',
    };
  }
}

/**
 * Assigner le meme devoir de recitation a plusieurs eleves d'une classe en une fois
 */
export async function creerDevoirsRecitationClasse(data: {
  eleveIds: string[];
  classeId: string;
  plages: PlageSourate[];
  datePrevue: string;
  consignes?: string;
}): Promise<ActionResult<{ count: number }>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    if (data.eleveIds.length === 0) {
      return { success: false, error: 'Sélectionnez au moins un élève' };
    }

    let professeurId = account.professeur_id;

    if (role === 'professeur') {
      if (!professeurId) {
        return { success: false, error: 'Profil professeur non trouvé' };
      }

      const affectation = await queryOne<{ id: string }>(
        `SELECT id FROM affectations_profs_classes
         WHERE professeur_id = $1 AND classe_id = $2 AND actif = true`,
        [professeurId, data.classeId]
      );

      if (!affectation) {
        return { success: false, error: "Vous n'êtes pas affecté à cette classe" };
      }
    }

    if (!professeurId) {
      const profClasse = await queryOne<{ professeur_id: string }>(
        `SELECT professeur_id FROM affectations_profs_classes
         WHERE classe_id = $1 AND actif = true
         LIMIT 1`,
        [data.classeId]
      );

      if (!profClasse) {
        return { success: false, error: 'Aucun professeur affecté à cette classe' };
      }

      professeurId = profClasse.professeur_id;
    }

    const erreurPlages = validerPlages(data.plages);
    if (erreurPlages) {
      return { success: false, error: erreurPlages };
    }

    const organisationId = await getCurrentUserOrganisationId();

    // Ne garder que les élèves réellement rattachés à cette classe
    const eleves = await query<{ id: string; nom: string; prenom: string }>(
      `SELECT id, nom, prenom FROM eleves
       WHERE id = ANY($1::uuid[]) AND classe_id = $2 AND actif = true`,
      [data.eleveIds, data.classeId]
    );

    if (eleves.length === 0) {
      return { success: false, error: 'Aucun élève valide dans cette classe' };
    }

    // Une ligne par élève et par sourate : les sourates d'un devoir peuvent ne pas se suivre
    let count = 0;

    for (const plage of data.plages) {
      const result = await execute(
        `INSERT INTO recitations_devoirs (
          eleve_id, classe_id, professeur_id, sourate_debut_numero, sourate_debut_nom,
          sourate_fin_numero, sourate_fin_nom, verset_debut, verset_fin, consignes, date_prevue, organisation_id
        )
        SELECT eleve_id, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12
        FROM unnest($1::uuid[]) AS eleve_id`,
        [
          eleves.map((e) => e.id),
          data.classeId,
          professeurId,
          plage.sourateDebutNumero,
          plage.sourateDebutNom,
          plage.sourateFinNumero,
          plage.sourateFinNom,
          plage.versetDebut,
          plage.versetFin,
          data.consignes || null,
          data.datePrevue,
          organisationId || null,
        ]
      );

      count += result.rowCount;
    }

    // Notifier les parents de chaque élève concerné (une seule notification, toutes sourates confondues)
    const resume = resumePlages(data.plages);

    for (const eleve of eleves) {
      const subscriptions = await getParentSubscriptionsForEleve(eleve.id);

      if (subscriptions.length > 0) {
        await sendPushToSubscriptions(subscriptions, {
          title: `Devoir de récitation - ${eleve.prenom} ${eleve.nom}`,
          body: `À réviser pour le ${new Date(`${data.datePrevue}T00:00:00`).toLocaleDateString('fr-FR')} : ${resume}`,
          icon: '/icon-192x192.png',
          data: {
            type: 'recitation',
            eleveId: eleve.id,
            url: `/parent/enfants/${eleve.id}`,
          },
        }).catch((error) => {
          logger.error('[creerDevoirsRecitationClasse] Erreur envoi notification:', error);
        });
      }

      revalidatePath(`/prof/eleves/${eleve.id}`);
      revalidatePath(`/parent/enfants/${eleve.id}`);
    }

    revalidatePath('/prof/recitations');

    return { success: true, data: { count } };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la création des devoirs',
    };
  }
}

/**
 * Devoirs de récitation d'une classe (à faire + faits)
 * - Admin : toute classe de son organisation
 * - Professeur : uniquement ses classes affectées
 */
export async function getDevoirsRecitationClasse(
  classeId: string
): Promise<ActionResult<DevoirRecitationAvecDetails[]>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    if (role === 'professeur') {
      const affectation = await queryOne<{ id: string }>(
        `SELECT id FROM affectations_profs_classes
         WHERE professeur_id = $1 AND classe_id = $2 AND actif = true`,
        [account.professeur_id!, classeId]
      );

      if (!affectation) {
        return { success: false, error: 'Accès refusé' };
      }
    }

    const devoirs = await query<DevoirRecitationAvecDetails>(
      `SELECT d.*,
        json_build_object('prenom', e.prenom, 'nom', e.nom) as eleve,
        json_build_object('nom', c.nom) as classe
       FROM recitations_devoirs d
       LEFT JOIN eleves e ON e.id = d.eleve_id
       LEFT JOIN classes c ON c.id = d.classe_id
       WHERE d.classe_id = $1
       ORDER BY d.statut ASC, d.date_prevue ASC`,
      [classeId]
    );

    return { success: true, data: devoirs };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des devoirs',
    };
  }
}

/**
 * Devoir de récitation actif d'un élève, pour préremplir le formulaire le jour J
 * Renvoie le devoir "à faire" le plus ancien (le plus en retard en priorité)
 */
export async function getDevoirActifPourEleve(
  eleveId: string
): Promise<ActionResult<DevoirRecitation | null>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    const devoir = await queryOne<DevoirRecitation>(
      `SELECT * FROM recitations_devoirs
       WHERE eleve_id = $1 AND statut = 'a_faire'
       ORDER BY date_prevue ASC
       LIMIT 1`,
      [eleveId]
    );

    return { success: true, data: devoir };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération du devoir',
    };
  }
}

/**
 * Modifier un devoir de récitation non encore honoré
 */
export async function modifierDevoirRecitation(
  devoirId: string,
  data: {
    sourateDebutNumero?: number;
    sourateDebutNom?: string;
    sourateFinNumero?: number;
    sourateFinNom?: string;
    versetDebut?: number;
    versetFin?: number;
    datePrevue?: string;
    consignes?: string;
  }
): Promise<ActionResult<DevoirRecitation>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    const devoir = await queryOne<DevoirRecitation>(
      `UPDATE recitations_devoirs SET
        sourate_debut_numero = COALESCE($2, sourate_debut_numero),
        sourate_debut_nom = COALESCE($3, sourate_debut_nom),
        sourate_fin_numero = COALESCE($4, sourate_fin_numero),
        sourate_fin_nom = COALESCE($5, sourate_fin_nom),
        verset_debut = COALESCE($6, verset_debut),
        verset_fin = COALESCE($7, verset_fin),
        date_prevue = COALESCE($8, date_prevue),
        consignes = COALESCE($9, consignes),
        updated_at = now()
       WHERE id = $1 AND statut = 'a_faire'
       RETURNING *`,
      [
        devoirId,
        data.sourateDebutNumero ?? null,
        data.sourateDebutNom ?? null,
        data.sourateFinNumero ?? null,
        data.sourateFinNom ?? null,
        data.versetDebut ?? null,
        data.versetFin ?? null,
        data.datePrevue ?? null,
        data.consignes ?? null,
      ]
    );

    if (!devoir) {
      return { success: false, error: 'Devoir introuvable ou déjà honoré' };
    }

    revalidatePath('/prof/recitations');

    return { success: true, data: devoir };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la modification',
    };
  }
}

/**
 * Supprimer un devoir de récitation
 */
export async function supprimerDevoirRecitation(devoirId: string): Promise<ActionResult<void>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    await execute(`DELETE FROM recitations_devoirs WHERE id = $1`, [devoirId]);

    revalidatePath('/prof/recitations');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression',
    };
  }
}

// =====================================================
// MODIFICATION / SUPPRESSION
// =====================================================

/**
 * Modifier une récitation existante
 */
export async function modifierRecitation(
  recitationId: string,
  data: {
    eleveId?: string;
    sourateDebutNumero?: number;
    sourateDebutNom?: string;
    sourateFinNumero?: number;
    sourateFinNom?: string;
    versetDebut?: number;
    versetFin?: number;
    note?: NoteRecitation;
    remarque?: string;
  }
): Promise<ActionResult<Recitation>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    const recData = await queryOne<{ professeur_id: string; eleve_id: string; classe_id: string; devoir_id: string | null }>(
      `SELECT professeur_id, eleve_id, classe_id, devoir_id FROM recitations_coran WHERE id = $1`,
      [recitationId]
    );

    if (!recData) {
      return { success: false, error: 'Récitation introuvable' };
    }

    // Vérifier que la récitation appartient au professeur (si professeur)
    if (role === 'professeur' && recData.professeur_id !== account.professeur_id) {
      return { success: false, error: 'Accès refusé' };
    }

    const changementEleve = data.eleveId !== undefined && data.eleveId !== recData.eleve_id;

    // Le nouvel élève doit appartenir à la même classe
    if (changementEleve) {
      const eleve = await queryOne<{ id: string }>(
        `SELECT id FROM eleves WHERE id = $1 AND classe_id = $2`,
        [data.eleveId, recData.classe_id]
      );

      if (!eleve) {
        return { success: false, error: 'Élève introuvable dans cette classe' };
      }
    }

    const setClauses: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (changementEleve) {
      setClauses.push(`eleve_id = $${paramIndex++}`);
      params.push(data.eleveId);

      // Le devoir honoré appartenait à l'ancien élève : le détacher
      if (recData.devoir_id) {
        setClauses.push(`devoir_id = NULL`);
      }
    }

    if (data.sourateDebutNumero !== undefined) {
      setClauses.push(`sourate_debut_numero = $${paramIndex++}`);
      params.push(data.sourateDebutNumero);
    }
    if (data.sourateDebutNom !== undefined) {
      setClauses.push(`sourate_debut_nom = $${paramIndex++}`);
      params.push(data.sourateDebutNom);
    }
    if (data.sourateFinNumero !== undefined) {
      setClauses.push(`sourate_fin_numero = $${paramIndex++}`);
      params.push(data.sourateFinNumero);
    }
    if (data.sourateFinNom !== undefined) {
      setClauses.push(`sourate_fin_nom = $${paramIndex++}`);
      params.push(data.sourateFinNom);
    }
    if (data.versetDebut !== undefined) {
      setClauses.push(`verset_debut = $${paramIndex++}`);
      params.push(data.versetDebut);
    }
    if (data.versetFin !== undefined) {
      setClauses.push(`verset_fin = $${paramIndex++}`);
      params.push(data.versetFin);
    }
    if (data.note) {
      setClauses.push(`note = $${paramIndex++}`);
      params.push(data.note);
    }
    if (data.remarque !== undefined) {
      setClauses.push(`remarque = $${paramIndex++}`);
      params.push(data.remarque);
    }

    if (setClauses.length === 0) {
      return { success: false, error: 'Aucune donnée à mettre à jour' };
    }

    params.push(recitationId);

    const updated = await queryOne<Recitation>(
      `UPDATE recitations_coran SET ${setClauses.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
      params
    );

    // Remettre le devoir de l'ancien élève à faire
    if (changementEleve && recData.devoir_id) {
      await execute(
        `UPDATE recitations_devoirs SET statut = 'a_faire', updated_at = now() WHERE id = $1`,
        [recData.devoir_id]
      );
    }

    revalidatePath('/prof/recitations');
    revalidatePath('/admin/recitations');

    return {
      success: true,
      data: updated as Recitation,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la modification',
    };
  }
}

/**
 * Supprimer une récitation
 */
export async function supprimerRecitation(recitationId: string): Promise<ActionResult<void>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    // Vérifier appartenance si professeur
    if (role === 'professeur') {
      const recData2 = await queryOne<{ professeur_id: string }>(
        `SELECT professeur_id FROM recitations_coran WHERE id = $1`,
        [recitationId]
      );

      if (!recData2 || recData2.professeur_id !== account.professeur_id) {
        return { success: false, error: 'Accès refusé' };
      }
    }

    await execute(`DELETE FROM recitations_coran WHERE id = $1`, [recitationId]);

    revalidatePath('/prof/recitations');
    revalidatePath('/admin/recitations');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression',
    };
  }
}

// =====================================================
// ÉVALUATIONS ARABE - CRUD
// =====================================================

/**
 * Créer une évaluation arabe
 */
export async function creerEvaluationArabe(data: {
  eleveId: string;
  classeId: string;
  appreciation: string;
  commentaire?: string;
  dateEvaluation?: string;
}): Promise<ActionResult<EvaluationArabe>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    const professeurId = account.professeur_id;

    if (!professeurId && role === 'professeur') {
      return { success: false, error: 'Profil professeur non trouvé' };
    }

    // Vérifier affectation si professeur
    if (role === 'professeur') {
      const affectation = await queryOne<{ id: string }>(
        `SELECT id FROM affectations_profs_classes
         WHERE professeur_id = $1 AND classe_id = $2 AND actif = true`,
        [professeurId, data.classeId]
      );

      if (!affectation) {
        return { success: false, error: 'Vous n\'êtes pas affecté à cette classe' };
      }
    }

    const organisationId = await getCurrentUserOrganisationId();

    const evaluation = await queryOne<EvaluationArabe>(
      `INSERT INTO evaluations_arabe (eleve_id, professeur_id, classe_id, appreciation, commentaire, date_evaluation, organisation_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        data.eleveId,
        professeurId || account.professeur_id!,
        data.classeId,
        data.appreciation,
        data.commentaire || '',
        data.dateEvaluation || dateLocale(),
        organisationId!,
      ]
    );

    if (!evaluation) {
      throw new Error('Échec de la création de l\'évaluation');
    }

    // Envoyer notification push aux parents
    const eleve = await queryOne<{ nom: string; prenom: string }>(
      `SELECT nom, prenom FROM eleves WHERE id = $1`,
      [data.eleveId]
    );

    if (eleve) {
      const eleveNom = `${eleve.prenom} ${eleve.nom}`;
      const subscriptions = await getParentSubscriptionsForEleve(data.eleveId);

      if (subscriptions.length > 0) {
        logger.log(`📤 [creerEvaluationArabe] Envoi notification pour ${eleveNom}`);

        const notifBody = `Évaluation arabe: ${data.appreciation}${data.commentaire ? ` - ${data.commentaire.substring(0, 30)}...` : ''}`;

        await sendPushToSubscriptions(subscriptions, {
          title: `Évaluation - ${eleveNom}`,
          body: notifBody,
          icon: '/icon-192x192.png',
          data: {
            type: 'recitation',
            eleveId: data.eleveId,
            url: `/parent/enfants/${data.eleveId}`,
          },
        }).catch((error) => {
          logger.error('[creerEvaluationArabe] Erreur envoi notification:', error);
        });

        logger.log(`✅ [creerEvaluationArabe] Notification envoyée`);
      } else {
        logger.log(`⚠️ [creerEvaluationArabe] Aucune subscription pour ${eleveNom}`);
      }
    }

    revalidatePath('/admin/recitations');
    revalidatePath(`/parent/enfants/${data.eleveId}`);

    return {
      success: true,
      data: evaluation as EvaluationArabe,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la création',
    };
  }
}

/**
 * Modifier une évaluation arabe
 */
export async function modifierEvaluationArabe(
  evaluationId: string,
  data: {
    appreciation?: string;
    commentaire?: string;
    dateEvaluation?: string;
  }
): Promise<ActionResult<EvaluationArabe>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    // Vérifier appartenance si professeur
    if (role === 'professeur') {
      const evalData = await queryOne<{ professeur_id: string }>(
        `SELECT professeur_id FROM evaluations_arabe WHERE id = $1`,
        [evaluationId]
      );

      if (!evalData || evalData.professeur_id !== account.professeur_id) {
        return { success: false, error: 'Accès refusé' };
      }
    }

    const setClauses: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (data.appreciation) {
      setClauses.push(`appreciation = $${paramIndex++}`);
      params.push(data.appreciation);
    }
    if (data.commentaire !== undefined) {
      setClauses.push(`commentaire = $${paramIndex++}`);
      params.push(data.commentaire);
    }
    if (data.dateEvaluation) {
      setClauses.push(`date_evaluation = $${paramIndex++}`);
      params.push(data.dateEvaluation);
    }

    if (setClauses.length === 0) {
      return { success: false, error: 'Aucune donnée à mettre à jour' };
    }

    params.push(evaluationId);

    const updated = await queryOne<EvaluationArabe>(
      `UPDATE evaluations_arabe SET ${setClauses.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
      params
    );

    revalidatePath('/admin/recitations');

    return {
      success: true,
      data: updated as EvaluationArabe,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la modification',
    };
  }
}

/**
 * Supprimer une évaluation arabe
 */
export async function supprimerEvaluationArabe(evaluationId: string): Promise<ActionResult<void>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    // Vérifier appartenance si professeur
    if (role === 'professeur') {
      const evalData = await queryOne<{ professeur_id: string }>(
        `SELECT professeur_id FROM evaluations_arabe WHERE id = $1`,
        [evaluationId]
      );

      if (!evalData || evalData.professeur_id !== account.professeur_id) {
        return { success: false, error: 'Accès refusé' };
      }
    }

    await execute(`DELETE FROM evaluations_arabe WHERE id = $1`, [evaluationId]);

    revalidatePath('/admin/recitations');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression',
    };
  }
}

// =====================================================
// RÉCUPÉRATION PAR DATE (ADMIN)
// =====================================================

/**
 * Récupérer toutes les récitations et évaluations pour une date donnée
 * Groupées par classe - Filtrées par organisation de l'admin
 */
export async function getRecitationsParDate(
  date: string
): Promise<ActionResult<Record<string, RecitationOuEvaluation[]>>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux admins' };
    }

    // Récupérer l'organisation de l'admin
    const organisationId = await getCurrentUserOrganisationId();

    // Récitations Coran - filtrées par organisation
    let sqlRecitations = `
      SELECT r.*,
        json_build_object('prenom', e.prenom, 'nom', e.nom) as eleve,
        json_build_object('nom', p.nom, 'prenom', p.prenom) as professeur,
        json_build_object('nom', c.nom) as classe
      FROM recitations_coran r
      LEFT JOIN eleves e ON e.id = r.eleve_id
      LEFT JOIN professeurs p ON p.id = r.professeur_id
      LEFT JOIN classes c ON c.id = r.classe_id
      WHERE r.date_recitation = $1
    `;
    const paramsRecitations: unknown[] = [date];

    if (organisationId) {
      sqlRecitations += ` AND r.organisation_id = $2`;
      paramsRecitations.push(organisationId);
    }

    sqlRecitations += ` ORDER BY r.created_at DESC`;

    const recitationsCoran = await query<RecitationAvecDetails>(sqlRecitations, paramsRecitations);

    // Évaluations Arabe - filtrées par organisation
    let sqlEvaluations = `
      SELECT ea.*,
        json_build_object('prenom', e.prenom, 'nom', e.nom) as eleve,
        json_build_object('nom', p.nom, 'prenom', p.prenom) as professeur,
        json_build_object('nom', c.nom) as classe
      FROM evaluations_arabe ea
      LEFT JOIN eleves e ON e.id = ea.eleve_id
      LEFT JOIN professeurs p ON p.id = ea.professeur_id
      LEFT JOIN classes c ON c.id = ea.classe_id
      WHERE ea.date_evaluation = $1
    `;
    const paramsEvaluations: unknown[] = [date];

    if (organisationId) {
      sqlEvaluations += ` AND ea.organisation_id = $2`;
      paramsEvaluations.push(organisationId);
    }

    sqlEvaluations += ` ORDER BY ea.created_at DESC`;

    const evaluationsArabe = await query<EvaluationArabeAvecDetails>(sqlEvaluations, paramsEvaluations);

    // Fusionner et typer
    const recitationsAvecType: RecitationOuEvaluation[] = [
      ...(recitationsCoran || []).map(r => ({ ...r, note: r.note as NoteRecitation, type: 'coran' as const })),
      ...(evaluationsArabe || []).map(e => ({ ...e, type: 'arabe' as const })),
    ] as RecitationOuEvaluation[];

    // Grouper par classe
    const parClasse: Record<string, RecitationOuEvaluation[]> = {};

    recitationsAvecType.forEach(item => {
      const classeNom = (item as any).classe?.nom || 'Sans classe';
      if (!parClasse[classeNom]) {
        parClasse[classeNom] = [];
      }
      parClasse[classeNom].push(item);
    });

    return {
      success: true,
      data: parClasse,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

// =====================================================
// UTILITAIRES
// =====================================================

// =====================================================
// RÉCITATIONS POUR PARENT
// =====================================================

/**
 * Récupérer les récitations des enfants d'un parent pour une date donnée
 */
export async function getRecitationsForParentByDate(
  date: string
): Promise<ActionResult<{
  recitations: RecitationAvecDetails[];
  enfants: { id: string; nom: string; prenom: string; classe?: { nom: string } }[];
}>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'parent') {
      return { success: false, error: 'Accès réservé aux parents' };
    }

    // Récupérer les enfants du parent
    const liaisons = await query<{ eleve_id: string }>(
      `SELECT eleve_id FROM parent_eleves WHERE parent_account_id = $1 AND actif = true`,
      [account.id]
    );

    if (liaisons.length === 0) {
      return {
        success: true,
        data: { recitations: [], enfants: [] },
      };
    }

    const eleveIds = liaisons.map(l => l.eleve_id);

    // Récupérer les infos des enfants
    const placeholders = eleveIds.map((_, i) => `$${i + 1}`).join(', ');
    const enfants = await query<{ id: string; nom: string; prenom: string; classe: { nom: string } | null }>(
      `SELECT e.id, e.nom, e.prenom, json_build_object('nom', c.nom) as classe
       FROM eleves e
       LEFT JOIN classes c ON c.id = e.classe_id
       WHERE e.id IN (${placeholders})`,
      eleveIds
    );

    // Récupérer les récitations pour ces enfants à cette date
    const recitations = await query<RecitationAvecDetails>(
      `SELECT r.*,
        json_build_object('prenom', e.prenom, 'nom', e.nom) as eleve,
        json_build_object('nom', p.nom, 'prenom', p.prenom) as professeur,
        json_build_object('nom', c.nom) as classe
       FROM recitations_coran r
       LEFT JOIN eleves e ON e.id = r.eleve_id
       LEFT JOIN professeurs p ON p.id = r.professeur_id
       LEFT JOIN classes c ON c.id = r.classe_id
       WHERE r.eleve_id IN (${placeholders}) AND r.date_recitation = $${eleveIds.length + 1}
       ORDER BY r.created_at DESC`,
      [...eleveIds, date]
    );

    return {
      success: true,
      data: {
        recitations: (recitations || []) as RecitationAvecDetails[],
        enfants: enfants as any,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

/**
 * Récupérer toutes les récitations des enfants d'un parent (sans filtre de date)
 */
export async function getAllRecitationsForParent(): Promise<ActionResult<{
  recitations: RecitationAvecDetails[];
  enfants: { id: string; nom: string; prenom: string; classe?: { nom: string } }[];
}>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'parent') {
      return { success: false, error: 'Accès réservé aux parents' };
    }

    // Récupérer les enfants du parent
    const liaisons = await query<{ eleve_id: string }>(
      `SELECT eleve_id FROM parent_eleves WHERE parent_account_id = $1 AND actif = true`,
      [account.id]
    );

    if (liaisons.length === 0) {
      return {
        success: true,
        data: { recitations: [], enfants: [] },
      };
    }

    const eleveIds = liaisons.map(l => l.eleve_id);
    const placeholders = eleveIds.map((_, i) => `$${i + 1}`).join(', ');

    // Récupérer les infos des enfants
    const enfants = await query<{ id: string; nom: string; prenom: string; classe: { nom: string } | null }>(
      `SELECT e.id, e.nom, e.prenom, json_build_object('nom', c.nom) as classe
       FROM eleves e
       LEFT JOIN classes c ON c.id = e.classe_id
       WHERE e.id IN (${placeholders})`,
      eleveIds
    );

    // Récupérer toutes les récitations pour ces enfants (30 derniers jours)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recitations = await query<RecitationAvecDetails>(
      `SELECT r.*,
        json_build_object('prenom', e.prenom, 'nom', e.nom) as eleve,
        json_build_object('nom', p.nom, 'prenom', p.prenom) as professeur,
        json_build_object('nom', c.nom) as classe
       FROM recitations_coran r
       LEFT JOIN eleves e ON e.id = r.eleve_id
       LEFT JOIN professeurs p ON p.id = r.professeur_id
       LEFT JOIN classes c ON c.id = r.classe_id
       WHERE r.eleve_id IN (${placeholders}) AND r.date_recitation >= $${eleveIds.length + 1}
       ORDER BY r.date_recitation DESC`,
      [...eleveIds, dateLocale(thirtyDaysAgo)]
    );

    return {
      success: true,
      data: {
        recitations: (recitations || []) as RecitationAvecDetails[],
        enfants: enfants as any,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération',
    };
  }
}

/**
 * Récupérer les devoirs de récitation des enfants d'un parent
 * (tous les devoirs à faire + les devoirs honorés des 30 derniers jours)
 */
export async function getDevoirsRecitationForParent(): Promise<ActionResult<{
  devoirs: DevoirRecitationAvecDetails[];
  enfants: { id: string; nom: string; prenom: string; classe?: { nom: string } }[];
}>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'parent') {
      return { success: false, error: 'Accès réservé aux parents' };
    }

    // Récupérer les enfants du parent
    const liaisons = await query<{ eleve_id: string }>(
      `SELECT eleve_id FROM parent_eleves WHERE parent_account_id = $1 AND actif = true`,
      [account.id]
    );

    if (liaisons.length === 0) {
      return {
        success: true,
        data: { devoirs: [], enfants: [] },
      };
    }

    const eleveIds = liaisons.map(l => l.eleve_id);
    const placeholders = eleveIds.map((_, i) => `$${i + 1}`).join(', ');

    // Récupérer les infos des enfants
    const enfants = await query<{ id: string; nom: string; prenom: string; classe: { nom: string } | null }>(
      `SELECT e.id, e.nom, e.prenom, json_build_object('nom', c.nom) as classe
       FROM eleves e
       LEFT JOIN classes c ON c.id = e.classe_id
       WHERE e.id IN (${placeholders})`,
      eleveIds
    );

    // Devoirs à faire + devoirs honorés des 30 derniers jours
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const devoirs = await query<DevoirRecitationAvecDetails>(
      `SELECT d.*,
        json_build_object('prenom', e.prenom, 'nom', e.nom) as eleve,
        json_build_object('nom', c.nom) as classe
       FROM recitations_devoirs d
       LEFT JOIN eleves e ON e.id = d.eleve_id
       LEFT JOIN classes c ON c.id = d.classe_id
       WHERE d.eleve_id IN (${placeholders})
         AND (d.statut = 'a_faire' OR d.date_prevue >= $${eleveIds.length + 1})
       ORDER BY d.statut ASC, d.date_prevue ASC`,
      [...eleveIds, dateLocale(thirtyDaysAgo)]
    );

    return {
      success: true,
      data: {
        devoirs: devoirs || [],
        enfants: enfants as any,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des devoirs',
    };
  }
}

// =====================================================
// UTILITAIRES
// =====================================================

/**
 * Récupérer le type d'organisation de l'utilisateur connecté (pour l'UI)
 */
export async function getOrganisationType(): Promise<ActionResult<'coran' | 'arabe' | null>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const organisationType = await getCurrentUserOrganisationType();

    return {
      success: true,
      data: organisationType,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur',
    };
  }
}

/**
 * Récupérer toutes les classes - filtrées par organisation de l'admin
 */
export async function getClasses(): Promise<ActionResult<{ id: string; nom: string }[]>> {
  try {
    // Récupérer l'organisation de l'utilisateur connecté
    const organisationId = await getCurrentUserOrganisationId();

    let sql = `SELECT id, nom FROM classes`;
    const params: unknown[] = [];

    if (organisationId) {
      sql += ` WHERE organisation_id = $1`;
      params.push(organisationId);
    }

    sql += ` ORDER BY nom`;

    const data = await query<{ id: string; nom: string }>(sql, params);

    return {
      success: true,
      data: data || [],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur',
    };
  }
}

/**
 * Récupérer les élèves d'une classe
 */
export async function getElevesParClasse(
  classeId: string
): Promise<ActionResult<{ id: string; prenom: string; nom: string }[]>> {
  try {
    const data = await query<{ id: string; prenom: string; nom: string }>(
      `SELECT id, prenom, nom FROM eleves WHERE classe_id = $1 AND actif = true ORDER BY nom`,
      [classeId]
    );

    return {
      success: true,
      data: data || [],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur',
    };
  }
}

/**
 * Récupérer tous les professeurs
 */
export async function getProfesseurs(): Promise<
  ActionResult<{ id: string; prenom: string; nom: string }[]>
> {
  try {
    const data = await query<{ id: string; prenom: string; nom: string }>(
      `SELECT id, prenom, nom FROM professeurs WHERE actif = true AND organisation_id = $1 ORDER BY nom`,
      [await requireOrganisationId()]
    );

    return {
      success: true,
      data: data || [],
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur',
    };
  }
}

/**
 * Supprimer toutes les récitations/évaluations d'une date donnée
 */
export async function supprimerToutesRecitationsParDate(date: string): Promise<ActionResult<{ count: number }>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs' };
    }

    const organisationId = await getCurrentUserOrganisationId();
    if (!organisationId) {
      return { success: false, error: 'Organisation non trouvée' };
    }

    // Compter les récitations Coran
    const countCoran = await queryOne<{ count: number }>(
      `SELECT COUNT(*) as count FROM recitations_coran rc
       JOIN classes c ON c.id = rc.classe_id
       WHERE rc.date_recitation = $1 AND c.organisation_id = $2`,
      [date, organisationId]
    );

    // Compter les évaluations Arabe
    const countArabe = await queryOne<{ count: number }>(
      `SELECT COUNT(*) as count FROM evaluations_arabe ea
       JOIN classes c ON c.id = ea.classe_id
       WHERE ea.date_evaluation = $1 AND c.organisation_id = $2`,
      [date, organisationId]
    );

    const totalCount = (Number(countCoran?.count) || 0) + (Number(countArabe?.count) || 0);

    // Supprimer les récitations Coran
    await execute(
      `DELETE FROM recitations_coran WHERE id IN (
        SELECT rc.id FROM recitations_coran rc
        JOIN classes c ON c.id = rc.classe_id
        WHERE rc.date_recitation = $1 AND c.organisation_id = $2
      )`,
      [date, organisationId]
    );

    // Supprimer les évaluations Arabe
    await execute(
      `DELETE FROM evaluations_arabe WHERE id IN (
        SELECT ea.id FROM evaluations_arabe ea
        JOIN classes c ON c.id = ea.classe_id
        WHERE ea.date_evaluation = $1 AND c.organisation_id = $2
      )`,
      [date, organisationId]
    );

    revalidatePath('/admin/recitations');
    revalidatePath('/prof/recitations');

    return {
      success: true,
      data: { count: totalCount },
    };
  } catch (error) {
    logger.error('Erreur supprimerToutesRecitationsParDate:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression',
    };
  }
}

// =====================================================
// SÉANCE DE RÉCITATION (carrousel : une classe, tous les élèves)
// =====================================================

export type EleveSeance = {
  id: string;
  prenom: string;
  nom: string;
  presence_statut: 'present' | 'absent' | 'retard' | null;
  devoir: DevoirRecitation | null;
  progression: DerniereProgression | null;
  recitation_du_jour: Pick<
    Recitation,
    | 'id'
    | 'note'
    | 'remarque'
    | 'sourate_debut_numero'
    | 'sourate_debut_nom'
    | 'sourate_fin_numero'
    | 'sourate_fin_nom'
    | 'verset_debut'
    | 'verset_fin'
  > | null;
  // Devoirs donnés pendant la séance du jour, pour pouvoir les corriger
  devoirs_donnes: DevoirRecitation[];
};

export type SeanceRecitation = {
  classe: { id: string; nom: string };
  eleves: EleveSeance[];
};

/**
 * Tout ce qu'il faut pour noter une classe entière en une seule requête :
 * devoir attendu, dernière progression, présence du jour et récitation déjà saisie.
 */
export async function getSeanceRecitation(
  classeId: string
): Promise<ActionResult<SeanceRecitation>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    if (role === 'professeur') {
      const affectation = await queryOne<{ id: string }>(
        `SELECT id FROM affectations_profs_classes
         WHERE professeur_id = $1 AND classe_id = $2 AND actif = true`,
        [account.professeur_id, classeId]
      );

      if (!affectation) {
        return { success: false, error: 'Vous n\'êtes pas affecté à cette classe' };
      }
    }

    const classe = await queryOne<{ id: string; nom: string }>(
      'SELECT id, nom FROM classes WHERE id = $1',
      [classeId]
    );

    if (!classe) {
      return { success: false, error: 'Classe introuvable' };
    }

    const lignes = await query<{
      id: string;
      prenom: string;
      nom: string;
      presence_statut: 'present' | 'absent' | 'retard' | null;
      devoir_id: string | null;
      devoir_sourate_debut_numero: number | null;
      devoir_sourate_debut_nom: string | null;
      devoir_sourate_fin_numero: number | null;
      devoir_sourate_fin_nom: string | null;
      devoir_verset_debut: number | null;
      devoir_verset_fin: number | null;
      progression_sourate_fin_numero: number | null;
      progression_sourate_fin_nom: string | null;
      progression_dernier_verset_fin: number | null;
      recitation_id: string | null;
      recitation_note: NoteRecitation | null;
      recitation_remarque: string | null;
      recitation_sourate_debut_numero: number | null;
      recitation_sourate_debut_nom: string | null;
      recitation_sourate_fin_numero: number | null;
      recitation_sourate_fin_nom: string | null;
      recitation_verset_debut: number | null;
      recitation_verset_fin: number | null;
      devoirs_donnes: DevoirRecitation[];
    }>(
      `SELECT e.id, e.prenom, e.nom,
              p.statut AS presence_statut,
              d.id AS devoir_id,
              d.sourate_debut_numero AS devoir_sourate_debut_numero,
              d.sourate_debut_nom AS devoir_sourate_debut_nom,
              d.sourate_fin_numero AS devoir_sourate_fin_numero,
              d.sourate_fin_nom AS devoir_sourate_fin_nom,
              d.verset_debut AS devoir_verset_debut,
              d.verset_fin AS devoir_verset_fin,
              g.sourate_fin_numero AS progression_sourate_fin_numero,
              g.sourate_fin_nom AS progression_sourate_fin_nom,
              g.dernier_verset_fin AS progression_dernier_verset_fin,
              r.id AS recitation_id,
              r.note AS recitation_note,
              r.remarque AS recitation_remarque,
              r.sourate_debut_numero AS recitation_sourate_debut_numero,
              r.sourate_debut_nom AS recitation_sourate_debut_nom,
              r.sourate_fin_numero AS recitation_sourate_fin_numero,
              r.sourate_fin_nom AS recitation_sourate_fin_nom,
              r.verset_debut AS recitation_verset_debut,
              r.verset_fin AS recitation_verset_fin,
              (SELECT COALESCE(json_agg(dd ORDER BY dd.created_at), '[]'::json)
               FROM recitations_devoirs dd
               WHERE dd.eleve_id = e.id AND dd.statut = 'a_faire'
                 AND dd.created_at::date = CURRENT_DATE) AS devoirs_donnes
       FROM eleves e
       LEFT JOIN LATERAL (
         SELECT * FROM recitations_devoirs
         WHERE eleve_id = e.id AND statut = 'a_faire'
         ORDER BY date_prevue ASC
         LIMIT 1
       ) d ON true
       LEFT JOIN LATERAL (
         SELECT * FROM recitations_coran
         WHERE eleve_id = e.id AND date_recitation = CURRENT_DATE
         ORDER BY created_at DESC
         LIMIT 1
       ) r ON true
       LEFT JOIN LATERAL get_derniere_progression_eleve(e.id) g ON true
       LEFT JOIN presences p ON p.eleve_id = e.id AND p.date = CURRENT_DATE AND p.classe_id = $1
       WHERE e.classe_id = $1 AND e.actif = true
       ORDER BY e.prenom`,
      [classeId]
    );

    const eleves: EleveSeance[] = (lignes || []).map((ligne) => ({
      id: ligne.id,
      prenom: ligne.prenom,
      nom: ligne.nom,
      presence_statut: ligne.presence_statut,
      devoir: ligne.devoir_id
        ? ({
            id: ligne.devoir_id,
            sourate_debut_numero: ligne.devoir_sourate_debut_numero!,
            sourate_debut_nom: ligne.devoir_sourate_debut_nom!,
            sourate_fin_numero: ligne.devoir_sourate_fin_numero!,
            sourate_fin_nom: ligne.devoir_sourate_fin_nom!,
            verset_debut: ligne.devoir_verset_debut!,
            verset_fin: ligne.devoir_verset_fin!,
          } as DevoirRecitation)
        : null,
      progression: ligne.progression_sourate_fin_numero
        ? {
            sourate_debut_numero: ligne.progression_sourate_fin_numero,
            sourate_debut_nom: ligne.progression_sourate_fin_nom!,
            sourate_fin_numero: ligne.progression_sourate_fin_numero,
            sourate_fin_nom: ligne.progression_sourate_fin_nom!,
            dernier_verset_fin: ligne.progression_dernier_verset_fin!,
          }
        : null,
      recitation_du_jour: ligne.recitation_id
        ? {
            id: ligne.recitation_id,
            note: ligne.recitation_note!,
            remarque: ligne.recitation_remarque,
            sourate_debut_numero: ligne.recitation_sourate_debut_numero!,
            sourate_debut_nom: ligne.recitation_sourate_debut_nom!,
            sourate_fin_numero: ligne.recitation_sourate_fin_numero!,
            sourate_fin_nom: ligne.recitation_sourate_fin_nom!,
            verset_debut: ligne.recitation_verset_debut!,
            verset_fin: ligne.recitation_verset_fin!,
          }
        : null,
      devoirs_donnes: ligne.devoirs_donnes,
    }));

    return { success: true, data: { classe, eleves } };
  } catch (error) {
    logger.error('❌ [getSeanceRecitation] Erreur:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors du chargement de la séance',
    };
  }
}
