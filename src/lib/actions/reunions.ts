'use server';

import { revalidatePath } from 'next/cache';
import { AccessToken, RoomServiceClient, TrackSource } from 'livekit-server-sdk';
import { query, queryOne, execute } from '@/lib/db';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import { getCurrentUserOrganisationId, requireOrganisationId } from '@/lib/helpers/organisation';
import { getParentSubscriptionsForEleve } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
import { logger } from '@/lib/utils/logger';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

export type CibleReunion = 'classe' | 'parents';

export type ModeReunion = 'lien' | 'integre';

export type ReunionProf = {
  id: string;
  professeur_id: string;
  classe_id: string;
  titre: string;
  url: string | null;
  mode: ModeReunion;
  cible: CibleReunion;
  actif: boolean;
  created_at: string;
  classe: { nom: string } | null;
  destinataires: { eleve_id: string; prenom: string; nom: string }[];
};

export type ReunionParent = {
  id: string;
  titre: string;
  url: string | null;
  mode: ModeReunion;
  classe: { nom: string } | null;
  professeur: { prenom: string; nom: string } | null;
  enfants: string[];
};

export type AppelReunion = {
  token: string;
  serverUrl: string;
  titre: string;
  estProf: boolean;
};

/**
 * Client de l'API serveur LiveKit (meme hote que le WebSocket, en https)
 */
function livekitApi() {
  return new RoomServiceClient(
    process.env.LIVEKIT_URL!.replace(/^ws/, 'http'),
    process.env.LIVEKIT_API_KEY,
    process.env.LIVEKIT_API_SECRET
  );
}

/**
 * Ferme la salle d'un appel intégré : tous les participants sont déconnectés.
 * La salle peut ne pas exister (personne n'a rejoint) : on journalise sans bloquer.
 */
async function fermerAppel(reunionId: string) {
  await livekitApi().deleteRoom(reunionId).catch((error) => {
    logger.warn('[fermerAppel] Salle non fermée:', error);
  });
}

/**
 * Le parent clique sur ce lien : on n'accepte que du https
 * (javascript:, data: et consorts seraient executes par le navigateur)
 */
function urlValide(url: string): boolean {
  try {
    return new URL(url.trim()).protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Vérifie que l'utilisateur peut gérer une réunion sur cette classe
 */
async function verifierAccesClasse(classeId: string): Promise<{ erreur: string } | { professeurId: string }> {
  const role = await getCurrentUserRole();

  if (role !== 'professeur' && role !== 'admin') {
    return { erreur: 'Accès réservé aux professeurs' };
  }

  const account = await getCurrentAccount();
  if (!account) {
    return { erreur: 'Non authentifié' };
  }

  if (role === 'professeur') {
    if (!account.professeur_id) {
      return { erreur: 'Professeur non trouvé' };
    }

    const affectation = await queryOne<{ id: string }>(
      `SELECT id FROM affectations_profs_classes
       WHERE professeur_id = $1 AND classe_id = $2 AND actif = true`,
      [account.professeur_id, classeId]
    );

    if (!affectation) {
      return { erreur: 'Vous n\'êtes pas affecté à cette classe' };
    }

    return { professeurId: account.professeur_id };
  }

  // Admin sans profil professeur : rattacher au prof de la classe
  if (account.professeur_id) {
    return { professeurId: account.professeur_id };
  }

  const profClasse = await queryOne<{ professeur_id: string }>(
    `SELECT professeur_id FROM affectations_profs_classes
     WHERE classe_id = $1 AND actif = true
     LIMIT 1`,
    [classeId]
  );

  if (!profClasse) {
    return { erreur: 'Aucun professeur affecté à cette classe' };
  }

  return { professeurId: profClasse.professeur_id };
}

/**
 * Vérifie l'accès à une réunion existante (via sa classe)
 */
async function verifierAccesReunion(reunionId: string): Promise<{ erreur: string } | { reunion: { id: string; classe_id: string; titre: string; cible: CibleReunion; mode: ModeReunion; actif: boolean } }> {
  const reunion = await queryOne<{ id: string; classe_id: string; titre: string; cible: CibleReunion; mode: ModeReunion; actif: boolean }>(
    'SELECT id, classe_id, titre, cible, mode, actif FROM reunions WHERE id = $1',
    [reunionId]
  );

  if (!reunion) {
    return { erreur: 'Réunion introuvable' };
  }

  const acces = await verifierAccesClasse(reunion.classe_id);
  if ('erreur' in acces) {
    return { erreur: acces.erreur };
  }

  return { reunion };
}

/**
 * Remplace la liste des élèves destinataires d'une réunion
 */
async function remplacerDestinataires(reunionId: string, cible: CibleReunion, eleveIds: string[]) {
  await execute('DELETE FROM reunions_destinataires WHERE reunion_id = $1', [reunionId]);

  if (cible !== 'parents') {
    return;
  }

  for (const eleveId of eleveIds) {
    await execute(
      'INSERT INTO reunions_destinataires (reunion_id, eleve_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [reunionId, eleveId]
    );
  }
}

/**
 * Créer un lien de réunion (inactif tant que le prof ne l'active pas)
 */
export async function creerReunion(data: {
  titre: string;
  url: string;
  mode: ModeReunion;
  classeId: string;
  cible: CibleReunion;
  eleveIds?: string[];
}): Promise<ActionResult<{ id: string }>> {
  try {
    const acces = await verifierAccesClasse(data.classeId);
    if ('erreur' in acces) {
      return { success: false, error: acces.erreur };
    }

    if (!data.titre.trim()) {
      return { success: false, error: 'Le titre est obligatoire' };
    }

    if (data.mode === 'lien' && !urlValide(data.url)) {
      return { success: false, error: 'Le lien doit être une adresse https (ex: https://meet.google.com/abc-defg-hij)' };
    }

    if (data.cible === 'parents' && (!data.eleveIds || data.eleveIds.length === 0)) {
      return { success: false, error: 'Sélectionnez au moins un élève' };
    }

    const organisationId = await getCurrentUserOrganisationId();

    const reunion = await queryOne<{ id: string }>(
      `INSERT INTO reunions (professeur_id, classe_id, organisation_id, titre, url, mode, cible, actif)
       VALUES ($1, $2, $3, $4, $5, $6, $7, false)
       RETURNING id`,
      [
        acces.professeurId,
        data.classeId,
        organisationId || null,
        data.titre.trim(),
        data.mode === 'lien' ? data.url.trim() : null,
        data.mode,
        data.cible,
      ]
    );

    if (!reunion) {
      return { success: false, error: 'Erreur lors de la création' };
    }

    await remplacerDestinataires(reunion.id, data.cible, data.eleveIds || []);

    revalidatePath('/prof/reunions');

    return { success: true, data: { id: reunion.id } };
  } catch (error) {
    logger.error('Erreur creerReunion:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la création de la réunion',
    };
  }
}

/**
 * Réunions créées par le professeur connecté (toutes pour un admin)
 */
export async function getMesReunions(): Promise<ActionResult<ReunionProf[]>> {
  try {
    const role = await getCurrentUserRole();

    if (role !== 'professeur' && role !== 'admin') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }

    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const organisationId = await requireOrganisationId();

    let sql = `
      SELECT r.id, r.professeur_id, r.classe_id, r.titre, r.url, r.mode, r.cible, r.actif, r.created_at,
        json_build_object('nom', c.nom) as classe,
        COALESCE(
          (SELECT json_agg(json_build_object('eleve_id', e.id, 'prenom', e.prenom, 'nom', e.nom))
           FROM reunions_destinataires rd
           JOIN eleves e ON e.id = rd.eleve_id
           WHERE rd.reunion_id = r.id),
          '[]'::json
        ) as destinataires
      FROM reunions r
      LEFT JOIN classes c ON c.id = r.classe_id
      WHERE r.organisation_id = $1
    `;
    const params: unknown[] = [organisationId];

    if (role === 'professeur') {
      if (!account.professeur_id) {
        return { success: false, error: 'Professeur non trouvé' };
      }

      params.push(account.professeur_id);
      sql += ` AND r.professeur_id = $${params.length}`;
    }

    sql += ' ORDER BY r.actif DESC, r.created_at DESC';

    const reunions = await query<ReunionProf>(sql, params);

    return { success: true, data: reunions || [] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des réunions',
    };
  }
}

/**
 * Modifier un lien de réunion
 */
export async function modifierReunion(
  reunionId: string,
  data: { titre: string; url: string; mode: ModeReunion; cible: CibleReunion; eleveIds?: string[] }
): Promise<ActionResult<void>> {
  try {
    const acces = await verifierAccesReunion(reunionId);
    if ('erreur' in acces) {
      return { success: false, error: acces.erreur };
    }

    if (!data.titre.trim()) {
      return { success: false, error: 'Le titre est obligatoire' };
    }

    if (data.mode === 'lien' && !urlValide(data.url)) {
      return { success: false, error: 'Le lien doit être une adresse https' };
    }

    if (data.cible === 'parents' && (!data.eleveIds || data.eleveIds.length === 0)) {
      return { success: false, error: 'Sélectionnez au moins un élève' };
    }

    await execute(
      `UPDATE reunions SET titre = $1, url = $2, mode = $3, cible = $4, updated_at = now() WHERE id = $5`,
      [data.titre.trim(), data.mode === 'lien' ? data.url.trim() : null, data.mode, data.cible, reunionId]
    );

    await remplacerDestinataires(reunionId, data.cible, data.eleveIds || []);

    // Passage en lien externe : l'appel integre en cours n'a plus lieu d'etre
    if (acces.reunion.mode === 'integre' && data.mode === 'lien') {
      await fermerAppel(reunionId);
    }

    revalidatePath('/prof/reunions');
    revalidatePath('/parent/reunions');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la modification',
    };
  }
}

/**
 * Activer ou désactiver un lien : les parents concernés sont notifiés à l'activation
 */
export async function basculerReunion(reunionId: string, actif: boolean): Promise<ActionResult<void>> {
  try {
    const acces = await verifierAccesReunion(reunionId);
    if ('erreur' in acces) {
      return { success: false, error: acces.erreur };
    }

    await execute('UPDATE reunions SET actif = $1, updated_at = now() WHERE id = $2', [actif, reunionId]);

    if (!actif && acces.reunion.mode === 'integre') {
      await fermerAppel(reunionId);
    }

    if (actif) {
      const eleves = await query<{ id: string }>(
        acces.reunion.cible === 'parents'
          ? `SELECT eleve_id as id FROM reunions_destinataires WHERE reunion_id = $1`
          : `SELECT e.id FROM eleves e
             JOIN reunions r ON r.classe_id = e.classe_id
             WHERE r.id = $1 AND e.actif = true`,
        [reunionId]
      );

      const subscriptions = [];
      const vues = new Set<string>();

      for (const eleve of eleves) {
        const abonnements = await getParentSubscriptionsForEleve(eleve.id);
        for (const abonnement of abonnements) {
          if (!vues.has(abonnement.endpoint)) {
            vues.add(abonnement.endpoint);
            subscriptions.push(abonnement);
          }
        }
      }

      if (subscriptions.length > 0) {
        await sendPushToSubscriptions(subscriptions, {
          title: 'Réunion',
          body: acces.reunion.titre,
          icon: '/icon-192x192.png',
          data: {
            type: 'reunion',
            url: '/parent/reunions',
          },
        }).catch((error) => {
          logger.error('[basculerReunion] Erreur envoi notification:', error);
        });
      }
    }

    revalidatePath('/prof/reunions');
    revalidatePath('/parent/reunions');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de l\'activation',
    };
  }
}

/**
 * Supprimer un lien de réunion (les destinataires partent en cascade)
 */
export async function supprimerReunion(reunionId: string): Promise<ActionResult<void>> {
  try {
    const acces = await verifierAccesReunion(reunionId);
    if ('erreur' in acces) {
      return { success: false, error: acces.erreur };
    }

    await execute('DELETE FROM reunions WHERE id = $1', [reunionId]);

    if (acces.reunion.mode === 'integre') {
      await fermerAppel(reunionId);
    }

    revalidatePath('/prof/reunions');
    revalidatePath('/parent/reunions');

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression',
    };
  }
}

/**
 * Réunions actives visibles par le parent connecté
 */
export async function getReunionsParent(): Promise<ActionResult<ReunionParent[]>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    if (role !== 'parent') {
      return { success: false, error: 'Accès réservé aux parents' };
    }

    const reunions = await query<ReunionParent>(
      `SELECT r.id, r.titre, r.url, r.mode,
        json_build_object('nom', c.nom) as classe,
        CASE WHEN p.id IS NOT NULL
             THEN json_build_object('prenom', p.prenom, 'nom', p.nom)
             ELSE NULL
        END as professeur,
        ARRAY_AGG(DISTINCT e.prenom) as enfants
       FROM reunions r
       LEFT JOIN classes c ON c.id = r.classe_id
       LEFT JOIN professeurs p ON p.id = r.professeur_id
       JOIN parent_eleves pe ON pe.parent_account_id = $1 AND pe.actif = true
       JOIN eleves e ON e.id = pe.eleve_id
       WHERE r.actif = true
         AND (
           (r.cible = 'classe' AND e.classe_id = r.classe_id)
           OR (r.cible = 'parents' AND EXISTS (
             SELECT 1 FROM reunions_destinataires rd
             WHERE rd.reunion_id = r.id AND rd.eleve_id = e.id
           ))
         )
       GROUP BY r.id, r.titre, r.url, r.mode, r.created_at, c.nom, p.id, p.prenom, p.nom
       ORDER BY r.created_at DESC`,
      [account.id]
    );

    return { success: true, data: reunions || [] };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la récupération des réunions',
    };
  }
}

/**
 * Jeton d'accès à un appel intégré : prof de la classe (administrateur de la salle)
 * ou parent ciblé par la réunion. La réunion doit être active.
 */
export async function getAppelReunion(reunionId: string): Promise<ActionResult<AppelReunion>> {
  try {
    const account = await getCurrentAccount();
    if (!account) {
      return { success: false, error: 'Non authentifié' };
    }

    const role = await getCurrentUserRole();
    let titre: string;
    let nom: string;
    const estProf = role === 'professeur' || role === 'admin';

    if (estProf) {
      const acces = await verifierAccesReunion(reunionId);
      if ('erreur' in acces) {
        return { success: false, error: acces.erreur };
      }

      if (acces.reunion.mode !== 'integre' || !acces.reunion.actif) {
        return { success: false, error: 'Activez la réunion pour démarrer l\'appel' };
      }

      titre = acces.reunion.titre;
      nom = account.professeur
        ? `${account.professeur.prenom} ${account.professeur.nom}`
        : 'Professeur';
    } else if (role === 'parent') {
      const reunion = await queryOne<{ titre: string; enfants: string[] }>(
        `SELECT r.titre, ARRAY_AGG(DISTINCT e.prenom) as enfants
         FROM reunions r
         JOIN parent_eleves pe ON pe.parent_account_id = $1 AND pe.actif = true
         JOIN eleves e ON e.id = pe.eleve_id
         WHERE r.id = $2 AND r.actif = true AND r.mode = 'integre'
           AND (
             (r.cible = 'classe' AND e.classe_id = r.classe_id)
             OR (r.cible = 'parents' AND EXISTS (
               SELECT 1 FROM reunions_destinataires rd
               WHERE rd.reunion_id = r.id AND rd.eleve_id = e.id
             ))
           )
         GROUP BY r.id, r.titre`,
        [account.id, reunionId]
      );

      if (!reunion) {
        return { success: false, error: 'Cette réunion n\'est pas disponible' };
      }

      titre = reunion.titre;
      nom = `Parent de ${reunion.enfants.join(', ')}`;
    } else {
      return { success: false, error: 'Accès non autorisé' };
    }

    const jeton = new AccessToken(process.env.LIVEKIT_API_KEY, process.env.LIVEKIT_API_SECRET, {
      identity: account.id,
      name: nom,
      ttl: '4h',
    });
    jeton.addGrant({
      roomJoin: true,
      room: reunionId,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
      canUpdateOwnMetadata: true,
      roomAdmin: estProf,
      // Partage d'écran réservé au prof
      canPublishSources: estProf
        ? undefined
        : [TrackSource.CAMERA, TrackSource.MICROPHONE],
    });

    return {
      success: true,
      data: {
        token: await jeton.toJwt(),
        serverUrl: process.env.LIVEKIT_URL!,
        titre,
        estProf,
      },
    };
  } catch (error) {
    logger.error('Erreur getAppelReunion:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la connexion à l\'appel',
    };
  }
}

/**
 * Couper le micro d'un participant (le participant peut le réactiver)
 */
export async function couperMicroParticipant(
  reunionId: string,
  identite: string,
  pisteId: string
): Promise<ActionResult<void>> {
  try {
    const acces = await verifierAccesReunion(reunionId);
    if ('erreur' in acces) {
      return { success: false, error: acces.erreur };
    }

    await livekitApi().mutePublishedTrack(reunionId, identite, pisteId, true);

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la coupure du micro',
    };
  }
}

/**
 * Exclure un participant de l'appel
 */
export async function exclureParticipant(reunionId: string, identite: string): Promise<ActionResult<void>> {
  try {
    const acces = await verifierAccesReunion(reunionId);
    if ('erreur' in acces) {
      return { success: false, error: acces.erreur };
    }

    await livekitApi().removeParticipant(reunionId, identite);

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de l\'exclusion',
    };
  }
}

/**
 * Baisser la main d'un participant (attribut LiveKit `main_levee`)
 */
export async function baisserMain(reunionId: string, identite: string): Promise<ActionResult<void>> {
  try {
    const acces = await verifierAccesReunion(reunionId);
    if ('erreur' in acces) {
      return { success: false, error: acces.erreur };
    }

    await livekitApi().updateParticipant(reunionId, identite, { attributes: { main_levee: '' } });

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors du baisser de main',
    };
  }
}

/**
 * Réunions intégrées de l'utilisateur dont l'appel est en cours (au moins un participant connecté)
 */
export async function getReunionsEnDirect(): Promise<string[]> {
  try {
    const role = await getCurrentUserRole();
    let ids: string[] = [];

    if (role === 'parent') {
      const result = await getReunionsParent();
      ids = (result.data ?? []).filter((r) => r.mode === 'integre').map((r) => r.id);
    } else if (role === 'professeur' || role === 'admin') {
      const result = await getMesReunions();
      ids = (result.data ?? []).filter((r) => r.mode === 'integre' && r.actif).map((r) => r.id);
    }

    // listRooms([]) renverrait toutes les salles du serveur
    if (ids.length === 0) {
      return [];
    }

    const salles = await livekitApi().listRooms(ids);
    return salles.filter((salle) => salle.numParticipants > 0).map((salle) => salle.name);
  } catch (error) {
    logger.warn('[getReunionsEnDirect] Salles non lues:', error);
    return [];
  }
}
