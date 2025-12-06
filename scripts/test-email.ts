/**
 * Script de test pour vérifier la configuration SMTP
 * Usage: npx tsx scripts/test-email.ts
 */

import { config } from 'dotenv';
import { resolve } from 'path';
import { sendEmail, verifySmtpConnection } from '../src/lib/email/mailer';
import { generateRendezVousEmail, generateRendezVousSubject } from '../src/lib/email/templates/rendez-vous';

// Charger les variables d'environnement
config({ path: resolve(__dirname, '../.env.local') });

async function testEmailConfiguration() {
  console.log('🧪 Test de configuration SMTP\n');

  // 1. Vérifier les variables d'environnement
  console.log('📋 Variables d\'environnement :');
  console.log(`   SMTP_HOST: ${process.env.SMTP_HOST || '❌ NON DÉFINI'}`);
  console.log(`   SMTP_PORT: ${process.env.SMTP_PORT || '❌ NON DÉFINI'}`);
  console.log(`   SMTP_USER: ${process.env.SMTP_USER || '❌ NON DÉFINI'}`);
  console.log(`   SMTP_PASSWORD: ${process.env.SMTP_PASSWORD ? '✅ DÉFINI (masqué)' : '❌ NON DÉFINI'}`);
  console.log(`   SMTP_FROM_EMAIL: ${process.env.SMTP_FROM_EMAIL || '❌ NON DÉFINI'}`);
  console.log(`   SMTP_FROM_NAME: ${process.env.SMTP_FROM_NAME || '❌ NON DÉFINI'}\n`);

  // 2. Vérifier la connexion SMTP
  console.log('🔌 Vérification de la connexion SMTP...');
  const connectionResult = await verifySmtpConnection();

  if (!connectionResult.success) {
    console.error(`❌ Échec de la connexion : ${connectionResult.error}\n`);
    console.log('💡 Suggestions :');
    console.log('   - Vérifiez que les identifiants SMTP sont corrects');
    console.log('   - Pour Gmail, utilisez un mot de passe d\'application : https://myaccount.google.com/apppasswords');
    console.log('   - Vérifiez votre connexion internet');
    console.log('   - Vérifiez que le port SMTP (587 ou 465) n\'est pas bloqué par un pare-feu\n');
    return;
  }

  console.log('✅ Connexion SMTP réussie !\n');

  // 3. Demander l'email de test
  const emailTest = process.env.SMTP_USER || 'test@example.com';

  console.log(`📧 Envoi d'un email de test à : ${emailTest}`);
  console.log('⏳ Envoi en cours...\n');

  // 4. Générer et envoyer un email de test
  const testData = {
    prenomEleve: 'Ahmed',
    nomEleve: 'Test',
    prenomTuteur: 'Mohammed',
    nomTuteur: 'Test',
    dateRendezVous: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // Dans 7 jours
    notes: 'Ceci est un email de test. Merci de vous munir de tous les documents requis.',
    formuleInscription: 'Coran Enfant',
  };

  const htmlContent = generateRendezVousEmail(testData);
  const subject = generateRendezVousSubject(testData.prenomEleve, testData.nomEleve);

  const result = await sendEmail({
    to: emailTest,
    subject: `[TEST] ${subject}`,
    html: htmlContent,
  });

  // 5. Afficher le résultat
  if (result.success) {
    console.log('✅ Email de test envoyé avec succès !');
    console.log(`   Message ID: ${result.messageId}`);
    console.log(`\n📬 Vérifiez votre boîte email : ${emailTest}`);
    console.log('   (Vérifiez aussi le dossier spam si vous ne voyez pas l\'email)\n');
  } else {
    console.error(`❌ Échec de l'envoi : ${result.error}\n`);
    console.log('💡 Suggestions :');
    console.log('   - Vérifiez que l\'adresse email est valide');
    console.log('   - Vérifiez les quotas de votre compte SMTP');
    console.log('   - Consultez les logs détaillés ci-dessus\n');
  }
}

// Exécuter le test
testEmailConfiguration()
  .then(() => {
    console.log('✅ Test terminé\n');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Erreur fatale :', error);
    process.exit(1);
  });
