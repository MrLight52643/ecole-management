import * as nodemailer from 'nodemailer';
import { logger } from '@/lib/utils/logger';

// Configuration du transporteur SMTP
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  secure: false, // true pour port 465, false pour autres ports
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  },
});

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

/**
 * Envoie un email via SMTP
 */
export async function sendEmail({ to, subject, html, text }: EmailOptions) {
  try {
    // Vérifier la configuration SMTP
    if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASSWORD) {
      logger.error('❌ Configuration SMTP manquante dans .env.local');
      return {
        success: false,
        error: 'Configuration SMTP manquante. Veuillez vérifier les variables d\'environnement.',
      };
    }

    const info = await transporter.sendMail({
      from: `"${process.env.SMTP_FROM_NAME || 'Mosquée Omar'}" <${process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER}>`,
      to,
      subject,
      text: text || html.replace(/<[^>]*>/g, ''), // Fallback texte brut si non fourni
      html,
    });

    logger.log('✅ Email envoyé avec succès:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    logger.error('❌ Erreur lors de l\'envoi de l\'email:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue lors de l\'envoi de l\'email',
    };
  }
}

/**
 * Vérifie la connexion SMTP (pour tester la configuration)
 */
export async function verifySmtpConnection() {
  try {
    await transporter.verify();
    logger.log('✅ Connexion SMTP vérifiée avec succès');
    return { success: true };
  } catch (error) {
    logger.error('❌ Erreur de connexion SMTP:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur de connexion SMTP',
    };
  }
}
