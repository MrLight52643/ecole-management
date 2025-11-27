/**
 * SCRIPT: Créer un utilisateur professeur
 *
 * Usage: npx tsx scripts/create-professeur-simple.ts
 */

import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import * as readline from 'readline/promises';

// Charger les variables d'environnement depuis .env.local
config({ path: '.env.local' });

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

async function createProfesseur() {
  console.log('\n👨‍🏫 CRÉATION UTILISATEUR PROFESSEUR\n');

  // Récupérer credentials Supabase
  const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://mxhvcgxzjrophndsklmb.supabase.co';
  const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!SUPABASE_ANON_KEY) {
    console.error('❌ NEXT_PUBLIC_SUPABASE_ANON_KEY manquante dans .env.local');
    process.exit(1);
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  // Demander les informations
  const email = await rl.question('Email professeur: ');
  const password = await rl.question('Mot de passe (min 6 caractères): ');

  if (!email || !password) {
    console.error('❌ Email et mot de passe requis');
    process.exit(1);
  }

  if (password.length < 6) {
    console.error('❌ Mot de passe trop court (min 6 caractères)');
    process.exit(1);
  }

  try {
    console.log('\n📝 Création du compte...');

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          role: 'professeur',
        },
        emailRedirectTo: undefined, // Désactiver email de confirmation pour professeur
      },
    });

    if (error) {
      console.error('❌ Erreur:', error.message);
      process.exit(1);
    }

    if (!data.user) {
      console.error('❌ Aucun utilisateur créé');
      process.exit(1);
    }

    console.log('\n✅ COMPTE PROFESSEUR CRÉÉ AVEC SUCCÈS!');
    console.log(`\n📧 Email: ${email}`);
    console.log(`🆔 User ID: ${data.user.id}`);

    if (data.user.confirmation_sent_at) {
      console.log('\n⚠️  Email de confirmation envoyé à', email);
      console.log('Vérifiez votre boîte mail pour confirmer le compte.');
    } else {
      console.log('\n✅ Compte activé immédiatement (pas de confirmation requise)');
    }

    console.log('\n🔑 Vous pouvez maintenant vous connecter sur:');
    console.log('   http://localhost:3000/login\n');

  } catch (error) {
    console.error('\n❌ Erreur:', error);
    process.exit(1);
  } finally {
    rl.close();
  }
}

// Exécuter
createProfesseur().catch(console.error);
