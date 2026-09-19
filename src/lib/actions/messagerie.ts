'use server';

import { revalidatePath } from 'next/cache';
import { query, queryOne, execute } from '@/lib/db';
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions';
import { getSubscriptionsForUsers } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions, type PushNotificationPayload } from '@/lib/notifications/sendWebPush';
import { logger } from '@/lib/utils/logger';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

export type Participant = 'parent' | 'professeur';
export type StatutDemande = 'en_attente' | 'validee' | 'refusee';

export type ConversationResume = {
  id: string;
  eleve_prenom: string;
  eleve_nom: string;
  interlocuteur: string;
  dernier_message: string | null;
  dernier_message_at: string;
  non_lus: number;
  demandes_en_attente: number;
};

export type MessageFil = {
  id: string;
  auteur: Participant;
  type: 'message' | 'demande';
  contenu: string;
  statut_demande: StatutDemande | null;
  commentaire_decision: string | null;
  decision_at: string | null;
  lu_at: string | null;
  created_at: string;
};

export type ConversationDetail = {
  id: string;
  moi: Participant;
  eleve_prenom: string;
  eleve_nom: string;
  interlocuteur: string;
  messages: MessageFil[];
};

export type Contact = {
  eleve_id: string;
  eleve_prenom: string;
  eleve_nom: string;
  classe_nom: string;
  // Parent : l'id du professeur. Prof : l'id du compte parent.
  cible_id: string;
  cible_nom: string;
};

const LONGUEUR_MAX = 2000;

// Nom affiche d'un compte parent : son identite, sinon son email
const NOM_PARENT = `COALESCE(NULLIF(TRIM(CONCAT_WS(' ', pa.prenom, pa.nom)), ''), u.email)`;

type Identite =
  | { role: 'parent'; accountId: string }
  | { role: 'professeur'; professeurId: string };

/**
 * Seuls un parent (son compte) ou un prof (sa fiche) participent a la messagerie.
 * L'admin n'y a aucun acces : les echanges sont prives.
 */
async function getIdentite(): Promise<Identite | null> {
  const [account, role] = await Promise.all([getCurrentAccount(), getCurrentUserRole()]);
  if (!account) return null;
  if (role === 'parent') return { role: 'parent', accountId: account.id };
  if (role === 'professeur' && account.professeur_id) {
    return { role: 'professeur', professeurId: account.professeur_id };
  }
  return null;
}

function filtreParticipant(identite: Identite): { colonne: string; valeur: string } {
  return identite.role === 'parent'
    ? { colonne: 'c.parent_account_id', valeur: identite.accountId }
    : { colonne: 'c.professeur_id', valeur: identite.professeurId };
}

function revaliderMessagerie(conversationId?: string) {
  revalidatePath('/parent/messages');
  revalidatePath('/prof/messages');
  if (conversationId) {
    revalidatePath(`/parent/messages/${conversationId}`);
    revalidatePath(`/prof/messages/${conversationId}`);
  }
}

function tronquer(texte: string, longueur = 140): string {
  return texte.length > longueur ? `${texte.slice(0, longueur - 1)}…` : texte;
}

type EnteteConversation = {
  id: string;
  parent_account_id: string;
  professeur_id: string;
  eleve_prenom: string;
  eleve_nom: string;
  professeur_nom: string;
  parent_nom: string;
};

async function chargerConversation(id: string, identite: Identite): Promise<EnteteConversation | null> {
  const { colonne, valeur } = filtreParticipant(identite);
  return queryOne<EnteteConversation>(
    `SELECT c.id, c.parent_account_id, c.professeur_id,
            e.prenom AS eleve_prenom, e.nom AS eleve_nom,
            p.prenom || ' ' || p.nom AS professeur_nom,
            ${NOM_PARENT} AS parent_nom
     FROM messagerie_conversations c
     JOIN eleves e ON e.id = c.eleve_id
     JOIN professeurs p ON p.id = c.professeur_id
     JOIN professeur_accounts pa ON pa.id = c.parent_account_id
     JOIN users u ON u.id = pa.user_id
     WHERE c.id = $1 AND ${colonne} = $2`,
    [id, valeur]
  );
}

async function notifier(
  destinataire: Participant,
  conversation: EnteteConversation,
  payload: PushNotificationPayload
) {
  try {
    const comptes = destinataire === 'professeur'
      ? await query<{ user_id: string }>(
          'SELECT user_id FROM professeur_accounts WHERE professeur_id = $1 AND actif = true',
          [conversation.professeur_id]
        )
      : await query<{ user_id: string }>(
          'SELECT user_id FROM professeur_accounts WHERE id = $1 AND actif = true',
          [conversation.parent_account_id]
        );

    const subscriptions = await getSubscriptionsForUsers(comptes.map((c) => c.user_id));
    // tracer: false : le contenu prive ne doit pas finir dans l'historique des notifications
    await sendPushToSubscriptions(subscriptions, payload, { tracer: false });
  } catch (error) {
    logger.error('❌ [messagerie] Erreur notification:', error);
  }
}

/**
 * Conversations de l'utilisateur courant, les plus recentes d'abord.
 * Une conversation ouverte sans message n'apparait pas.
 */
export async function getConversations(): Promise<ActionResult<ConversationResume[]>> {
  try {
    const identite = await getIdentite();
    if (!identite) return { success: false, error: 'Accès réservé aux parents et professeurs' };

    const { colonne, valeur } = filtreParticipant(identite);
    const interlocuteur = identite.role === 'parent' ? `p.prenom || ' ' || p.nom` : NOM_PARENT;

    const conversations = await query<ConversationResume>(
      `SELECT c.id, c.dernier_message_at,
              e.prenom AS eleve_prenom, e.nom AS eleve_nom,
              ${interlocuteur} AS interlocuteur,
              (SELECT m.contenu FROM messagerie_messages m
                 WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS dernier_message,
              (SELECT COUNT(*)::int FROM messagerie_messages m
                 WHERE m.conversation_id = c.id AND m.auteur <> $2 AND m.lu_at IS NULL) AS non_lus,
              (SELECT COUNT(*)::int FROM messagerie_messages m
                 WHERE m.conversation_id = c.id AND m.statut_demande = 'en_attente') AS demandes_en_attente
       FROM messagerie_conversations c
       JOIN eleves e ON e.id = c.eleve_id
       JOIN professeurs p ON p.id = c.professeur_id
       JOIN professeur_accounts pa ON pa.id = c.parent_account_id
       JOIN users u ON u.id = pa.user_id
       WHERE ${colonne} = $1
         AND EXISTS (SELECT 1 FROM messagerie_messages m WHERE m.conversation_id = c.id)
       ORDER BY c.dernier_message_at DESC
       LIMIT 200`,
      [valeur, identite.role]
    );

    return { success: true, data: conversations };
  } catch (error) {
    logger.error('❌ [getConversations]', error);
    return { success: false, error: 'Erreur lors du chargement des conversations' };
  }
}

/**
 * Fil d'une conversation. L'ouvrir marque comme lus les messages recus.
 */
export async function getConversation(id: string): Promise<ActionResult<ConversationDetail>> {
  try {
    const identite = await getIdentite();
    if (!identite) return { success: false, error: 'Accès réservé aux parents et professeurs' };

    const conversation = await chargerConversation(id, identite);
    if (!conversation) return { success: false, error: 'Conversation introuvable' };

    await execute(
      `UPDATE messagerie_messages SET lu_at = NOW()
       WHERE conversation_id = $1 AND auteur <> $2 AND lu_at IS NULL`,
      [id, identite.role]
    );

    const messages = await query<MessageFil>(
      `SELECT id, auteur, type, contenu, statut_demande, commentaire_decision,
              decision_at, lu_at, created_at
       FROM messagerie_messages
       WHERE conversation_id = $1
       ORDER BY created_at ASC`,
      [id]
    );

    return {
      success: true,
      data: {
        id,
        moi: identite.role,
        eleve_prenom: conversation.eleve_prenom,
        eleve_nom: conversation.eleve_nom,
        interlocuteur: identite.role === 'parent' ? conversation.professeur_nom : conversation.parent_nom,
        messages,
      },
    };
  } catch (error) {
    logger.error('❌ [getConversation]', error);
    return { success: false, error: 'Erreur lors du chargement de la conversation' };
  }
}

/**
 * Personnes a qui l'utilisateur peut ecrire.
 * Parent : les profs actuels de chacun de ses enfants. Prof : les parents des eleves de ses classes.
 */
export async function getContacts(): Promise<ActionResult<Contact[]>> {
  try {
    const identite = await getIdentite();
    if (!identite) return { success: false, error: 'Accès réservé aux parents et professeurs' };

    if (identite.role === 'parent') {
      const contacts = await query<Contact>(
        `SELECT DISTINCT e.id AS eleve_id, e.prenom AS eleve_prenom, e.nom AS eleve_nom,
                c.nom AS classe_nom, p.id AS cible_id, p.prenom || ' ' || p.nom AS cible_nom
         FROM parent_eleves pe
         JOIN eleves e ON e.id = pe.eleve_id AND e.actif = true
         JOIN classes c ON c.id = e.classe_id
         JOIN affectations_profs_classes apc
           ON apc.classe_id = e.classe_id AND apc.actif = true AND apc.date_fin IS NULL
         JOIN professeurs p ON p.id = apc.professeur_id
         WHERE pe.parent_account_id = $1 AND pe.actif = true
           AND EXISTS (SELECT 1 FROM professeur_accounts pp WHERE pp.professeur_id = p.id AND pp.actif = true)
         ORDER BY e.prenom, cible_nom`,
        [identite.accountId]
      );
      return { success: true, data: contacts };
    }

    const contacts = await query<Contact>(
      `SELECT DISTINCT e.id AS eleve_id, e.prenom AS eleve_prenom, e.nom AS eleve_nom,
              c.nom AS classe_nom, pa.id AS cible_id, ${NOM_PARENT} AS cible_nom
       FROM affectations_profs_classes apc
       JOIN classes c ON c.id = apc.classe_id
       JOIN eleves e ON e.classe_id = c.id AND e.actif = true
       JOIN parent_eleves pe ON pe.eleve_id = e.id AND pe.actif = true
       JOIN professeur_accounts pa ON pa.id = pe.parent_account_id AND pa.actif = true
       JOIN users u ON u.id = pa.user_id
       WHERE apc.professeur_id = $1 AND apc.actif = true AND apc.date_fin IS NULL
       ORDER BY c.nom, e.nom, e.prenom`,
      [identite.professeurId]
    );
    return { success: true, data: contacts };
  } catch (error) {
    logger.error('❌ [getContacts]', error);
    return { success: false, error: 'Erreur lors du chargement des contacts' };
  }
}

/**
 * Retrouve ou cree la conversation avec un contact, apres verification du lien
 * parent - eleve - prof (jamais entre deux parents).
 */
export async function ouvrirConversation(eleveId: string, cibleId: string): Promise<ActionResult<{ id: string }>> {
  try {
    const identite = await getIdentite();
    if (!identite) return { success: false, error: 'Accès réservé aux parents et professeurs' };

    const parentAccountId = identite.role === 'parent' ? identite.accountId : cibleId;
    const professeurId = identite.role === 'professeur' ? identite.professeurId : cibleId;

    const lien = await queryOne<{ organisation_id: string | null }>(
      `SELECT e.organisation_id
       FROM parent_eleves pe
       JOIN eleves e ON e.id = pe.eleve_id AND e.actif = true
       JOIN affectations_profs_classes apc
         ON apc.classe_id = e.classe_id AND apc.actif = true AND apc.date_fin IS NULL
       WHERE pe.parent_account_id = $1 AND pe.eleve_id = $2 AND pe.actif = true
         AND apc.professeur_id = $3
       LIMIT 1`,
      [parentAccountId, eleveId, professeurId]
    );

    if (!lien) return { success: false, error: 'Contact non autorisé' };

    const conversation = await queryOne<{ id: string }>(
      `INSERT INTO messagerie_conversations (parent_account_id, professeur_id, eleve_id, organisation_id)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT ON CONSTRAINT messagerie_conversations_unique
         DO UPDATE SET parent_account_id = EXCLUDED.parent_account_id
       RETURNING id`,
      [parentAccountId, professeurId, eleveId, lien.organisation_id]
    );

    return { success: true, data: { id: conversation!.id } };
  } catch (error) {
    logger.error('❌ [ouvrirConversation]', error);
    return { success: false, error: "Erreur lors de l'ouverture de la conversation" };
  }
}

/**
 * Envoie un message. Seul un parent peut envoyer une demande : le prof recoit
 * alors une notification urgente qui reste affichee jusqu'a ce qu'il la touche.
 */
export async function envoyerMessage(params: {
  conversationId: string;
  contenu: string;
  type: 'message' | 'demande';
}): Promise<ActionResult> {
  try {
    const identite = await getIdentite();
    if (!identite) return { success: false, error: 'Accès réservé aux parents et professeurs' };

    const contenu = params.contenu.trim();
    if (!contenu) return { success: false, error: 'Le message est vide' };
    if (contenu.length > LONGUEUR_MAX) {
      return { success: false, error: `Le message dépasse ${LONGUEUR_MAX} caractères` };
    }
    if (params.type === 'demande' && identite.role !== 'parent') {
      return { success: false, error: 'Seuls les parents peuvent envoyer une demande' };
    }

    const conversation = await chargerConversation(params.conversationId, identite);
    if (!conversation) return { success: false, error: 'Conversation introuvable' };

    await execute(
      `INSERT INTO messagerie_messages (conversation_id, auteur, type, contenu, statut_demande)
       VALUES ($1, $2, $3, $4, $5)`,
      [conversation.id, identite.role, params.type, contenu, params.type === 'demande' ? 'en_attente' : null]
    );
    await execute(
      'UPDATE messagerie_conversations SET dernier_message_at = NOW() WHERE id = $1',
      [conversation.id]
    );

    const enfant = `${conversation.eleve_prenom} ${conversation.eleve_nom}`;

    if (identite.role === 'parent') {
      const demande = params.type === 'demande';
      await notifier('professeur', conversation, {
        title: demande
          ? `Demande urgente – ${conversation.parent_nom}`
          : `Message de ${conversation.parent_nom}`,
        body: `${enfant} · ${tronquer(contenu)}`,
        icon: '/icon-192x192.png',
        requireInteraction: demande,
        data: {
          type: 'message',
          url: `/prof/messages/${conversation.id}`,
          tag: `messagerie-${demande ? 'demande-' : ''}${conversation.id}`,
        },
      });
    } else {
      await notifier('parent', conversation, {
        title: `Message de ${conversation.professeur_nom}`,
        body: `${enfant} · ${tronquer(contenu)}`,
        icon: '/icon-192x192.png',
        data: {
          type: 'message',
          url: `/parent/messages/${conversation.id}`,
          tag: `messagerie-${conversation.id}`,
        },
      });
    }

    revaliderMessagerie(conversation.id);
    return { success: true };
  } catch (error) {
    logger.error('❌ [envoyerMessage]', error);
    return { success: false, error: "Erreur lors de l'envoi du message" };
  }
}

/**
 * Le prof valide ou refuse une demande en attente, avec un commentaire facultatif.
 */
export async function deciderDemande(params: {
  messageId: string;
  decision: 'validee' | 'refusee';
  commentaire?: string;
}): Promise<ActionResult> {
  try {
    const identite = await getIdentite();
    if (!identite || identite.role !== 'professeur') {
      return { success: false, error: 'Accès réservé aux professeurs' };
    }
    if (params.decision !== 'validee' && params.decision !== 'refusee') {
      return { success: false, error: 'Décision invalide' };
    }

    const commentaire = params.commentaire?.trim() || null;
    if (commentaire && commentaire.length > LONGUEUR_MAX) {
      return { success: false, error: `Le commentaire dépasse ${LONGUEUR_MAX} caractères` };
    }

    const demande = await queryOne<{ conversation_id: string; contenu: string }>(
      `SELECT m.conversation_id, m.contenu
       FROM messagerie_messages m
       JOIN messagerie_conversations c ON c.id = m.conversation_id
       WHERE m.id = $1 AND c.professeur_id = $2
         AND m.type = 'demande' AND m.statut_demande = 'en_attente'`,
      [params.messageId, identite.professeurId]
    );
    if (!demande) return { success: false, error: 'Demande introuvable ou déjà traitée' };

    await execute(
      `UPDATE messagerie_messages
       SET statut_demande = $1, commentaire_decision = $2, decision_at = NOW()
       WHERE id = $3 AND statut_demande = 'en_attente'`,
      [params.decision, commentaire, params.messageId]
    );
    await execute(
      'UPDATE messagerie_conversations SET dernier_message_at = NOW() WHERE id = $1',
      [demande.conversation_id]
    );

    const conversation = await chargerConversation(demande.conversation_id, identite);
    if (conversation) {
      await notifier('parent', conversation, {
        title: params.decision === 'validee' ? 'Demande validée' : 'Demande refusée',
        body: `${conversation.eleve_prenom} · ${tronquer(demande.contenu, 80)}${commentaire ? ` — ${tronquer(commentaire, 100)}` : ''}`,
        icon: '/icon-192x192.png',
        data: {
          type: 'message',
          url: `/parent/messages/${conversation.id}`,
          tag: `messagerie-decision-${params.messageId}`,
        },
      });
    }

    revaliderMessagerie(demande.conversation_id);
    return { success: true };
  } catch (error) {
    logger.error('❌ [deciderDemande]', error);
    return { success: false, error: 'Erreur lors de la décision' };
  }
}

/**
 * Supprime definitivement une conversation et tous ses messages, pour les deux participants.
 */
export async function supprimerConversation(id: string): Promise<ActionResult> {
  try {
    const identite = await getIdentite();
    if (!identite) return { success: false, error: 'Accès réservé aux parents et professeurs' };

    const conversation = await chargerConversation(id, identite);
    if (!conversation) return { success: false, error: 'Conversation introuvable' };

    await execute('DELETE FROM messagerie_conversations WHERE id = $1', [conversation.id]);

    revaliderMessagerie(conversation.id);
    return { success: true };
  } catch (error) {
    logger.error('❌ [supprimerConversation]', error);
    return { success: false, error: 'Erreur lors de la suppression de la conversation' };
  }
}

/**
 * Supprime un message pour les deux participants. Chacun ne supprime que ses
 * propres messages ; une demande deja tranchee par le prof reste dans le fil.
 */
export async function supprimerMessage(id: string): Promise<ActionResult> {
  try {
    const identite = await getIdentite();
    if (!identite) return { success: false, error: 'Accès réservé aux parents et professeurs' };

    const { colonne, valeur } = filtreParticipant(identite);
    const message = await queryOne<{ conversation_id: string }>(
      `SELECT m.conversation_id
       FROM messagerie_messages m
       JOIN messagerie_conversations c ON c.id = m.conversation_id
       WHERE m.id = $1 AND ${colonne} = $2 AND m.auteur = $3
         AND (m.type = 'message' OR m.statut_demande = 'en_attente')`,
      [id, valeur, identite.role]
    );
    if (!message) return { success: false, error: 'Message introuvable ou non supprimable' };

    await execute('DELETE FROM messagerie_messages WHERE id = $1', [id]);

    revaliderMessagerie(message.conversation_id);
    return { success: true };
  } catch (error) {
    logger.error('❌ [supprimerMessage]', error);
    return { success: false, error: 'Erreur lors de la suppression du message' };
  }
}
