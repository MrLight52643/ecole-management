'use server';

import nodemailer from 'nodemailer';
import { logger } from '@/lib/utils/logger';

export type EmailResult = {
  success: boolean;
  error?: string;
  emailId?: string;
};

/**
 * Service centralisé d'envoi d'emails via SMTP Hostinger
 */
export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<EmailResult> {
  try {
    // Vérifier la configuration
    if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASSWORD) {
      logger.error('❌ Configuration SMTP manquante');
      return {
        success: false,
        error: 'Configuration SMTP manquante',
      };
    }

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '465'),
      secure: process.env.SMTP_SECURE !== 'false',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASSWORD,
      },
    });

    const fromEmail = process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER;
    const fromName = process.env.SMTP_FROM_NAME || 'Mosquée Omar';

    logger.log('📧 Envoi email (SMTP Hostinger):', {
      to: params.to,
      subject: params.subject,
      from: `${fromName} <${fromEmail}>`,
    });

    const result = await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to: params.to,
      subject: params.subject,
      html: params.html,
    });

    logger.log('✅ Email envoyé via SMTP Hostinger');

    return {
      success: true,
      emailId: result.messageId,
    };
  } catch (error: any) {
    logger.error('❌ Erreur SMTP:', error);
    return {
      success: false,
      error: error.message || 'Erreur inconnue',
    };
  }
}
