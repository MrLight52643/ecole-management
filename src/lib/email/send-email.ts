'use server';

import * as brevo from '@getbrevo/brevo';
import { logger } from '@/lib/utils/logger';

export type EmailResult = {
  success: boolean;
  error?: string;
  emailId?: string;
};

/**
 * Service centralisé d'envoi d'emails via Brevo
 */
export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<EmailResult> {
  try {
    // Vérifier la configuration
    if (!process.env.BREVO_API_KEY) {
      logger.error('❌ BREVO_API_KEY non configurée');
      return {
        success: false,
        error: 'Configuration email manquante',
      };
    }

    const apiInstance = new brevo.TransactionalEmailsApi();
    apiInstance.setApiKey(brevo.TransactionalEmailsApiApiKeys.apiKey, process.env.BREVO_API_KEY);

    const fromEmail = process.env.BREVO_FROM_EMAIL || 'noreply@updates.brevo.com';
    const fromName = process.env.BREVO_FROM_NAME || 'Mosquée Omar';

    // Log pour debug
    logger.log('📧 Envoi email (BREVO):', {
      to: params.to,
      subject: params.subject,
      from: `${fromName} <${fromEmail}>`,
    });

    const sendSmtpEmail = new brevo.SendSmtpEmail();
    sendSmtpEmail.sender = { name: fromName, email: fromEmail };
    sendSmtpEmail.to = [{ email: params.to }];
    sendSmtpEmail.subject = params.subject;
    sendSmtpEmail.htmlContent = params.html;

    // Envoyer l'email
    await apiInstance.sendTransacEmail(sendSmtpEmail);

    logger.log('✅ Email envoyé via Brevo');

    return {
      success: true,
    };
  } catch (error: any) {
    logger.error('❌ Erreur Brevo:', error);
    return {
      success: false,
      error: error.message || 'Erreur inconnue',
    };
  }
}
