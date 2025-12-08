'use server';

import { Resend } from 'resend';

export type EmailResult = {
  success: boolean;
  error?: string;
  emailId?: string;
};

/**
 * Service centralisé d'envoi d'emails via Resend
 */
export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<EmailResult> {
  try {
    // Vérifier la configuration
    if (!process.env.RESEND_API_KEY) {
      console.error('❌ RESEND_API_KEY non configurée');
      return {
        success: false,
        error: 'Configuration email manquante',
      };
    }

    const resend = new Resend(process.env.RESEND_API_KEY);
    const fromEmail = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';
    const fromName = process.env.RESEND_FROM_NAME || 'Mosquée-Omar';

    // Log pour debug
    console.log('📧 Envoi email:', {
      to: params.to,
      subject: params.subject,
      from: `${fromName} <${fromEmail}>`,
    });

    // Envoyer l'email
    const { data, error } = await resend.emails.send({
      from: `${fromName} <${fromEmail}>`,
      to: params.to,
      subject: params.subject,
      html: params.html,
    });

    if (error) {
      console.error('❌ Erreur Resend:', error);
      return {
        success: false,
        error: error.message || 'Erreur lors de l\'envoi',
      };
    }

    console.log('✅ Email envoyé - ID:', data?.id);

    return {
      success: true,
      emailId: data?.id,
    };
  } catch (error) {
    console.error('❌ Erreur envoi email:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue',
    };
  }
}
