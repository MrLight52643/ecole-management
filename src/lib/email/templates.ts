/**
 * Templates d'emails HTML pour l'application
 */

const baseStyles = `
  body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
  .container { max-width: 600px; margin: 0 auto; padding: 20px; }
  .header { background-color: #4F46E5; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
  .content { background-color: #f9fafb; padding: 30px; border: 1px solid #e5e7eb; }
  .info-box { background-color: white; padding: 20px; margin: 20px 0; border-left: 4px solid #4F46E5; }
  .button { display: inline-block; background-color: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
  .warning { background-color: #FEF3C7; border-left: 4px solid #F59E0B; padding: 15px; margin: 20px 0; }
  .success { background-color: #D1FAE5; border-left: 4px solid #10B981; padding: 15px; margin: 20px 0; }
  .error { background-color: #FEE2E2; border-left: 4px solid #EF4444; padding: 15px; margin: 20px 0; }
  .footer { text-align: center; padding: 20px; color: #6B7280; font-size: 14px; }
  table { width: 100%; border-collapse: collapse; margin: 15px 0; }
  table td { padding: 10px; border-bottom: 1px solid #e5e7eb; }
  table td:first-child { font-weight: bold; width: 40%; }
`;

interface BaseEmailParams {
  title: string;
  content: string;
  fromName?: string;
}

function baseTemplate({ title, content, fromName = 'Mosquée-Omar' }: BaseEmailParams): string {
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>${baseStyles}</style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>${title}</h1>
          </div>
          <div class="content">
            ${content}
          </div>
          <div class="footer">
            <p>Cet email a été envoyé automatiquement, merci de ne pas y répondre.</p>
            <p>&copy; ${new Date().getFullYear()} ${fromName}. Tous droits réservés.</p>
          </div>
        </div>
      </body>
    </html>
  `;
}

// =====================================================
// TEMPLATES INSCRIPTIONS
// =====================================================

export function confirmationInscriptionTemplate(params: {
  parentName: string;
  studentName: string;
  formule: string;
}): string {
  const content = `
    <p>السلام عليكم ورحمة الله وبركاته ${params.parentName},</p>

    <div class="success">
      <h3>✅ Inscription reçue avec succès</h3>
      <p>Nous avons bien reçu votre demande d'inscription pour <strong>${params.studentName}</strong>.</p>
    </div>

    <div class="info-box">
      <h3>📋 Détails de l'inscription</h3>
      <table>
        <tr>
          <td>Élève</td>
          <td>${params.studentName}</td>
        </tr>
        <tr>
          <td>Formule</td>
          <td>${params.formule}</td>
        </tr>
        <tr>
          <td>Statut</td>
          <td>En attente de traitement</td>
        </tr>
      </table>
    </div>

    <p><strong>Prochaines étapes :</strong></p>
    <ul>
      <li>Votre demande sera examinée par notre équipe</li>
      <li>Un rendez-vous vous sera proposé via WhatsApp</li>
    </ul>

    <p>Si vous avez des questions, n'hésitez pas à nous contacter.</p>
  `;

  return baseTemplate({
    title: 'Inscription reçue',
    content,
  });
}

export function inscriptionContacteeTemplate(params: {
  parentName: string;
  studentName: string;
  notes?: string;
}): string {
  const content = `
    <p>السلام عليكم ورحمة الله وبركاته ${params.parentName},</p>

    <p>Nous avons pris connaissance de votre demande d'inscription pour <strong>${params.studentName}</strong>.</p>

    ${params.notes ? `
    <div class="info-box">
      <h3>📝 Message de l'administration</h3>
      <p>${params.notes}</p>
    </div>
    ` : ''}

    <p>Nous allons vous contacter prochainement pour la suite du processus d'inscription.</p>

    <p>Merci de votre patience.</p>
  `;

  return baseTemplate({
    title: 'Votre inscription est en cours de traitement',
    content,
  });
}

export function rendezVousFixeTemplate(params: {
  parentName: string;
  studentName: string;
  dateRdv: string;
  notes?: string;
}): string {
  const content = `
    <p>السلام عليكم ورحمة الله وبركاته ${params.parentName},</p>

    <div class="success">
      <h3>📅 Rendez-vous confirmé</h3>
      <p>Votre rendez-vous concernant l'inscription de <strong>${params.studentName}</strong> a été fixé.</p>
    </div>

    <div class="info-box">
      <h3>📋 Détails du rendez-vous</h3>
      <table>
        <tr>
          <td>Date</td>
          <td><strong>${new Date(params.dateRdv).toLocaleDateString('fr-FR', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })}</strong></td>
        </tr>
        <tr>
          <td>Élève concerné</td>
          <td>${params.studentName}</td>
        </tr>
      </table>
    </div>

    ${params.notes ? `
    <div class="info-box">
      <h3>📝 Informations complémentaires</h3>
      <p>${params.notes}</p>
    </div>
    ` : ''}

    <div class="warning">
      <p><strong>⚠️ Important :</strong></p>
      <ul>
        <li>Merci de vous présenter 10 minutes avant l'heure prévue</li>
        <li>Pensez à apporter les documents demandés</li>
        <li>En cas d'empêchement, contactez-nous au plus tôt</li>
      </ul>
    </div>

    <p>Nous vous attendons avec impatience.</p>
  `;

  return baseTemplate({
    title: 'Rendez-vous fixé',
    content,
  });
}

export function inscriptionRefuseeTemplate(params: {
  parentName: string;
  studentName: string;
  raison: string;
}): string {
  const content = `
    <p>السلام عليكم ورحمة الله وبركاته ${params.parentName},</p>

    <p>Nous avons étudié votre demande d'inscription pour <strong>${params.studentName}</strong>.</p>

    <div class="error">
      <h3>Inscription non retenue</h3>
      <p>Malheureusement, nous ne pouvons pas donner suite à votre demande pour la raison suivante :</p>
      <p><strong>${params.raison}</strong></p>
    </div>

    <p>Nous vous remercions de l'intérêt que vous portez à notre établissement et restons à votre disposition pour toute question.</p>

    <p>Cordialement,<br>L'équipe administrative</p>
  `;

  return baseTemplate({
    title: 'Réponse à votre demande d\'inscription',
    content,
  });
}

// =====================================================
// TEMPLATES AUTHENTIFICATION
// =====================================================

export function resetPasswordTemplate(params: {
  userName: string;
  resetLink: string;
}): string {
  const content = `
    <p>السلام عليكم ورحمة الله وبركاته ${params.userName},</p>

    <p>Vous avez demandé à réinitialiser votre mot de passe.</p>

    <div class="info-box">
      <h3>🔐 Réinitialisation de mot de passe</h3>
      <p>Cliquez sur le bouton ci-dessous pour créer un nouveau mot de passe :</p>
      <p style="text-align: center;">
        <a href="${params.resetLink}" class="button">Réinitialiser mon mot de passe</a>
      </p>
      <p style="font-size: 12px; color: #6B7280;">
        Ou copiez ce lien dans votre navigateur :<br>
        <a href="${params.resetLink}">${params.resetLink}</a>
      </p>
    </div>

    <div class="warning">
      <p><strong>⚠️ Sécurité :</strong></p>
      <ul>
        <li>Ce lien est valide pendant <strong>1 heure</strong></li>
        <li>Si vous n'avez pas demandé cette réinitialisation, ignorez cet email</li>
        <li>Ne partagez jamais ce lien avec qui que ce soit</li>
      </ul>
    </div>

    <p>Si vous rencontrez des difficultés, contactez l'administration.</p>
  `;

  return baseTemplate({
    title: 'Réinitialisation de mot de passe',
    content,
  });
}

export function passwordChangedTemplate(params: {
  userName: string;
}): string {
  const content = `
    <p>السلام عليكم ورحمة الله وبركاته ${params.userName},</p>

    <div class="success">
      <h3>✅ Mot de passe modifié</h3>
      <p>Votre mot de passe a été modifié avec succès.</p>
    </div>

    <div class="info-box">
      <table>
        <tr>
          <td>Date</td>
          <td>${new Date().toLocaleString('fr-FR')}</td>
        </tr>
        <tr>
          <td>Compte</td>
          <td>${params.userName}</td>
        </tr>
      </table>
    </div>

    <div class="warning">
      <p><strong>⚠️ Vous n'êtes pas à l'origine de ce changement ?</strong></p>
      <p>Si vous n'avez pas effectué cette modification, contactez immédiatement l'administration car votre compte pourrait être compromis.</p>
    </div>

    <p>Cordialement,<br>L'équipe technique</p>
  `;

  return baseTemplate({
    title: 'Confirmation de changement de mot de passe',
    content,
  });
}

// =====================================================
// TEMPLATES NOTIFICATIONS PARENTS
// =====================================================

export function absenceSignaleeTemplate(params: {
  parentName: string;
  studentName: string;
  dateAbsence: string;
  classe: string;
}): string {
  const content = `
    <p>السلام عليكم ورحمة الله وبركاته ${params.parentName},</p>

    <div class="warning">
      <h3>⚠️ Absence signalée</h3>
      <p>Nous vous informons que <strong>${params.studentName}</strong> a été absent(e) le :</p>
    </div>

    <div class="info-box">
      <table>
        <tr>
          <td>Élève</td>
          <td>${params.studentName}</td>
        </tr>
        <tr>
          <td>Classe</td>
          <td>${params.classe}</td>
        </tr>
        <tr>
          <td>Date</td>
          <td>${new Date(params.dateAbsence).toLocaleDateString('fr-FR', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}</td>
        </tr>
      </table>
    </div>

    <p>Si cette absence était prévue et justifiée, merci de nous transmettre le justificatif via votre espace parent.</p>

    <p>Pour toute question, n'hésitez pas à nous contacter.</p>
  `;

  return baseTemplate({
    title: 'Notification d\'absence',
    content,
  });
}

export function demandeJustificatifTemplate(params: {
  parentName: string;
  studentName: string;
  dateAbsence: string;
  delaiJours: number;
}): string {
  const content = `
    <p>السلام عليكم ورحمة الله وبركاته ${params.parentName},</p>

    <p>Votre enfant <strong>${params.studentName}</strong> a été absent(e) le <strong>${new Date(params.dateAbsence).toLocaleDateString('fr-FR')}</strong>.</p>

    <div class="warning">
      <h3>📄 Justificatif requis</h3>
      <p>Merci de nous fournir un justificatif d'absence dans un délai de <strong>${params.delaiJours} jours</strong>.</p>
    </div>

    <div class="info-box">
      <h3>Comment fournir un justificatif ?</h3>
      <ol>
        <li>Connectez-vous à votre espace parent</li>
        <li>Accédez à la section "Justifications"</li>
        <li>Téléchargez le document (certificat médical, etc.)</li>
      </ol>
    </div>

    <p>Merci de votre compréhension.</p>
  `;

  return baseTemplate({
    title: 'Demande de justificatif d\'absence',
    content,
  });
}

export function rappelNotificationTemplate(params: {
  titre: string;
  corps: string;
  url: string;
}): string {
  const content = `
    <p>السلام عليكم ورحمة الله وبركاته,</p>

    <div class="warning">
      <h3>${params.titre}</h3>
      <p>${params.corps}</p>
    </div>

    <p>Cette information vous a déjà été envoyée sur l'application et n'a pas été consultée.</p>

    <p style="text-align: center;">
      <a href="${params.url}" class="button">Ouvrir mon espace parent</a>
    </p>

    <p>Activez les notifications depuis l'application pour être prévenu immédiatement.</p>
  `;

  return baseTemplate({
    title: 'Rappel',
    content,
  });
}
