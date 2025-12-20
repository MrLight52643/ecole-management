'use server';

import { Resend } from 'resend';

/**
 * Envoie un email au professeur avec ses identifiants de connexion via Resend
 */
export async function sendProfesseurCredentials(
  email: string,
  password: string,
  professeurName: string
): Promise<{ success: boolean; error?: string }> {
  try {
    console.log('='.repeat(60));
    console.log('📧 ENVOI EMAIL AU PROFESSEUR');
    console.log('='.repeat(60));
    console.log(`Destinataire: ${email}`);
    console.log(`Nom: ${professeurName}`);
    console.log('─'.repeat(60));

    if (!process.env.RESEND_API_KEY) {
      console.error('❌ RESEND_API_KEY non configurée');
      return {
        success: false,
        error: 'Configuration email manquante (RESEND_API_KEY)',
      };
    }

    const resend = new Resend(process.env.RESEND_API_KEY);
    const fromEmail = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';
    const fromName = process.env.RESEND_FROM_NAME || 'École Coranique';
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3004';

    const { data, error } = await resend.emails.send({
      from: `${fromName} <${fromEmail}>`,
      to: email,
      subject: 'Vos identifiants de connexion - Espace Professeur',
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <style>
              body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 20px; }
              .header { background-color: #059669; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
              .content { background-color: #f9fafb; padding: 30px; border: 1px solid #e5e7eb; }
              .credentials { background-color: white; padding: 20px; margin: 20px 0; border-left: 4px solid #059669; }
              .button { display: inline-block; background-color: #059669; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
              .warning { background-color: #FEF3C7; border-left: 4px solid #F59E0B; padding: 15px; margin: 20px 0; }
              .footer { text-align: center; padding: 20px; color: #6B7280; font-size: 14px; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <h1>Bienvenue ${professeurName}</h1>
              </div>
              <div class="content">
                <p>Votre compte professeur a été créé avec succès.</p>

                <div class="credentials">
                  <h3>🔐 Vos identifiants de connexion :</h3>
                  <p><strong>Email :</strong> ${email}</p>
                  <p><strong>Mot de passe temporaire :</strong> <code style="background: #f3f4f6; padding: 4px 8px; border-radius: 4px;">${password}</code></p>
                </div>

                <p style="text-align: center;">
                  <a href="${appUrl}/login" class="button">Se connecter maintenant</a>
                </p>

                <div class="warning">
                  <p><strong>⚠️ Important :</strong></p>
                  <p>Pour des raisons de sécurité, veuillez <strong>modifier votre mot de passe</strong> dès votre première connexion.</p>
                  <p>Vous pouvez le faire dans la section <strong>Paramètres</strong> après vous être connecté.</p>
                </div>

                <p>Si vous rencontrez des difficultés pour vous connecter, n'hésitez pas à contacter l'administration.</p>
              </div>
              <div class="footer">
                <p>Cet email a été envoyé automatiquement, merci de ne pas y répondre.</p>
                <p>&copy; ${new Date().getFullYear()} ${fromName}. Tous droits réservés.</p>
              </div>
            </div>
          </body>
        </html>
      `,
    });

    if (error) {
      console.error('❌ Erreur Resend:', error);
      return {
        success: false,
        error: error.message || 'Erreur lors de l\'envoi de l\'email',
      };
    }

    console.log('✅ Email envoyé avec succès via Resend');
    console.log('ID:', data?.id);
    console.log('='.repeat(60));

    return { success: true };
  } catch (error) {
    console.error('❌ Erreur lors de l\'envoi de l\'email:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de l\'envoi de l\'email',
    };
  }
}

/**
 * Envoie un email au parent avec ses identifiants de connexion via Resend
 */
export async function sendParentCredentials(
  email: string,
  password: string,
  parentName: string
): Promise<{ success: boolean; error?: string }> {
  try {
    // Log dans la console pour debug (conservé)
    console.log('='.repeat(60));
    console.log('📧 ENVOI EMAIL AU PARENT');
    console.log('='.repeat(60));
    console.log(`Destinataire: ${email}`);
    console.log(`Nom: ${parentName}`);
    console.log('─'.repeat(60));

    // Vérifier que les variables d'environnement sont configurées
    if (!process.env.RESEND_API_KEY) {
      console.error('❌ RESEND_API_KEY non configurée');
      return {
        success: false,
        error: 'Configuration email manquante (RESEND_API_KEY)',
      };
    }

    // Initialiser Resend
    const resend = new Resend(process.env.RESEND_API_KEY);

    const fromEmail = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';
    const fromName = process.env.RESEND_FROM_NAME || 'École Coranique';
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3004';

    // Envoyer l'email
    const { data, error } = await resend.emails.send({
      from: `${fromName} <${fromEmail}>`,
      to: email,
      subject: 'Vos identifiants de connexion - Espace Parent',
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <style>
              body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 20px; }
              .header { background-color: #4F46E5; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
              .content { background-color: #f9fafb; padding: 30px; border: 1px solid #e5e7eb; }
              .credentials { background-color: white; padding: 20px; margin: 20px 0; border-left: 4px solid #4F46E5; }
              .button { display: inline-block; background-color: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
              .warning { background-color: #FEF3C7; border-left: 4px solid #F59E0B; padding: 15px; margin: 20px 0; }
              .footer { text-align: center; padding: 20px; color: #6B7280; font-size: 14px; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <h1>Bienvenue ${parentName}</h1>
              </div>
              <div class="content">
                <p>Votre compte parent a été créé avec succès.</p>

                <div class="credentials">
                  <h3>🔐 Vos identifiants de connexion :</h3>
                  <p><strong>Email :</strong> ${email}</p>
                  <p><strong>Mot de passe temporaire :</strong> <code style="background: #f3f4f6; padding: 4px 8px; border-radius: 4px;">${password}</code></p>
                </div>

                <p style="text-align: center;">
                  <a href="${appUrl}/login" class="button">Se connecter maintenant</a>
                </p>

                <div class="warning">
                  <p><strong>⚠️ Important :</strong></p>
                  <p>Pour des raisons de sécurité, veuillez <strong>modifier votre mot de passe</strong> dès votre première connexion.</p>
                  <p>Vous pouvez le faire dans la section <strong>Paramètres</strong> après vous être connecté.</p>
                </div>

                <p>Si vous rencontrez des difficultés pour vous connecter, n'hésitez pas à contacter l'administration.</p>
              </div>
              <div class="footer">
                <p>Cet email a été envoyé automatiquement, merci de ne pas y répondre.</p>
                <p>&copy; ${new Date().getFullYear()} ${fromName}. Tous droits réservés.</p>
              </div>
            </div>
          </body>
        </html>
      `,
    });

    if (error) {
      console.error('❌ Erreur Resend:', error);
      return {
        success: false,
        error: error.message || 'Erreur lors de l\'envoi de l\'email',
      };
    }

    console.log('✅ Email envoyé avec succès via Resend');
    console.log('ID:', data?.id);
    console.log('='.repeat(60));

    return { success: true };
  } catch (error) {
    console.error('❌ Erreur lors de l\'envoi de l\'email:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de l\'envoi de l\'email',
    };
  }
}
