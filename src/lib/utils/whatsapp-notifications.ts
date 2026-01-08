import { generateWhatsAppLink } from './whatsapp';
import { logger } from '@/lib/utils/logger';

// =====================================================
// CONFIGURATION
// =====================================================

/**
 * Configuration WhatsApp Business API
 * Pour une vraie implémentation, utiliser les variables d'environnement
 */
const WHATSAPP_CONFIG = {
  // API Business (Twilio, Meta, etc.)
  apiEnabled: false, // Mettre à true si API configurée
  apiUrl: process.env.WHATSAPP_API_URL || '',
  apiKey: process.env.WHATSAPP_API_KEY || '',
  phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',

  // Numéro de l'école (pour liens wa.me)
  ecolePhone: process.env.WHATSAPP_ECOLE_PHONE || '+33123456789',
};

// =====================================================
// TYPES
// =====================================================

export type NotificationType =
  | 'justification_validee'
  | 'justification_refusee'
  | 'absence_detectee'
  | 'inscription_validee'
  | 'rappel_rdv';

export type NotificationData = {
  type: NotificationType;
  recipientPhone: string;
  recipientName: string;
  data: Record<string, any>;
};

// =====================================================
// TEMPLATES DE MESSAGES
// =====================================================

/**
 * Génère le message WhatsApp selon le type de notification
 */
function generateMessageTemplate(notif: NotificationData): string {
  const { type, recipientName, data } = notif;

  switch (type) {
    case 'justification_validee':
      return `السلام عليكم ورحمة الله وبركاته ${recipientName},\n\n` +
        `✅ Votre justification d'absence pour ${data.eleveNom} du ${data.dateAbsence} a été validée.\n\n` +
        (data.noteValideur ? `Note : ${data.noteValideur}\n\n` : '') +
        `Cordialement,\n` +
        `Mosquée Omar`;

    case 'justification_refusee':
      return `السلام عليكم ورحمة الله وبركاته ${recipientName},\n\n` +
        `❌ Votre justification d'absence pour ${data.eleveNom} du ${data.dateAbsence} a été refusée.\n\n` +
        `Raison : ${data.raisonRefus}\n\n` +
        `Pour plus d'informations, veuillez nous contacter.\n\n` +
        `Cordialement,\n` +
        `Mosquée Omar`;

    case 'absence_detectee':
      return `السلام عليكم ورحمة الله وبركاته ${recipientName},\n\n` +
        `⚠️ Nous avons constaté l'absence de ${data.eleveNom} le ${data.dateAbsence}.\n\n` +
        `Si cette absence est justifiée, merci de soumettre une justification via votre espace parent.\n\n` +
        `Cordialement,\n` +
        ` Mosquée Omar`;

    case 'inscription_validee':
      return `السلام عليكم ورحمة الله وبركاته ${recipientName},\n\n` +
        `✅ L'inscription de ${data.eleveNom} a été validée !\n\n` +
        `Classe assignée : ${data.classenom}\n` +
        `Formule : ${data.formule}\n\n` +
        `Vous serez contacté prochainement pour les détails pratiques.\n\n` +
        `Bienvenue à la Mosquée Omar !\n\n` +
        `Cordialement,\n` +
        `L'équipe pédagogique`;

    case 'rappel_rdv':
      return `السلام عليكم ورحمة الله وبركاته ${recipientName},\n\n` +
        `📅 Rappel : Vous avez un rendez-vous le ${data.dateRdv} à ${data.heureRdv} concernant l'inscription de ${data.eleveNom}.\n\n` +
        `Nous vous attendons avec plaisir.\n\n` +
        `Cordialement,\n` +
        ` Mosquée Omar`;

    default:
      return `السلام عليكم ورحمة الله وبركاته ${recipientName},\n\n` +
        `Vous avez reçu une notification de la Mosquée Omar.\n\n` +
        `Cordialement,\n` +
        `L'équipe pédagogique`;
  }
}

// =====================================================
// ENVOI NOTIFICATIONS (Liens wa.me)
// =====================================================

/**
 * Génère un lien WhatsApp avec message pré-rempli
 * Approche pragmatique sans nécessiter API Business
 */
export function generateWhatsAppNotificationLink(notif: NotificationData): string {
  const message = generateMessageTemplate(notif);
  return generateWhatsAppLink(notif.recipientPhone, message);
}

/**
 * Ouvre WhatsApp avec le message pré-rempli (côté client uniquement)
 * À utiliser dans les composants avec window.open()
 */
export function openWhatsAppNotification(notif: NotificationData): void {
  if (typeof window === 'undefined') {
    logger.warn('openWhatsAppNotification ne peut être appelé que côté client');
    return;
  }

  const link = generateWhatsAppNotificationLink(notif);
  window.open(link, '_blank');
}

// =====================================================
// ENVOI NOTIFICATIONS (API Business) - FUTUR
// =====================================================

/**
 * Envoie une notification via l'API WhatsApp Business
 * @returns Success ou erreur
 */
export async function sendWhatsAppNotificationAPI(notif: NotificationData): Promise<{
  success: boolean;
  error?: string;
  messageId?: string;
}> {
  if (!WHATSAPP_CONFIG.apiEnabled) {
    return {
      success: false,
      error: 'API WhatsApp Business non configurée. Utilisez les liens wa.me.',
    };
  }

  try {
    // TODO: Implémenter l'appel API selon le provider (Twilio, Meta, etc.)
    /*
    // Exemple avec Twilio
    const response = await fetch(`${WHATSAPP_CONFIG.apiUrl}/messages`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${WHATSAPP_CONFIG.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: notif.recipientPhone,
        type: 'text',
        text: {
          body: generateMessageTemplate(notif),
        },
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      return { success: false, error: error.message };
    }

    const data = await response.json();
    return { success: true, messageId: data.id };
    */

    // Temporaire : retourne erreur
    return {
      success: false,
      error: 'Envoi API non implémenté. Utilisez generateWhatsAppNotificationLink() pour l\'instant.',
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue',
    };
  }
}

// =====================================================
// HELPERS
// =====================================================

/**
 * Envoie une notification de justification validée
 */
export function notifyJustificationValidee(data: {
  parentPhone: string;
  parentNom: string;
  eleveNom: string;
  dateAbsence: string;
  noteValideur?: string;
}): string {
  return generateWhatsAppNotificationLink({
    type: 'justification_validee',
    recipientPhone: data.parentPhone,
    recipientName: data.parentNom,
    data: {
      eleveNom: data.eleveNom,
      dateAbsence: data.dateAbsence,
      noteValideur: data.noteValideur,
    },
  });
}

/**
 * Envoie une notification de justification refusée
 */
export function notifyJustificationRefusee(data: {
  parentPhone: string;
  parentNom: string;
  eleveNom: string;
  dateAbsence: string;
  raisonRefus: string;
}): string {
  return generateWhatsAppNotificationLink({
    type: 'justification_refusee',
    recipientPhone: data.parentPhone,
    recipientName: data.parentNom,
    data: {
      eleveNom: data.eleveNom,
      dateAbsence: data.dateAbsence,
      raisonRefus: data.raisonRefus,
    },
  });
}

/**
 * Envoie une notification d'absence détectée
 */
export function notifyAbsenceDetectee(data: {
  parentPhone: string;
  parentNom: string;
  eleveNom: string;
  dateAbsence: string;
}): string {
  return generateWhatsAppNotificationLink({
    type: 'absence_detectee',
    recipientPhone: data.parentPhone,
    recipientName: data.parentNom,
    data: {
      eleveNom: data.eleveNom,
      dateAbsence: data.dateAbsence,
    },
  });
}

/**
 * Envoie une notification d'inscription validée
 */
export function notifyInscriptionValidee(data: {
  tuteurPhone: string;
  tuteurNom: string;
  eleveNom: string;
  classeNom: string;
  formule: string;
}): string {
  return generateWhatsAppNotificationLink({
    type: 'inscription_validee',
    recipientPhone: data.tuteurPhone,
    recipientName: data.tuteurNom,
    data: {
      eleveNom: data.eleveNom,
      classeNom: data.classeNom,
      formule: data.formule,
    },
  });
}
