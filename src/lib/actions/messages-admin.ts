'use server';

import { revalidatePath } from 'next/cache';
import { query, queryOne, execute } from '@/lib/db';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import { getCurrentUserOrganisationType, requireOrganisationId } from '@/lib/helpers/organisation';
import { getSubscriptionsForUsers } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions, type PushNotificationPayload } from '@/lib/notifications/sendWebPush';
import { NIVEAUX_COMPETENCE, type NiveauCompetence } from '@/lib/constants/grille-bilan-arabe';
import { logger } from '@/lib/utils/logger';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

export type AuteurMessageAdmin = 'professeur' | 'admin';

export type MiniBilan = {
  titre: string;
  lignes: { libelle: string; niveau: NiveauCompetence | null }[];
};

export type MessageAdmin = {
  id: string;
  auteur: AuteurMessageAdmin;
  auteur_nom: string | null;
  classe_id: string | null;
  classe_nom: string | null;
  contenu: string;
  bilan: MiniBilan | null;
  lu_at: string | null;
  created_at: string;
};

export type ClasseOption = { id: string; nom: string };

export type FilAdminDetail = {
  id: string | null;
  moi: AuteurMessageAdmin;
  professeur_id: string;
  professeur_nom: string;
  messages: MessageAdmin[];
  classes: ClasseOption[];
};

export type FilAdminResume = {
  id: string;
  professeur_nom: string;
  dernier_message: string | null;
  dernier_message_at: string;
  non_lus: number;
  classes: ClasseOption[];
};

const LONGUEUR_MAX = 2000;

type Identite =
  | { role: 'professeur'; accountId: string; professeurId: string; organisationId: string }
  | { role: 'admin'; accountId: string; organisationId: string };

// Réservé à la filière Arabe : un prof (sa fiche) ou un admin de l'organisation
async function getIdentite(): Promise<Identite | null> {
  const [account, role, type] = await Promise.all([
    getCurrentAccount(),
    getCurrentUserRole(),
    getCurrentUserOrganisationType(),
  ]);
  if (!account || type !== 'arabe') return null;
  if (role === 'professeur' && account.professeur_id) {
    return {
      role: 'professeur',
      accountId: account.id,
      professeurId: account.professeur_id,
      organisationId: account.organisation_id,
    };
  }
  if (role === 'admin') {
    return { role: 'admin', accountId: account.id, organisationId: await requireOrganisationId() };
  }
  return null;
}

function revaliderMessagesAdmin(filId?: string) {
  revalidatePath('/prof/messages/administration');
  revalidatePath('/admin/messages-profs');
  if (filId) revalidatePath(`/admin/messages-profs/${filId}`);
}

function tronquer(texte: string, longueur = 140): string {
  return texte.length > longueur ? `${texte.slice(0, longueur - 1)}…` : texte;
}

function validerBilan(brut: unknown): MiniBilan | null | string {
  if (brut === null || brut === undefined) return null;
  const b = brut as MiniBilan;
  const niveaux: (string | null)[] = [...NIVEAUX_COMPETENCE.map((n) => n.value), null];

  const titre = typeof b.titre === 'string' ? b.titre.trim() : '';
  if (!titre || titre.length > 100) return 'Titre du bilan invalide (100 caractères maximum)';
  if (!Array.isArray(b.lignes) || b.lignes.length === 0 || b.lignes.length > 60) {
    return 'Le bilan doit contenir entre 1 et 60 lignes';
  }

  const lignes: MiniBilan['lignes'] = [];
  for (const l of b.lignes) {
    const libelle = typeof l?.libelle === 'string' ? l.libelle.trim() : '';
    if (!libelle || libelle.length > 300) return 'Intitulé de ligne invalide (300 caractères maximum)';
    if (!niveaux.includes(l.niveau ?? null)) return 'Niveau invalide';
    lignes.push({ libelle, niveau: l.niveau ?? null });
  }
  return { titre, lignes };
}

async function classesDuProf(professeurId: string): Promise<ClasseOption[]> {
  return query<ClasseOption>(
    `SELECT c.id, c.nom
     FROM affectations_profs_classes a
     JOIN classes c ON c.id = a.classe_id
     WHERE a.professeur_id = $1 AND a.actif = true AND c.actif = true
     ORDER BY c.nom`,
    [professeurId]
  );
}

async function chargerMessages(filId: string): Promise<MessageAdmin[]> {
  return query<MessageAdmin>(
    `SELECT m.id, m.auteur, m.classe_id, c.nom AS classe_nom, m.contenu, m.bilan,
            to_json(m.lu_at) #>> '{}' AS lu_at, to_json(m.created_at) #>> '{}' AS created_at,
            CASE WHEN m.auteur = 'admin'
                 THEN COALESCE(NULLIF(TRIM(CONCAT_WS(' ', pa.prenom, pa.nom)), ''), 'Administration')
                 ELSE NULL END AS auteur_nom
     FROM messages_admin m
     LEFT JOIN classes c ON c.id = m.classe_id
     LEFT JOIN professeur_accounts pa ON pa.id = m.auteur_account_id
     WHERE m.fil_id = $1
     ORDER BY m.created_at ASC`,
    [filId]
  );
}

async function notifier(userIds: string[], payload: PushNotificationPayload) {
  try {
    const subscriptions = await getSubscriptionsForUsers(userIds);
    // tracer: false : le contenu ne doit pas finir dans l'historique des notifications
    await sendPushToSubscriptions(subscriptions, payload, { tracer: false });
  } catch (error) {
    logger.error('❌ [messages-admin] Erreur notification:', error);
  }
}

/** Fil du prof connecté avec l'administration (créé au premier envoi). */
export async function getMonFilAdmin(): Promise<ActionResult<FilAdminDetail>> {
  try {
    const identite = await getIdentite();
    if (!identite || identite.role !== 'professeur') {
      return { success: false, error: 'Accès réservé aux professeurs de la filière Arabe' };
    }

    const [prof, fil, classes] = await Promise.all([
      queryOne<{ nom: string }>("SELECT prenom || ' ' || nom AS nom FROM professeurs WHERE id = $1", [
        identite.professeurId,
      ]),
      queryOne<{ id: string }>(
        'SELECT id FROM messages_admin_fils WHERE professeur_id = $1 AND organisation_id = $2',
        [identite.professeurId, identite.organisationId]
      ),
      classesDuProf(identite.professeurId),
    ]);

    let messages: MessageAdmin[] = [];
    if (fil) {
      await execute(
        "UPDATE messages_admin SET lu_at = NOW() WHERE fil_id = $1 AND auteur = 'admin' AND lu_at IS NULL",
        [fil.id]
      );
      messages = await chargerMessages(fil.id);
    }

    return {
      success: true,
      data: {
        id: fil?.id ?? null,
        moi: 'professeur',
        professeur_id: identite.professeurId,
        professeur_nom: prof?.nom ?? '',
        messages,
        classes,
      },
    };
  } catch (error) {
    logger.error('❌ [getMonFilAdmin]', error);
    return { success: false, error: 'Impossible de charger les messages' };
  }
}

/** Fils des profs de l'organisation, les plus récents d'abord. */
export async function getFilsAdmin(): Promise<ActionResult<FilAdminResume[]>> {
  try {
    const identite = await getIdentite();
    if (!identite || identite.role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs de la filière Arabe' };
    }

    const fils = await query<FilAdminResume>(
      `SELECT f.id, p.prenom || ' ' || p.nom AS professeur_nom,
              to_json(f.dernier_message_at) #>> '{}' AS dernier_message_at,
              (SELECT CASE WHEN m.contenu <> '' THEN m.contenu ELSE 'Bilan : ' || (m.bilan->>'titre') END
               FROM messages_admin m WHERE m.fil_id = f.id ORDER BY m.created_at DESC LIMIT 1) AS dernier_message,
              (SELECT COUNT(*)::int FROM messages_admin m
               WHERE m.fil_id = f.id AND m.auteur = 'professeur' AND m.lu_at IS NULL) AS non_lus,
              COALESCE((SELECT json_agg(DISTINCT jsonb_build_object('id', c.id, 'nom', c.nom))
                        FROM messages_admin m JOIN classes c ON c.id = m.classe_id
                        WHERE m.fil_id = f.id), '[]'::json) AS classes
       FROM messages_admin_fils f
       JOIN professeurs p ON p.id = f.professeur_id
       WHERE f.organisation_id = $1
         AND EXISTS (SELECT 1 FROM messages_admin m WHERE m.fil_id = f.id)
       ORDER BY f.dernier_message_at DESC`,
      [identite.organisationId]
    );

    return { success: true, data: fils };
  } catch (error) {
    logger.error('❌ [getFilsAdmin]', error);
    return { success: false, error: 'Impossible de charger les messages' };
  }
}

export async function getFilAdminDetail(filId: string): Promise<ActionResult<FilAdminDetail>> {
  try {
    const identite = await getIdentite();
    if (!identite || identite.role !== 'admin') {
      return { success: false, error: 'Accès réservé aux administrateurs de la filière Arabe' };
    }

    const fil = await queryOne<{ id: string; professeur_id: string; professeur_nom: string }>(
      `SELECT f.id, f.professeur_id, p.prenom || ' ' || p.nom AS professeur_nom
       FROM messages_admin_fils f
       JOIN professeurs p ON p.id = f.professeur_id
       WHERE f.id = $1 AND f.organisation_id = $2`,
      [filId, identite.organisationId]
    );
    if (!fil) return { success: false, error: 'Conversation introuvable' };

    await execute(
      "UPDATE messages_admin SET lu_at = NOW() WHERE fil_id = $1 AND auteur = 'professeur' AND lu_at IS NULL",
      [fil.id]
    );
    const messages = await chargerMessages(fil.id);

    return {
      success: true,
      data: {
        id: fil.id,
        moi: 'admin',
        professeur_id: fil.professeur_id,
        professeur_nom: fil.professeur_nom,
        messages,
        classes: [],
      },
    };
  } catch (error) {
    logger.error('❌ [getFilAdminDetail]', error);
    return { success: false, error: 'Impossible de charger la conversation' };
  }
}

export async function envoyerMessageAdmin(params: {
  filId: string | null;
  contenu: string;
  classeId: string | null;
  bilan: MiniBilan | null;
}): Promise<ActionResult> {
  try {
    const identite = await getIdentite();
    if (!identite) return { success: false, error: 'Accès refusé' };

    const contenu = (params.contenu ?? '').trim();
    if (contenu.length > LONGUEUR_MAX) {
      return { success: false, error: `Le message dépasse ${LONGUEUR_MAX} caractères` };
    }
    const bilan = validerBilan(params.bilan);
    if (typeof bilan === 'string') return { success: false, error: bilan };
    if (!contenu && !bilan) return { success: false, error: 'Le message est vide' };

    let filId: string;
    let professeurId: string;
    let classeId: string | null = null;

    if (identite.role === 'professeur') {
      professeurId = identite.professeurId;
      if (params.classeId) {
        const classes = await classesDuProf(professeurId);
        if (!classes.some((c) => c.id === params.classeId)) {
          return { success: false, error: "Vous n'êtes pas affecté à cette classe" };
        }
        classeId = params.classeId;
      }
      const fil = await queryOne<{ id: string }>(
        `INSERT INTO messages_admin_fils (professeur_id, organisation_id)
         VALUES ($1, $2)
         ON CONFLICT (professeur_id, organisation_id) DO UPDATE SET dernier_message_at = NOW()
         RETURNING id`,
        [professeurId, identite.organisationId]
      );
      filId = fil!.id;
    } else {
      if (!params.filId) return { success: false, error: 'Conversation introuvable' };
      const fil = await queryOne<{ id: string; professeur_id: string }>(
        'SELECT id, professeur_id FROM messages_admin_fils WHERE id = $1 AND organisation_id = $2',
        [params.filId, identite.organisationId]
      );
      if (!fil) return { success: false, error: 'Conversation introuvable' };
      filId = fil.id;
      professeurId = fil.professeur_id;
    }

    await execute(
      `INSERT INTO messages_admin (fil_id, auteur, auteur_account_id, classe_id, contenu, bilan)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [filId, identite.role, identite.accountId, classeId, contenu, bilan ? JSON.stringify(bilan) : null]
    );
    await execute('UPDATE messages_admin_fils SET dernier_message_at = NOW() WHERE id = $1', [filId]);

    const apercu = contenu ? tronquer(contenu) : `Bilan : ${bilan!.titre}`;

    if (identite.role === 'professeur') {
      const [prof, admins] = await Promise.all([
        queryOne<{ nom: string }>("SELECT prenom || ' ' || nom AS nom FROM professeurs WHERE id = $1", [
          professeurId,
        ]),
        query<{ user_id: string }>(
          `SELECT user_id FROM professeur_accounts
           WHERE organisation_id = $1 AND actif = true AND 'admin' = ANY(roles) AND id <> $2`,
          [identite.organisationId, identite.accountId]
        ),
      ]);
      await notifier(
        admins.map((a) => a.user_id),
        {
          title: `Message de ${prof?.nom ?? 'un professeur'}`,
          body: apercu,
          icon: '/icon-192x192.png',
          data: { type: 'message', url: `/admin/messages-profs/${filId}`, tag: `messages-admin-${filId}` },
        }
      );
    } else {
      const comptes = await query<{ user_id: string }>(
        'SELECT user_id FROM professeur_accounts WHERE professeur_id = $1 AND actif = true',
        [professeurId]
      );
      await notifier(
        comptes.map((c) => c.user_id),
        {
          title: "Message de l'administration",
          body: apercu,
          icon: '/icon-192x192.png',
          data: { type: 'message', url: '/prof/messages/administration', tag: `messages-admin-${filId}` },
        }
      );
    }

    revaliderMessagesAdmin(filId);
    return { success: true };
  } catch (error) {
    logger.error('❌ [envoyerMessageAdmin]', error);
    return { success: false, error: "Erreur lors de l'envoi du message" };
  }
}

export async function supprimerMessageAdmin(id: string): Promise<ActionResult> {
  try {
    const identite = await getIdentite();
    if (!identite) return { success: false, error: 'Accès refusé' };

    const message = await queryOne<{ fil_id: string }>(
      `SELECT m.fil_id FROM messages_admin m
       JOIN messages_admin_fils f ON f.id = m.fil_id
       WHERE m.id = $1 AND m.auteur_account_id = $2 AND f.organisation_id = $3`,
      [id, identite.accountId, identite.organisationId]
    );
    if (!message) return { success: false, error: 'Message introuvable' };

    await execute('DELETE FROM messages_admin WHERE id = $1', [id]);
    revaliderMessagesAdmin(message.fil_id);
    return { success: true };
  } catch (error) {
    logger.error('❌ [supprimerMessageAdmin]', error);
    return { success: false, error: 'Impossible de supprimer le message' };
  }
}
