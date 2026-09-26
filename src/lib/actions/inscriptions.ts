'use server';

import { query, queryOne, execute } from '@/lib/db';
import { revalidatePath } from 'next/cache';
import type { Tables, TablesInsert, TablesUpdate } from '@/types/database.types';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';
import { sendEmail } from '@/lib/email/send-email';
import {
  confirmationInscriptionTemplate,
  inscriptionContacteeTemplate,
  rendezVousFixeTemplate,
  inscriptionRefuseeTemplate,
} from '@/lib/email/templates';
import { logger } from '@/lib/utils/logger';
import { getAdminSubscriptionsForOrganisation, getUserSubscriptions } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
import { generateAvatarUrl } from '@/lib/utils/avatar';
import { isRateLimited, getClientIpFromHeaders, RATE_LIMITS } from '@/lib/security/rate-limit';
import { lireCodeValideDepuisCookie, consommerCode, effacerCodeCookie } from '@/lib/helpers/code-activation';
import { getCurrentUserRole } from '@/lib/auth/actions';
import { dateLocale } from '@/lib/utils/dates';
import { reinscrireEleve } from '@/lib/actions/cycle-scolaire';
import { deleteElevePermanently } from '@/lib/actions/eleves';

export type Inscription = Tables<'inscriptions'>;
export type InscriptionInsert = TablesInsert<'inscriptions'>;
export type InscriptionUpdate = TablesUpdate<'inscriptions'>;

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

/**
 * Récupère toutes les inscriptions
 */
export async function getInscriptions(): Promise<ActionResult<Inscription[]>> {
  try {
    const orgId = await getCurrentUserOrganisationId();

    let sql = `SELECT * FROM inscriptions`;
    const params: unknown[] = [];

    if (orgId !== undefined && orgId !== null) {
      sql += ` WHERE organisation_id = $1`;
      params.push(orgId);
    }

    sql += ` ORDER BY LOWER(nom) ASC, LOWER(prenom) ASC`;

    const data = await query<Inscription>(sql, params);

    return { success: true, data };
  } catch (error) {
    logger.error('Erreur getInscriptions:', error);
    return {
      success: false,
      error: 'Impossible de récupérer les inscriptions',
    };
  }
}

/**
 * Récupère une inscription par son ID
 */
export async function getInscriptionById(
  id: string
): Promise<ActionResult<Inscription>> {
  try {
    const orgId = await getCurrentUserOrganisationId();

    let sql = `SELECT * FROM inscriptions WHERE id = $1`;
    const params: unknown[] = [id];

    if (orgId !== undefined && orgId !== null) {
      sql += ` AND organisation_id = $2`;
      params.push(orgId);
    }

    const data = await queryOne<Inscription>(sql, params);

    if (!data) {
      return { success: false, error: 'Inscription introuvable' };
    }

    return { success: true, data };
  } catch (error) {
    logger.error('Erreur getInscriptionById:', error);
    return {
      success: false,
      error: 'Inscription introuvable',
    };
  }
}

/**
 * Crée une nouvelle inscription (formulaire public)
 */
export async function createInscription(
  formData: Omit<InscriptionInsert, 'id' | 'created_at' | 'updated_at'>
): Promise<ActionResult<Inscription>> {
  try {
    const ip = await getClientIpFromHeaders();
    if (await isRateLimited(`inscription:${ip}`, RATE_LIMITS.INSCRIPTION)) {
      return { success: false, error: 'Trop de soumissions. Reessayez dans 1 heure.' };
    }

    // Code d'activation obligatoire pour le formulaire public (pas pour un admin connecté)
    const role = await getCurrentUserRole();
    const codeActivation = role === 'admin' ? null : await lireCodeValideDepuisCookie();

    if (role !== 'admin' && !codeActivation) {
      return { success: false, error: 'Code d\'activation invalide ou expiré. Recommencez l\'inscription.' };
    }

    // Déterminer l'organisation selon la formule
    let organisationId: string | null = null;

    // Récupérer les organisations
    const organisations = await query<{ id: string; nom: string }>(
      `SELECT id, nom FROM organisations`
    );

    if (organisations && organisations.length > 0) {
      const formule = formData.formule_inscription?.toLowerCase() || '';

      // "Arabe Enfant" → Filière Arabe, tout le reste (dont "Arabe Adulte") → Filière Coran
      if (formule.includes('arabe') && !formule.includes('adulte')) {
        const orgArabe = organisations.find(o => o.nom.toLowerCase().includes('arabe'));
        organisationId = orgArabe?.id || null;
      } else {
        const orgQoran = organisations.find(o =>
          o.nom.toLowerCase().includes('qoran') || o.nom.toLowerCase().includes('coran')
        );
        organisationId = orgQoran?.id || null;
      }
    }

    // Construire la requête INSERT dynamiquement
    const fields: string[] = [];
    const values: unknown[] = [];
    const placeholders: string[] = [];
    let paramIndex = 1;

    const dataToInsert = {
      ...formData,
      statut: 'en_attente',
      organisation_id: organisationId,
      type_inscrit: 'enfant',
    };

    for (const [key, value] of Object.entries(dataToInsert)) {
      if (value !== undefined) {
        fields.push(key);
        values.push(value);
        placeholders.push(`$${paramIndex++}`);
      }
    }

    const data = await queryOne<Inscription>(
      `INSERT INTO inscriptions (${fields.join(', ')})
       VALUES (${placeholders.join(', ')})
       RETURNING *`,
      values
    );

    if (!data) {
      return { success: false, error: 'Échec de la création de l\'inscription' };
    }

    // Consommer le code d'activation (usage unique)
    if (codeActivation) {
      await consommerCode(codeActivation.id, data.id);
      await effacerCodeCookie();
    }

    // Envoyer email de confirmation de réception
    if (formData.email_tuteur) {
      try {
        await sendEmail({
          to: formData.email_tuteur,
          subject: 'Confirmation de réception de votre inscription',
          html: confirmationInscriptionTemplate({
            parentName: `${formData.prenom_tuteur} ${formData.nom_tuteur}`,
            studentName: `${formData.prenom} ${formData.nom}`,
            formule: formData.formule_inscription || 'Non spécifiée',
          }),
        });
        logger.log('✅ Email de confirmation envoyé');
      } catch (emailError) {
        logger.error('❌ Erreur envoi email confirmation:', emailError);
        // Ne pas bloquer la création même si l'email échoue
      }
    }

    // Envoyer notification push aux admins si organisation définie
    if (organisationId) {
      try {
        const adminSubscriptions = await getAdminSubscriptionsForOrganisation(organisationId);

        if (adminSubscriptions.length > 0) {
          const studentName = `${formData.prenom} ${formData.nom}`;
          const formule = formData.formule_inscription || 'Non spécifiée';

          await sendPushToSubscriptions(adminSubscriptions, {
            title: 'Nouvelle inscription',
            body: `${studentName} - ${formule}`,
            icon: '/icon-192x192.png',
            data: {
              type: 'inscription',
              url: '/admin/inscriptions',
            },
          });

          logger.log('✅ Notification push admin envoyée');
        }
      } catch (notifError) {
        logger.error('❌ Erreur envoi notification admin:', notifError);
        // Ne pas bloquer la création même si la notification échoue
      }
    }

    revalidatePath('/admin/inscriptions');

    return { success: true, data };
  } catch (error) {
    logger.error('Erreur createInscription:', error);
    return {
      success: false,
      error: "Erreur lors de l'enregistrement de l'inscription",
    };
  }
}

/**
 * Met à jour le statut d'une inscription
 */
export async function updateInscriptionStatut(
  id: string,
  statut: 'en_attente' | 'contacte' | 'rdv_fixe' | 'refuse',
  notes?: string,
  dateRdv?: string,
  raisonRefus?: string
): Promise<ActionResult<Inscription>> {
  try {
    const orgId = await getCurrentUserOrganisationId();

    // Vérifier que l'inscription appartient à la même organisation
    if (orgId) {
      const inscription = await queryOne<{ organisation_id: string | null }>(
        `SELECT organisation_id FROM inscriptions WHERE id = $1`,
        [id]
      );

      if (inscription?.organisation_id !== orgId) {
        return { success: false, error: 'Inscription d\'une autre organisation' };
      }
    }

    // Construire dynamiquement la requête UPDATE
    const setClauses: string[] = ['statut = $1', 'updated_at = $2'];
    const params: unknown[] = [statut, new Date().toISOString()];
    let paramIndex = 3;

    if (notes !== undefined) {
      setClauses.push(`notes_admin = $${paramIndex++}`);
      params.push(notes);
    }
    if (dateRdv !== undefined) {
      setClauses.push(`date_rdv = $${paramIndex++}`);
      params.push(dateRdv);
    }
    if (raisonRefus !== undefined) {
      setClauses.push(`raison_refus = $${paramIndex++}`);
      params.push(raisonRefus);
    }

    params.push(id); // Pour le WHERE

    const data = await queryOne<Inscription>(
      `UPDATE inscriptions SET ${setClauses.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
      params
    );

    if (!data) {
      return { success: false, error: 'Inscription non trouvée' };
    }

    // Envoyer email selon le nouveau statut
    const inscriptionData = data as any;
    if (inscriptionData?.email_tuteur) {
      try {
        const parentName = `${inscriptionData.prenom_tuteur} ${inscriptionData.nom_tuteur}`;
        const studentName = `${inscriptionData.prenom} ${inscriptionData.nom}`;

        switch (statut) {
          case 'contacte':
            await sendEmail({
              to: inscriptionData.email_tuteur,
              subject: 'Votre inscription est en cours de traitement',
              html: inscriptionContacteeTemplate({
                parentName,
                studentName,
                notes,
              }),
            });
            logger.log('✅ Email "contacté" envoyé');
            break;

          case 'rdv_fixe':
            if (dateRdv) {
              await sendEmail({
                to: inscriptionData.email_tuteur,
                subject: 'Votre rendez-vous est confirmé',
                html: rendezVousFixeTemplate({
                  parentName,
                  studentName,
                  dateRdv,
                  notes,
                }),
              });
              logger.log('✅ Email "rendez-vous fixé" envoyé');
            }
            break;
        }
      } catch (emailError) {
        logger.error('❌ Erreur envoi email changement statut:', emailError);
        // Ne pas bloquer si l'email échoue
      }
    }

    revalidatePath('/admin/inscriptions');

    return { success: true, data };
  } catch (error) {
    logger.error('Erreur updateInscriptionStatut:', error);
    return {
      success: false,
      error: 'Erreur lors de la mise à jour du statut',
    };
  }
}

/**
 * Valide une inscription et la convertit en élève actif
 */
export async function validerInscription(
  inscriptionId: string
): Promise<ActionResult<Tables<'eleves'>>> {
  try {
    const orgId = await getCurrentUserOrganisationId();

    // 1. Récupérer l'inscription
    let sql = `SELECT * FROM inscriptions WHERE id = $1`;
    const params: unknown[] = [inscriptionId];

    if (orgId !== undefined && orgId !== null) {
      sql += ` AND organisation_id = $2`;
      params.push(orgId);
    }

    const inscription = await queryOne<Inscription>(sql, params);

    // 1 bis. Demande issue du bouton "Nouvelle année" : l'élève existe déjà,
    // on le restaure au lieu d'en créer un doublon
    const eleveLieId = (inscription as Inscription | null)?.eleve_id;
    if (eleveLieId) {
      const eleveEnAttente = await queryOne<{ id: string }>(
        `SELECT id FROM eleves WHERE id = $1 AND en_attente_reinscription = true`,
        [eleveLieId]
      );

      if (eleveEnAttente) {
        const reinscription = await reinscrireEleve(eleveLieId);
        if (!reinscription.success) {
          return { success: false, error: reinscription.error };
        }

        const eleveRestaure = await queryOne<Tables<'eleves'>>(
          `SELECT * FROM eleves WHERE id = $1`,
          [eleveLieId]
        );

        revalidatePath('/admin/inscriptions');

        return { success: true, data: eleveRestaure as Tables<'eleves'> };
      }
    }

    // 2. Vérifier que tous les champs obligatoires sont remplis
    const inscriptionData = inscription as any;
    const champsManquants: string[] = [];

    // Champs obligatoires - Identité élève
    if (!inscriptionData.nom || inscriptionData.nom.trim() === '') champsManquants.push('Nom de l\'élève');
    if (!inscriptionData.prenom || inscriptionData.prenom.trim() === '') champsManquants.push('Prénom de l\'élève');
    if (!inscriptionData.date_naissance) champsManquants.push('Date de naissance');
    if (!inscriptionData.sexe) champsManquants.push('Sexe');

    // Champs obligatoires - Tuteur
    if (!inscriptionData.nom_tuteur || inscriptionData.nom_tuteur.trim() === '') champsManquants.push('Nom du tuteur');
    if (!inscriptionData.prenom_tuteur || inscriptionData.prenom_tuteur.trim() === '') champsManquants.push('Prénom du tuteur');
    if (!inscriptionData.telephone_tuteur || inscriptionData.telephone_tuteur.trim() === '') champsManquants.push('Téléphone principal');
    if (!inscriptionData.telephone_maman || inscriptionData.telephone_maman.trim() === '') champsManquants.push('Téléphone maman');
    if (!inscriptionData.adresse || inscriptionData.adresse.trim() === '') champsManquants.push('Adresse');

    // Champs obligatoires - Autres
    if (inscriptionData.nombre_freres_soeurs === undefined || inscriptionData.nombre_freres_soeurs === null) {
      champsManquants.push('Nombre de frères et sœurs');
    }
    if (!inscriptionData.formule_inscription) champsManquants.push('Formule d\'inscription');

    // Si des champs manquent, retourner une erreur détaillée
    if (champsManquants.length > 0) {
      const listeChamps = champsManquants.map((c, i) => `${i + 1}. ${c}`).join('\n');
      return {
        success: false,
        error: `Impossible de valider l'inscription. Les champs suivants sont obligatoires mais non remplis :\n\n${listeChamps}\n\nVeuillez modifier l'inscription pour compléter ces informations.`
      };
    }

    // Debug: Vérifier la valeur de situation_parents et classe_id
    logger.log('🔍 situation_parents brute:', inscriptionData.situation_parents, 'Type:', typeof inscriptionData.situation_parents);
    logger.log('🎓 classe_id de l\'inscription:', inscriptionData.classe_id, 'Type:', typeof inscriptionData.classe_id);

    const eleveData: TablesInsert<'eleves'> = {
      nom: inscriptionData.nom,
      prenom: inscriptionData.prenom,
      date_naissance: inscriptionData.date_naissance,
      lieu_naissance: inscriptionData.lieu_naissance,
      sexe: inscriptionData.sexe,
      nom_tuteur: inscriptionData.nom_tuteur,
      prenom_tuteur: inscriptionData.prenom_tuteur,
      telephone_tuteur: inscriptionData.telephone_tuteur,
      telephone_tuteur_2: inscriptionData.telephone_tuteur_2,
      telephone_maman: inscriptionData.telephone_maman,
      // WhatsApp: au moins un doit être true (contrainte DB) - par défaut père si aucun sélectionné
      whatsapp_pere: inscriptionData.whatsapp_pere === true || !inscriptionData.whatsapp_maman,
      whatsapp_maman: inscriptionData.whatsapp_maman === true,
      email_tuteur: inscriptionData.email_tuteur,
      adresse: inscriptionData.adresse,
      code_postal: inscriptionData.code_postal,
      ville: inscriptionData.ville,
      situation_parents: inscriptionData.situation_parents && inscriptionData.situation_parents.trim() !== '' ? inscriptionData.situation_parents : null,
      nombre_freres_soeurs: inscriptionData.nombre_freres_soeurs,
      handicap: inscriptionData.handicap,
      allergies: inscriptionData.allergies,
      autorisation_sortie: inscriptionData.autorisation_sortie,
      autorisation_photo: inscriptionData.autorisation_photo,
      formule_inscription: inscriptionData.formule_inscription,
      classe_id: inscriptionData.classe_id || null, // Utilise la classe si assignée lors de l'inscription
      photo_url: inscriptionData.photo_url || null, // Copie la photo uploadée lors de l'inscription
      assurance_url: inscriptionData.assurance_url, // Obligatoire, validé avant
      organisation_id: orgId || undefined,
      actif: true,
      date_inscription: dateLocale(),
    };

    logger.log('📝 Données élève à créer - classe_id:', eleveData.classe_id);

    // Construire la requête INSERT pour élève
    const eleveFields: string[] = [];
    const eleveValues: unknown[] = [];
    const elevePlaceholders: string[] = [];
    let eleveParamIndex = 1;

    for (const [key, value] of Object.entries(eleveData)) {
      if (value !== undefined) {
        eleveFields.push(key);
        eleveValues.push(value);
        elevePlaceholders.push(`$${eleveParamIndex++}`);
      }
    }

    const eleve = await queryOne<Tables<'eleves'>>(
      `INSERT INTO eleves (${eleveFields.join(', ')})
       VALUES (${elevePlaceholders.join(', ')})
       RETURNING *`,
      eleveValues
    );

    if (!eleve) {
      throw new Error('Échec de la création de l\'élève');
    }

    logger.log('✅ Élève créé avec succès - ID:', (eleve as any)?.id, 'classe_id:', (eleve as any)?.classe_id);

    // 3. Créer ou lier le compte parent automatiquement (avec liaison automatique)
    if (inscriptionData.email_tuteur) {
      try {
        const { createOrLinkParentAccountNew } = await import('@/lib/helpers/parent-linking');

        const accountResult = await createOrLinkParentAccountNew(
          inscriptionData.email_tuteur,
          orgId || '',
          {
            nom: inscriptionData.nom_tuteur,
            prenom: inscriptionData.prenom_tuteur,
          },
          (eleve as any).id // ✅ Passer l'ID de l'élève pour créer automatiquement la liaison
        );

        if (accountResult.success) {
          logger.log(`✅ Compte parent créé/lié et liaison parent-élève créée pour ${inscriptionData.email_tuteur}`);
        } else {
          logger.error('[validerInscription] ERREUR CRITIQUE - Impossible de créer/lier le compte parent:', accountResult.error);
          throw new Error(`Erreur lors de la liaison du compte parent: ${accountResult.error}`);
        }
      } catch (error) {
        logger.error('Erreur lors de la création du compte parent:', error);
        throw error; // Remonter l'erreur pour bloquer la validation
      }
    }

    // 4. Mettre à jour l'inscription (statut validé + lien vers élève + organisation)
    await execute(
      `UPDATE inscriptions
       SET statut = 'valide', eleve_id = $1, organisation_id = $2, updated_at = $3
       WHERE id = $4`,
      [(eleve as any).id, orgId || null, new Date().toISOString(), inscriptionId]
    );

    // Envoyer notification push au parent (si email parent fourni)
    if (inscriptionData.email_tuteur) {
      logger.log('📤 [validerInscription] Préparation notification pour email:', inscriptionData.email_tuteur);

      try {
        // Récupérer le user_id depuis l'email (table users)
        const parentUser = await queryOne<{ id: string }>(
          `SELECT id FROM users WHERE email = $1`,
          [inscriptionData.email_tuteur]
        );

        if (parentUser) {
          const subscriptions = await getUserSubscriptions(parentUser.id);
          logger.log(`📤 [validerInscription] ${subscriptions.length} subscription(s) trouvée(s)`);

          if (subscriptions.length > 0) {
            const studentName = `${inscriptionData.prenom} ${inscriptionData.nom}`;
            const notifBody = `Inscription approuvée ✅ - ${inscriptionData.formule_inscription || 'Inscription validée'}`;

            const result = await sendPushToSubscriptions(subscriptions, {
              title: `Inscription de ${studentName}`,
              body: notifBody,
              icon: '/icon-192x192.png',
              data: {
                type: 'inscription',
                eleveId: (eleve as any).id,
                url: `/parent/enfants/${(eleve as any).id}`,
              },
            }).catch((error) => {
              logger.error('❌ [validerInscription] Erreur envoi notification:', error);
              return { sent: 0, failed: subscriptions.length };
            });

            logger.log(`✅ [validerInscription] Résultat: ${result.sent} envoyées, ${result.failed} échouées`);
          }
        } else {
          logger.log('⚠️ [validerInscription] User non trouvé pour email:', inscriptionData.email_tuteur);
        }
      } catch (error) {
        logger.error('❌ [validerInscription] Erreur récupération subscriptions:', error);
      }
    }

    revalidatePath('/admin/inscriptions');
    revalidatePath('/admin/eleves');
    revalidatePath('/admin/prises-en-charge');
    revalidatePath('/admin/parents');

    return { success: true, data: eleve };
  } catch (error) {
    logger.error('Erreur validerInscription:', error);
    return {
      success: false,
      error: "Erreur lors de la validation de l'inscription",
    };
  }
}

/**
 * Refuse une inscription
 */
export async function refuserInscription(
  inscriptionId: string,
  raison: string
): Promise<ActionResult> {
  try {
    const orgId = await getCurrentUserOrganisationId();

    // Vérifier que l'inscription appartient à la même organisation
    if (orgId) {
      const inscription = await queryOne<{ organisation_id: string | null }>(
        `SELECT organisation_id FROM inscriptions WHERE id = $1`,
        [inscriptionId]
      );

      if (inscription?.organisation_id !== orgId) {
        return { success: false, error: 'Inscription d\'une autre organisation' };
      }
    }

    // Récupérer les infos de l'inscription avant de la mettre à jour
    const inscriptionInfo = await queryOne<Inscription>(
      `SELECT * FROM inscriptions WHERE id = $1`,
      [inscriptionId]
    );

    await execute(
      `UPDATE inscriptions
       SET statut = 'refuse', raison_refus = $1, updated_at = $2
       WHERE id = $3`,
      [raison, new Date().toISOString(), inscriptionId]
    );

    // Envoyer email ET notification push au parent
    const inscData = inscriptionInfo as any;
    if (inscData?.email_tuteur) {
      // 1. Email (existant - garder)
      try {
        await sendEmail({
          to: inscData.email_tuteur,
          subject: 'Réponse à votre demande d\'inscription',
          html: inscriptionRefuseeTemplate({
            parentName: `${inscData.prenom_tuteur} ${inscData.nom_tuteur}`,
            studentName: `${inscData.prenom} ${inscData.nom}`,
            raison,
          }),
        });
        logger.log('✅ Email de refus envoyé');
      } catch (emailError) {
        logger.error('❌ Erreur envoi email refus:', emailError);
      }

      // 2. Notification push
      try {
        logger.log('📤 [refuserInscription] Préparation notification pour email:', inscData.email_tuteur);

        // Récupérer le user_id depuis l'email (table users)
        const parentUser = await queryOne<{ id: string }>(
          `SELECT id FROM users WHERE email = $1`,
          [inscData.email_tuteur]
        );

        if (parentUser) {
          const subscriptions = await getUserSubscriptions(parentUser.id);
          logger.log(`📤 [refuserInscription] ${subscriptions.length} subscription(s) trouvée(s)`);

          if (subscriptions.length > 0) {
            const studentName = `${inscData.prenom} ${inscData.nom}`;
            const notifBody = `Inscription refusée ❌ - ${raison}`;

            const result = await sendPushToSubscriptions(subscriptions, {
              title: `Inscription de ${studentName}`,
              body: notifBody,
              icon: '/icon-192x192.png',
              data: {
                type: 'inscription',
                url: '/parent/dashboard',
              },
            }).catch((error) => {
              logger.error('❌ [refuserInscription] Erreur envoi notification:', error);
              return { sent: 0, failed: subscriptions.length };
            });

            logger.log(`✅ [refuserInscription] Résultat: ${result.sent} envoyées, ${result.failed} échouées`);
          }
        }
      } catch (error) {
        logger.error('❌ [refuserInscription] Erreur récupération subscriptions:', error);
      }
    }

    revalidatePath('/admin/inscriptions');

    return { success: true };
  } catch (error) {
    logger.error('Erreur refuserInscription:', error);
    return {
      success: false,
      error: "Erreur lors du refus de l'inscription",
    };
  }
}

/**
 * Met à jour la classe assignée à une inscription
 */
export async function updateInscriptionClasse(
  inscriptionId: string,
  classeId: string | null
): Promise<ActionResult> {
  try {
    logger.log('[updateInscriptionClasse] DÉBUT - inscriptionId:', inscriptionId, 'classeId:', classeId);

    const inscription = await queryOne<{ statut: string }>(
      `SELECT statut FROM inscriptions WHERE id = $1`,
      [inscriptionId]
    );

    if (!inscription) {
      return { success: false, error: 'Inscription introuvable' };
    }

    if (inscription.statut === 'valide' || inscription.statut === 'refuse') {
      return {
        success: false,
        error: 'Impossible de modifier la classe d\'une inscription validée ou refusée'
      };
    }

    logger.log('[updateInscriptionClasse] Mise à jour classe_id:', classeId, 'pour inscription:', inscriptionId);

    await execute(
      `UPDATE inscriptions SET classe_id = $1, updated_at = $2 WHERE id = $3`,
      [classeId, new Date().toISOString(), inscriptionId]
    );

    logger.log('[updateInscriptionClasse] ✅ Mise à jour réussie - classe_id:', classeId);
    revalidatePath('/admin/inscriptions');
    revalidatePath(`/admin/inscriptions/${inscriptionId}`);

    return { success: true };
  } catch (error) {
    logger.error('Erreur updateInscriptionClasse:', error);
    return {
      success: false,
      error: "Erreur lors de la mise à jour de la classe",
    };
  }
}

export async function updateInscriptionFormule(
  inscriptionId: string,
  formuleInscription: string
): Promise<ActionResult> {
  try {
    logger.log('[updateInscriptionFormule] DÉBUT - inscriptionId:', inscriptionId, 'formule:', formuleInscription);

    const inscription = await queryOne<{ statut: string; organisation_id: string | null }>(
      `SELECT statut, organisation_id FROM inscriptions WHERE id = $1`,
      [inscriptionId]
    );

    if (!inscription) {
      return { success: false, error: 'Inscription introuvable' };
    }

    if (inscription.statut === 'valide' || inscription.statut === 'refuse') {
      return {
        success: false,
        error: 'Impossible de modifier la formule d\'une inscription validée ou refusée'
      };
    }

    // Déterminer la nouvelle organisation en fonction de la formule
    let organisationId: string | null = null;
    const organisations = await query<{ id: string; nom: string }>(
      `SELECT id, nom FROM organisations`
    );

    if (organisations && organisations.length > 0) {
      const formuleLower = formuleInscription.toLowerCase();
      if (formuleLower.includes('arabe') && !formuleLower.includes('adulte')) {
        const orgArabe = organisations.find(o => o.nom.toLowerCase().includes('arabe'));
        organisationId = orgArabe?.id || null;
      } else {
        const orgQoran = organisations.find(o =>
          o.nom.toLowerCase().includes('qoran') || o.nom.toLowerCase().includes('coran')
        );
        organisationId = orgQoran?.id || null;
      }
    }

    const result = await execute(
      `UPDATE inscriptions SET formule_inscription = $1, organisation_id = $2, updated_at = $3 WHERE id = $4`,
      [formuleInscription, organisationId, new Date().toISOString(), inscriptionId]
    );

    const organisationChanged = organisationId !== inscription.organisation_id;
    logger.log('[updateInscriptionFormule] ✅ Mise à jour réussie - rowCount:', result.rowCount, 'organisation_id:', organisationId, 'orgChanged:', organisationChanged);
    revalidatePath('/admin/inscriptions');
    revalidatePath(`/admin/inscriptions/${inscriptionId}`);

    return { success: true, data: { organisationChanged } };
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    logger.error('Erreur updateInscriptionFormule:', errMsg, error);
    return {
      success: false,
      error: `Erreur formule: ${errMsg}`,
    };
  }
}

/**
 * Crée une nouvelle inscription adulte (formulaire public)
 * Adapté pour les adultes sans les champs tuteur/famille
 */
export async function createInscriptionAdulte(
  formData: {
    nom: string;
    prenom: string;
    date_naissance: string;
    lieu_naissance: string | null;
    sexe: 'M' | 'F';
    telephone_principal: string;
    email: string;
    adresse: string;
    code_postal: string | null;
    ville: string | null;
    situation_personnelle: string | null;
    handicap: string | null;
    allergies: string | null;
    autorisation_photo: boolean;
    besoin_prise_en_charge: boolean;
    accepte_prise_en_charge: boolean;
    formule_inscription: string;
    classe_id: string | null;
    photo_url: string | null;
    assurance_url: string | null;
  }
): Promise<ActionResult<Inscription>> {
  logger.log('🟦 [ADULTE] ========== DÉBUT createInscriptionAdulte ==========');
  logger.log('🟦 [ADULTE] formData reçu:', JSON.stringify(formData, null, 2));

  try {
    const ip = await getClientIpFromHeaders();
    if (await isRateLimited(`inscription:${ip}`, RATE_LIMITS.INSCRIPTION)) {
      return { success: false, error: 'Trop de soumissions. Reessayez dans 1 heure.' };
    }

    // Code d'activation obligatoire pour le formulaire public (pas pour un admin connecté)
    const role = await getCurrentUserRole();
    const codeActivation = role === 'admin' ? null : await lireCodeValideDepuisCookie();

    if (role !== 'admin' && !codeActivation) {
      return { success: false, error: 'Code d\'activation invalide ou expiré. Recommencez l\'inscription.' };
    }

    // Déterminer l'organisation selon la formule
    let organisationId: string | null = null;

    const organisations = await query<{ id: string; nom: string }>(
      `SELECT id, nom FROM organisations`
    );

    logger.log('🟦 [ADULTE] Organisations récupérées:', organisations?.length);

    if (organisations && organisations.length > 0) {
      const formule = formData.formule_inscription?.toLowerCase() || '';
      logger.log('🟦 [ADULTE] Formule (lowercase):', formule);

      if (formule.includes('arabe') && !formule.includes('adulte')) {
        const orgArabe = organisations.find(o => o.nom.toLowerCase().includes('arabe'));
        organisationId = orgArabe?.id || null;
        logger.log('🟦 [ADULTE] Organisation Arabe trouvée:', orgArabe?.nom, orgArabe?.id);
      } else {
        const orgQoran = organisations.find(o =>
          o.nom.toLowerCase().includes('qoran') || o.nom.toLowerCase().includes('coran')
        );
        organisationId = orgQoran?.id || null;
        logger.log('🟦 [ADULTE] Organisation Qoran trouvée:', orgQoran?.nom, orgQoran?.id);
      }
    }

    // Générer l'avatar si pas de photo
    const generatedPhotoUrl = formData.photo_url || generateAvatarUrl(formData.prenom, formData.nom);
    logger.log('🟦 [ADULTE] Photo URL originale:', formData.photo_url);
    logger.log('🟦 [ADULTE] Photo URL finale (avec avatar si besoin):', generatedPhotoUrl);

    // Mapper les champs adulte vers les champs BDD
    const dataToInsert = {
      // Identité
      nom: formData.nom,
      prenom: formData.prenom,
      date_naissance: formData.date_naissance,
      lieu_naissance: formData.lieu_naissance,
      sexe: formData.sexe,

      // Coordonnées (mappées vers champs tuteur)
      telephone_tuteur: formData.telephone_principal,
      email_tuteur: formData.email,
      adresse: formData.adresse,
      code_postal: formData.code_postal,
      ville: formData.ville,

      // Situation personnelle (mappée vers situation_parents)
      situation_parents: formData.situation_personnelle,

      // Champs tuteur/famille = NULL pour adultes
      nom_tuteur: formData.nom, // Même nom que l'adulte pour cohérence
      prenom_tuteur: formData.prenom, // Même prénom
      telephone_maman: formData.telephone_principal, // Même tél pour cohérence
      telephone_tuteur_2: null,
      nombre_freres_soeurs: 0,
      autorisation_sortie: false, // N/A pour adultes

      // WhatsApp: au moins un doit être true (contrainte DB)
      whatsapp_pere: true,
      whatsapp_maman: false,

      // Informations spécifiques
      handicap: formData.handicap,
      allergies: formData.allergies,
      autorisation_photo: formData.autorisation_photo,
      accepte_prise_en_charge: formData.accepte_prise_en_charge,

      // Formule, classe et photo
      formule_inscription: formData.formule_inscription,
      classe_id: formData.classe_id,
      photo_url: generatedPhotoUrl,
      assurance_url: formData.assurance_url,

      // Métadonnées
      statut: 'en_attente',
      organisation_id: organisationId,
      type_inscrit: 'adulte', // ← IMPORTANT : Marquer comme inscription adulte
    };

    logger.log('🟦 [ADULTE] dataToInsert préparé:', JSON.stringify(dataToInsert, null, 2));

    // Construire la requête INSERT dynamiquement
    const fields: string[] = [];
    const values: unknown[] = [];
    const placeholders: string[] = [];
    let paramIndex = 1;

    for (const [key, value] of Object.entries(dataToInsert)) {
      if (value !== undefined) {
        fields.push(key);
        values.push(value);
        placeholders.push(`$${paramIndex++}`);
      }
    }

    const data = await queryOne<Inscription>(
      `INSERT INTO inscriptions (${fields.join(', ')})
       VALUES (${placeholders.join(', ')})
       RETURNING *`,
      values
    );

    if (!data) {
      return { success: false, error: 'Échec de la création de l\'inscription adulte' };
    }

    logger.log('✅ [ADULTE] Inscription créée avec succès, ID:', (data as any)?.id);

    // Consommer le code d'activation (usage unique)
    if (codeActivation) {
      await consommerCode(codeActivation.id, data.id);
      await effacerCodeCookie();
    }

    // Envoyer email de confirmation (avec le nom/prénom de l'adulte lui-même)
    if (formData.email) {
      try {
        logger.log('📧 [ADULTE] Envoi email de confirmation à:', formData.email);
        await sendEmail({
          to: formData.email,
          subject: 'Confirmation de réception de votre inscription',
          html: confirmationInscriptionTemplate({
            parentName: `${formData.prenom} ${formData.nom}`,
            studentName: `${formData.prenom} ${formData.nom}`, // Même personne
            formule: formData.formule_inscription || 'Non spécifiée',
          }),
        });
        logger.log('✅ [ADULTE] Email de confirmation envoyé');
      } catch (emailError) {
        logger.error('❌ [ADULTE] Erreur envoi email confirmation:', emailError);
      }
    }

    // Envoyer notification push aux admins si organisation définie
    if (organisationId) {
      try {
        const adminSubscriptions = await getAdminSubscriptionsForOrganisation(organisationId);

        if (adminSubscriptions.length > 0) {
          const studentName = `${formData.prenom} ${formData.nom}`;
          const formule = formData.formule_inscription || 'Non spécifiée';

          await sendPushToSubscriptions(adminSubscriptions, {
            title: 'Nouvelle inscription (adulte)',
            body: `${studentName} - ${formule}`,
            icon: '/icon-192x192.png',
            data: {
              type: 'inscription',
              url: '/admin/inscriptions',
            },
          });

          logger.log('✅ [ADULTE] Notification push admin envoyée');
        }
      } catch (notifError) {
        logger.error('❌ [ADULTE] Erreur envoi notification admin:', notifError);
      }
    }

    revalidatePath('/admin/inscriptions');
    logger.log('🟦 [ADULTE] ========== FIN createInscriptionAdulte (SUCCÈS) ==========');

    return { success: true, data };
  } catch (error) {
    logger.error('❌ [ADULTE] ========== ERREUR createInscriptionAdulte ==========');
    logger.error('❌ [ADULTE] Type erreur:', typeof error);
    logger.error('❌ [ADULTE] Erreur complète:', error);
    if (error instanceof Error) {
      logger.error('❌ [ADULTE] Message:', error.message);
      logger.error('❌ [ADULTE] Stack:', error.stack);
    }
    return {
      success: false,
      error: "Erreur lors de l'enregistrement de l'inscription adulte",
    };
  }
}

/**
 * Supprime une inscription spécifique (uniquement si validée ou refusée)
 */
export async function supprimerInscription(
  inscriptionId: string
): Promise<ActionResult> {
  try {
    const orgId = await getCurrentUserOrganisationId();

    // Vérifier que l'inscription existe, appartient à l'organisation et est terminée
    let sql = `SELECT id, organisation_id, statut, eleve_id FROM inscriptions WHERE id = $1`;
    const params: unknown[] = [inscriptionId];

    if (orgId !== undefined && orgId !== null) {
      sql += ` AND organisation_id = $2`;
      params.push(orgId);
    }

    const inscription = await queryOne<{ id: string; organisation_id: string | null; statut: string; eleve_id: string | null }>(sql, params);

    if (!inscription) {
      return {
        success: false,
        error: 'Inscription introuvable ou accès non autorisé',
      };
    }

    // L'élève lié est supprimé définitivement avec son inscription
    if (inscription.eleve_id) {
      const suppressionEleve = await deleteElevePermanently(inscription.eleve_id);
      if (!suppressionEleve.success) {
        return { success: false, error: suppressionEleve.error };
      }
    }

    // Supprimer l'inscription (toutes les inscriptions peuvent être supprimées)
    await execute(`DELETE FROM inscriptions WHERE id = $1`, [inscriptionId]);

    revalidatePath('/admin/inscriptions');

    return { success: true };
  } catch (error) {
    logger.error('Erreur supprimerInscription:', error);
    return {
      success: false,
      error: "Erreur lors de la suppression de l'inscription",
    };
  }
}

/**
 * Supprime toutes les inscriptions validées ou refusées de l'organisation courante
 */
export async function supprimerToutesLesInscriptions(): Promise<ActionResult<{
  count: number;
}>> {
  try {
    const orgId = await getCurrentUserOrganisationId();

    if (orgId === undefined || orgId === null) {
      return {
        success: false,
        error: 'Organisation non trouvée',
      };
    }

    // Compter les inscriptions validées/refusées à supprimer
    const countResult = await queryOne<{ count: number }>(
      `SELECT COUNT(*) as count FROM inscriptions
       WHERE organisation_id = $1 AND statut IN ('valide', 'refuse')`,
      [orgId]
    );

    // Supprimer uniquement les inscriptions validées ou refusées
    await execute(
      `DELETE FROM inscriptions WHERE organisation_id = $1 AND statut IN ('valide', 'refuse')`,
      [orgId]
    );

    revalidatePath('/admin/inscriptions');

    return {
      success: true,
      data: { count: Number(countResult?.count) || 0 },
    };
  } catch (error) {
    logger.error('Erreur supprimerToutesLesInscriptions:', error);
    return {
      success: false,
      error: 'Erreur lors de la suppression des inscriptions',
    };
  }
}
