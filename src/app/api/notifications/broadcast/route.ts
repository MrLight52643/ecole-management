import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth/auth';
import { query, queryOne } from '@/lib/db';
import { getParentSubscriptionsForEleve } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
import type { NotificationSubscription } from '@/lib/notifications/getSubscriptions';
import { logger } from '@/lib/utils/logger';

type BroadcastFilters = {
  inclure_eleves_actifs: boolean;
  inclure_eleves_anciens: boolean;
  filtre_groupe: 'tous' | 'avec_groupe' | 'sans_groupe';
  inclure_inscriptions: string[];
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

    const cibleEleves = filters.inclure_eleves_actifs || filters.inclure_eleves_anciens;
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

      if (filters.filtre_groupe === 'avec_groupe') {
        conditions.push('e.classe_id IS NOT NULL');
      } else if (filters.filtre_groupe === 'sans_groupe') {
        conditions.push('e.classe_id IS NULL');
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

    if (preview) {
      return NextResponse.json({
        success: true,
        preview: true,
        stats: {
          eleves_cibles: eleveIds.length,
          contacts_whatsapp: allContacts.length,
        },
      });
    }

    // =====================================================
    // 4. Envoi push (parents des élèves ciblés)
    // =====================================================
    let pushSent = 0;
    let pushFailed = 0;

    if (eleveIds.length > 0) {
      const allSubscriptions: NotificationSubscription[] = [];
      const seenEndpoints = new Set<string>();

      for (const eleveId of eleveIds) {
        const subs = await getParentSubscriptionsForEleve(eleveId);
        for (const sub of subs) {
          if (!seenEndpoints.has(sub.endpoint)) {
            seenEndpoints.add(sub.endpoint);
            allSubscriptions.push(sub);
          }
        }
      }

      if (allSubscriptions.length > 0) {
        const result = await sendPushToSubscriptions(allSubscriptions, {
          title: titre || "Message de l'école",
          body: message,
          icon: '/icon-192x192.png',
          data: { type: 'inscription', url: '/parent/dashboard' } as any,
        }, { tracer: false }); // Message de masse : pas de relance
        pushSent = result.sent;
        pushFailed = result.failed;
      }
    }

    logger.log(`✅ [Broadcast] Push: ${pushSent}/${pushSent + pushFailed}. WhatsApp: ${allContacts.length} contacts`);

    return NextResponse.json({
      success: true,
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
