'use server';

import { createClient } from '@/lib/supabase/server';
import { sendEmail } from '@/lib/email/send-email';
import { passwordChangedTemplate, resetPasswordTemplate } from '@/lib/email/templates';

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
};

/**
 * Changer le mot de passe de l'utilisateur connecté
 */
export async function changePassword(
  oldPassword: string,
  newPassword: string
): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    // Vérifier que l'utilisateur est authentifié
    const { data: { user }, error: userError } = await supabase.auth.getUser();

    if (userError || !user) {
      return { success: false, error: 'Non authentifié' };
    }

    // Vérifier l'ancien mot de passe en tentant de se reconnecter
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: user.email!,
      password: oldPassword,
    });

    if (signInError) {
      return { success: false, error: 'Ancien mot de passe incorrect' };
    }

    // Mettre à jour le mot de passe
    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (updateError) {
      return { success: false, error: updateError.message };
    }

    // Envoyer email de notification
    try {
      await sendEmail({
        to: user.email!,
        subject: 'Confirmation de changement de mot de passe',
        html: passwordChangedTemplate({
          userName: user.email!,
        }),
      });
      console.log('✅ Email de notification changement mot de passe envoyé');
    } catch (emailError) {
      console.error('❌ Erreur envoi email notification:', emailError);
      // Ne pas bloquer si l'email échoue
    }

    return {
      success: true,
      message: 'Mot de passe modifié avec succès',
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la modification du mot de passe',
    };
  }
}

/**
 * Demander la réinitialisation du mot de passe (envoyer email via Supabase)
 */
export async function requestPasswordReset(email: string): Promise<ActionResult> {
  console.log('🔐 [requestPasswordReset] START', { email });

  try {
    const supabase = await createClient();
    console.log('✅ [requestPasswordReset] Supabase client créé');

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3004';
    console.log('🌐 [requestPasswordReset] App URL:', appUrl);

    // Générer le lien de réinitialisation
    // Supabase envoie automatiquement l'email avec le template personnalisé
    console.log('📧 [requestPasswordReset] Appel resetPasswordForEmail...');
    const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${appUrl}/reset-password`,
    });

    console.log('📧 [requestPasswordReset] Résultat:', { data, error });

    if (error) {
      console.error('❌ [requestPasswordReset] Erreur Supabase:', {
        message: error.message,
        status: error.status,
        name: error.name,
      });
      return { success: false, error: error.message };
    }

    console.log('✅ [requestPasswordReset] Email envoyé avec succès');
    return {
      success: true,
      message: 'Un email de réinitialisation a été envoyé à votre adresse',
    };
  } catch (error) {
    console.error('❌ [requestPasswordReset] Exception:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la demande',
    };
  }
}
