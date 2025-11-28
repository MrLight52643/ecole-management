/**
 * SCRIPT: Créer un compte professeur
 *
 * Ce script crée un compte complet pour un professeur:
 * 1. Crée le compte d'authentification (auth.users)
 * 2. Lie le compte à un professeur existant (professeur_accounts)
 *
 * Usage: npx tsx scripts/create-professeur.ts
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
  console.log('\n👨‍🏫 CRÉATION COMPTE PROFESSEUR\n');

  // Récupérer credentials Supabase
  const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://mxhvcgxzjrophndsklmb.supabase.co';
  const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!SUPABASE_SERVICE_KEY) {
    console.error('❌ SUPABASE_SERVICE_ROLE_KEY manquante dans .env.local');
    console.error('   Cette clé est nécessaire pour créer des comptes.');
    process.exit(1);
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  try {
    // ÉTAPE 1: Lister les professeurs existants
    console.log('📋 Chargement des professeurs disponibles...\n');

    const { data: professeurs, error: profError } = await supabase
      .from('professeurs')
      .select('*')
      .eq('actif', true)
      .order('nom', { ascending: true });

    if (profError) {
      console.error('❌ Erreur récupération professeurs:', profError.message);
      process.exit(1);
    }

    if (!professeurs || professeurs.length === 0) {
      console.error('❌ Aucun professeur trouvé dans la base de données.');
      console.error('   Veuillez d\'abord créer des professeurs via l\'interface admin.');
      process.exit(1);
    }

    // Vérifier quels professeurs ont déjà un compte
    const { data: existingAccounts } = await supabase
      .from('professeur_accounts')
      .select('professeur_id');

    const existingProfIds = new Set(
      existingAccounts?.map(a => a.professeur_id) || []
    );

    // Afficher professeurs disponibles
    console.log('Professeurs disponibles:\n');
    professeurs.forEach((prof, index) => {
      const hasAccount = existingProfIds.has(prof.id);
      const status = hasAccount ? '✅ (compte existant)' : '❌ (sans compte)';
      console.log(`${index + 1}. ${prof.prenom} ${prof.nom} - ${prof.email} ${status}`);
    });

    // ÉTAPE 2: Sélectionner un professeur
    console.log('');
    const choixStr = await rl.question('Choisissez un professeur (numéro): ');
    const choix = parseInt(choixStr, 10);

    if (isNaN(choix) || choix < 1 || choix > professeurs.length) {
      console.error('❌ Choix invalide');
      process.exit(1);
    }

    const professeurChoisi = professeurs[choix - 1];

    // Vérifier si déjà un compte
    if (existingProfIds.has(professeurChoisi.id)) {
      console.error(`\n❌ Le professeur ${professeurChoisi.prenom} ${professeurChoisi.nom} a déjà un compte.`);
      process.exit(1);
    }

    console.log(`\n✅ Professeur sélectionné: ${professeurChoisi.prenom} ${professeurChoisi.nom}`);

    // ÉTAPE 3: Demander email/password
    console.log('');
    const email = await rl.question(`Email de connexion (défaut: ${professeurChoisi.email}): `);
    const emailFinal = email.trim() || professeurChoisi.email;

    const password = await rl.question('Mot de passe (min 6 caractères): ');

    if (!password || password.length < 6) {
      console.error('❌ Mot de passe requis (min 6 caractères)');
      process.exit(1);
    }

    // ÉTAPE 4: Créer le compte auth
    console.log('\n📝 Création du compte auth.users...');

    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: emailFinal,
      password,
      email_confirm: true, // Auto-confirmer le compte
      user_metadata: {
        nom: professeurChoisi.nom,
        prenom: professeurChoisi.prenom,
      },
    });

    if (authError) {
      console.error('❌ Erreur création compte:', authError.message);
      process.exit(1);
    }

    if (!authData.user) {
      console.error('❌ Aucun utilisateur créé');
      process.exit(1);
    }

    console.log(`✅ Compte auth créé (ID: ${authData.user.id})`);

    // ÉTAPE 5: Créer l'entrée dans professeur_accounts
    console.log('🔗 Création du lien professeur_accounts...');

    const { data: accountData, error: accountError } = await supabase
      .from('professeur_accounts')
      .insert({
        user_id: authData.user.id,
        professeur_id: professeurChoisi.id,
        role: 'professeur',
        actif: true,
      })
      .select()
      .single();

    if (accountError) {
      console.error('❌ Erreur création professeur_accounts:', accountError.message);
      console.error('⚠️  Le compte auth a été créé mais le lien n\'a pas pu être établi.');

      // Nettoyer le compte auth créé
      await supabase.auth.admin.deleteUser(authData.user.id);

      process.exit(1);
    }

    // ÉTAPE 6: Confirmation
    console.log('\n🎉 COMPTE PROFESSEUR CRÉÉ AVEC SUCCÈS!\n');
    console.log('═'.repeat(60));
    console.log(`Professeur:   ${professeurChoisi.prenom} ${professeurChoisi.nom}`);
    console.log(`Email:        ${emailFinal}`);
    console.log(`Mot de passe: ${password}`);
    console.log(`Rôle:         professeur`);
    console.log(`User ID:      ${authData.user.id}`);
    console.log(`Account ID:   ${accountData.id}`);
    console.log('═'.repeat(60));
    console.log('\n🔑 Vous pouvez maintenant vous connecter sur:');
    console.log('   http://localhost:3000/login');
    console.log('\n📱 Après connexion, accédez au dashboard professeur:');
    console.log('   http://localhost:3000/prof/dashboard\n');

  } catch (error) {
    console.error('\n❌ Erreur inattendue:', error);
    process.exit(1);
  } finally {
    rl.close();
  }
}

// Exécuter
createProfesseur().catch(console.error);
