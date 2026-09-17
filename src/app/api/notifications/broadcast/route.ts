import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth/auth';
import { query, queryOne } from '@/lib/db';
import { getParentsDesEleves, getSubscriptionsForUsers } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions, enregistrerDestinatairesInjoignables } from '@/lib/notifications/sendWebPush';
import { logger } from '@/lib/utils/logger';

type BroadcastFilters = {
  inclure_eleves_actifs: boolean;
  inclure_eleves_anciens: boolean;
  filtre_groupe: 'tous' | 'avec_groupe' | 'sans_groupe';
  inclure_inscriptions: string[];
  classe_ids: string[];
  eleve_ids: string[];
};

export type ContactWhatsApp = {
  nom: string;
  prenom: string;
  telephone: string;
  source: 'eleve' | 'inscription';
};

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }

    const accountData = await queryOne<{
      role: string;
      roles: string[] | null;
      active_role: string | null;
      organisation_id: string | null;
    }>(
      'SELECT role, roles, active_role, organisation_id FROM professeur_accounts WHERE user_id = $1',
      [session.user.id]
    );

    const isAdmin =
      accountData?.role === 'admin' ||
      accountData?.roles?.includes('admin') ||
      accountData?.active_role === 'admin';

    if (!isAdmin) {
      return NextResponse.json({ error: 'Accès réservé aux admins' }, { status: 403 });
    }

    const organisationId = accountData?.organisation_id;
    if (!organisationId) {
      return NextResponse.json({ error: 'Organisation introuvable' }, { status: 400 });
    }

    const body = await request.json();
    const {
      titre,
      message,
      preview = false,
      filters,
    }: { titre: string; message: string; preview: boolean; filters: BroadcastFilters } = body;

    if (!message?.trim()) {
      return NextResponse.json({ error: 'Message requis' }, { status: 400 });
    }

    const classeIdsChoisis = filters.classe_ids || [];
    const eleveIdsChoisis = filters.eleve_ids || [];

    const cibleEleves =
      filters.inclure_eleves_actifs ||
      filters.inclure_eleves_anciens ||
      classeIdsChoisis.length > 0 ||
      eleveIdsChoisis.length > 0;
    const cibleInscriptions = filters.inclure_inscriptions.length > 0;

    if (!cibleEleves && !cibleInscriptions) {
      return NextResponse.json({ error: 'Aucune cible sélectionnée' }, { status: 400 });
    }

    // =====================================================
    // 1. Élèves (push + WhatsApp)
    // =====================================================
    let eleveIds: string[] = [];
    const eleveContacts: ContactWhatsApp[] = [];

    if (cibleEleves) {
      const conditions: string[] = ['e.organisation_id = $1'];
      const params: unknown[] = [organisationId];
      let idx = 2;

      if (eleveIdsChoisis.length > 0) {
        // Selection nominative : elle prime sur les filtres de masse
        conditions.push(`e.id = ANY($${idx}::uuid[])`);
        params.push(eleveIdsChoisis);
        idx++;
      } else {
        if (filters.inclure_eleves_actifs && !filters.inclure_eleves_anciens) {
          // Élèves actifs : actif = true ET statut_eleve = 'actif'
          conditions.push('e.actif = true');
          conditions.push(`e.statut_eleve = $${idx}`);
          params.push('actif');
          idx++;
        } else if (filters.inclure_eleves_anciens && !filters.inclure_eleves_actifs) {
          // Anciens élèves : actif = false (archivés) ET statut_eleve = 'ancien_eleve'
          conditions.push('e.actif = false');
          conditions.push(`e.statut_eleve = $${idx}`);
          params.push('ancien_eleve');
          idx++;
        }
        // Les deux cochés : pas de filtre sur actif ni statut_eleve → tous

        if (classeIdsChoisis.length > 0) {
          conditions.push(`e.classe_id = ANY($${idx}::uuid[])`);
          params.push(classeIdsChoisis);
          idx++;
        }

        if (filters.filtre_groupe === 'avec_groupe') {
          conditions.push('e.classe_id IS NOT NULL');
        } else if (filters.filtre_groupe === 'sans_groupe') {
          conditions.push('e.classe_id IS NULL');
        }
      }

      const eleves = await query<{
        id: string;
        nom: string;
        prenom: string;
        telephone_tuteur: string | null;
        telephone_tuteur_2: string | null;
        telephone_maman: string | null;
      }>(
        `SELECT e.id, e.nom, e.prenom, e.telephone_tuteur, e.telephone_tuteur_2, e.telephone_maman
         FROM eleves e
         WHERE ${conditions.join(' AND ')}`,
        params
      );

      eleveIds = (eleves || []).map((e) => e.id);

      const seenElevePhones = new Set<string>();
      for (const e of eleves || []) {
        for (const tel of [e.telephone_tuteur, e.telephone_tuteur_2, e.telephone_maman]) {
          if (tel && !seenElevePhones.has(tel)) {
            seenElevePhones.add(tel);
            eleveContacts.push({ nom: e.nom, prenom: e.prenom, telephone: tel, source: 'eleve' });
          }
        }
      }
    }

    // =====================================================
    // 2. Inscriptions (WhatsApp uniquement)
    // =====================================================
    const inscriptionContacts: ContactWhatsApp[] = [];

    if (cibleInscriptions) {
      const inscriptions = await query<{
        nom: string;
        prenom: string;
        telephone_tuteur: string;
        telephone_maman: string | null;
      }>(
        `SELECT nom, prenom, telephone_tuteur, telephone_maman
         FROM inscriptions
         WHERE organisation_id = $1 AND statut = ANY($2)`,
        [organisationId, filters.inclure_inscriptions]
      );

      const seenInscriptionPhones = new Set<string>();
      for (const i of inscriptions || []) {
        for (const tel of [i.telephone_tuteur, i.telephone_maman]) {
          if (tel && !seenInscriptionPhones.has(tel)) {
            seenInscriptionPhones.add(tel);
            inscriptionContacts.push({ nom: i.nom, prenom: i.prenom, telephone: tel, source: 'inscription' });
          }
        }
      }
    }

    // =====================================================
    // 3. Mode preview — retourner les stats sans envoyer
    // =====================================================
    const allContacts = [...eleveContacts, ...inscriptionContacts];

    // Parents rattaches aux eleves cibles, et ceux qu'aucun appareil ne peut joindre
    const parents = await getParentsDesEleves(eleveIds);
    const parentUserIds = [...new Set(parents.map((p) => p.user_id))];
    const subscriptions = await getSubscriptionsForUsers(parentUserIds);
    const usersAvecAppareil = new Set(subscriptions.map((sub) => sub.user_id));
    const usersSansAppareil = parentUserIds.filter((id) => !usersAvecAppareil.has(id));

    if (preview) {
      return NextResponse.json({
        success: true,
        preview: true,
        stats: {
          eleves_cibles: eleveIds.length,
          contacts_whatsapp: allContacts.length,
          parents_joignables: usersAvecAppareil.size,
          parents_sans_appareil: usersSansAppareil.length,
        },
      });
    }

    // =====================================================
    // 4. Envoi push (parents des élèves ciblés)
    // =====================================================
    let pushSent = 0;
    let pushFailed = 0;
    let campagneId: string | null = null;

    if (parentUserIds.length > 0) {
      const payload = {
        title: titre?.trim() || "Message de l'école",
        body: message,
        icon: '/icon-192x192.png',
        data: { type: 'message' as const, url: '/parent/dashboard' },
      };

      const campagne = await queryOne<{ id: string }>(
        `INSERT INTO notifications_campagnes (organisation_id, titre, corps, url, cible, cree_par)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id`,
        [organisationId, payload.title, message, '/parent/dashboard', JSON.stringify(filters), session.user.id]
      );
      campagneId = campagne?.id || null;

      if (subscriptions.length > 0) {
        const result = await sendPushToSubscriptions(subscriptions, payload, {
          campagneId: campagneId || undefined,
        });
        pushSent = result.sent;
        pushFailed = result.failed;
      }

      if (campagneId) {
        await enregistrerDestinatairesInjoignables(campagneId, payload, usersSansAppareil);
      }
    }

    logger.log(`✅ [Broadcast] Push: ${pushSent}/${pushSent + pushFailed}. WhatsApp: ${allContacts.length} contacts`);

    return NextResponse.json({
      success: true,
      campagneId,
      push: { sent: pushSent, failed: pushFailed },
      whatsapp: {
        contacts_eleves: eleveContacts,
        contacts_inscriptions: inscriptionContacts,
        total: allContacts.length,
      },
    });
  } catch (error) {
    logger.error('❌ [Broadcast] Erreur:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Erreur inconnue' },
      { status: 500 }
    );
  }
}
