import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

interface RendezVousEmailData {
  prenomEleve: string;
  nomEleve: string;
  prenomTuteur: string;
  nomTuteur: string;
  dateRendezVous: string; // ISO string
  notes?: string;
  formuleInscription: string;
}

/**
 * Génère le HTML de l'email de notification de rendez-vous
 */
export function generateRendezVousEmail(data: RendezVousEmailData): string {
  const dateFormatee = format(new Date(data.dateRendezVous), "EEEE d MMMM yyyy 'à' HH'h'mm", {
    locale: fr,
  });

  return `
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Rendez-vous d'inscription - École Coranique</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      line-height: 1.6;
      color: #333;
      max-width: 600px;
      margin: 0 auto;
      padding: 20px;
      background-color: #f4f4f4;
    }
    .container {
      background-color: white;
      border-radius: 8px;
      padding: 30px;
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }
    .header {
      text-align: center;
      border-bottom: 3px solid #16a34a;
      padding-bottom: 20px;
      margin-bottom: 30px;
    }
    .header h1 {
      color: #16a34a;
      margin: 0;
      font-size: 24px;
    }
    .content {
      margin-bottom: 30px;
    }
    .info-box {
      background-color: #f0fdf4;
      border-left: 4px solid #16a34a;
      padding: 15px;
      margin: 20px 0;
      border-radius: 4px;
    }
    .info-box h2 {
      color: #166534;
      margin-top: 0;
      font-size: 18px;
    }
    .info-row {
      margin: 10px 0;
    }
    .label {
      font-weight: bold;
      color: #166534;
    }
    .value {
      color: #333;
    }
    .date-highlight {
      background-color: #dcfce7;
      padding: 10px 15px;
      border-radius: 6px;
      text-align: center;
      font-size: 18px;
      font-weight: bold;
      color: #166534;
      margin: 20px 0;
    }
    .notes {
      background-color: #fef3c7;
      border-left: 4px solid #f59e0b;
      padding: 15px;
      margin: 20px 0;
      border-radius: 4px;
    }
    .notes h3 {
      color: #92400e;
      margin-top: 0;
      font-size: 16px;
    }
    .footer {
      text-align: center;
      margin-top: 30px;
      padding-top: 20px;
      border-top: 1px solid #e5e7eb;
      color: #6b7280;
      font-size: 14px;
    }
    .contact {
      margin-top: 20px;
      text-align: center;
    }
    .contact p {
      margin: 5px 0;
      color: #6b7280;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🕌 École Coranique</h1>
      <p style="margin: 10px 0 0 0; color: #6b7280;">Notification de rendez-vous</p>
    </div>

    <div class="content">
      <p>Assalamu alaykum ${data.prenomTuteur} ${data.nomTuteur},</p>

      <p>Nous vous confirmons que votre rendez-vous concernant l'inscription de <strong>${data.prenomEleve} ${data.nomEleve}</strong> a été fixé.</p>

      <div class="info-box">
        <h2>📋 Détails de l'inscription</h2>
        <div class="info-row">
          <span class="label">Élève :</span>
          <span class="value">${data.prenomEleve} ${data.nomEleve}</span>
        </div>
        <div class="info-row">
          <span class="label">Formule :</span>
          <span class="value">${data.formuleInscription}</span>
        </div>
      </div>

      <div class="date-highlight">
        📅 ${dateFormatee}
      </div>

      ${data.notes ? `
      <div class="notes">
        <h3>📝 Informations complémentaires</h3>
        <p>${data.notes}</p>
      </div>
      ` : ''}

      <p style="margin-top: 30px;">Nous vous attendons avec impatience. En cas d'empêchement, merci de nous prévenir au plus tôt.</p>

      <p style="margin-top: 20px; font-style: italic; color: #6b7280;">
        Veuillez vous munir des documents suivants :
      </p>
      <ul style="color: #6b7280;">
        <li>Pièce d'identité du tuteur légal</li>
        <li>Certificat de naissance de l'élève</li>
        <li>Photo d'identité récente</li>
      </ul>
    </div>

    <div class="contact">
      <p><strong>Pour toute question :</strong></p>
      <p>📞 Téléphone : [Votre numéro]</p>
      <p>📧 Email : [Votre email]</p>
    </div>

    <div class="footer">
      <p>Qu'Allah vous bénisse et facilite l'apprentissage de votre enfant.</p>
      <p style="margin-top: 10px; font-size: 12px;">
        Cet email a été envoyé automatiquement. Merci de ne pas y répondre directement.
      </p>
    </div>
  </div>
</body>
</html>
  `.trim();
}

/**
 * Génère le sujet de l'email
 */
export function generateRendezVousSubject(prenomEleve: string, nomEleve: string): string {
  return `Rendez-vous d'inscription - ${prenomEleve} ${nomEleve}`;
}
