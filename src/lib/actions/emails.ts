'use server';

import { sendEmail } from '@/lib/email/mailer';
import { generateRendezVousEmail, generateRendezVousSubject } from '@/lib/email/templates/rendez-vous';
import type { Tables } from '@/types/database.types';
import { logger } from '@/lib/utils/logger';

type Inscription = Tables<'inscriptions'>;

interface SendRendezVousEmailParams {
  inscription: Inscription;
  dateRendezVous: string;
  notes?: string;
}

/**
 * Envoie un email de notification de rendez-vous au tuteur
 */
export async function sendRendezVousEmail({
  inscription,
  dateRendezVous,
  notes,
}: SendRendezVousEmailParams) {
  try {
    // Vérifier que l'email du tuteur est présent
    if (!inscription.email_tuteur) {
      logger.warn('⚠️ Email tuteur manquant pour l\'inscription:', inscription.id);
      return {
        success: false,
        error: 'Aucun email renseigné pour le tuteur. Email non envoyé.',
      };
    }

    // Générer le contenu de l'email
    const htmlContent = generateRendezVousEmail({
      prenomEleve: inscription.prenom,
      nomEleve: inscription.nom,
      prenomTuteur: inscription.prenom_tuteur,
      nomTuteur: inscription.nom_tuteur,
      dateRendezVous,
      notes,
      formuleInscription: inscription.formule_inscription,
    });

    const subject = generateRendezVousSubject(inscription.prenom, inscription.nom);

    // Envoyer l'email
    const result = await sendEmail({
      to: inscription.email_tuteur,
      subject,
      html: htmlContent,
    });

    if (result.success) {
      logger.log(`✅ Email de RDV envoyé à ${inscription.email_tuteur} pour ${inscription.prenom} ${inscription.nom}`);
      return {
        success: true,
        message: `Email envoyé avec succès à ${inscription.email_tuteur}`,
      };
    } else {
      logger.error('❌ Échec envoi email:', result.error);
      return {
        success: false,
        error: `Erreur lors de l'envoi de l'email : ${result.error}`,
      };
    }
  } catch (error) {
    logger.error('❌ Erreur dans sendRendezVousEmail:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue lors de l\'envoi de l\'email',
    };
  }
}
