/**
 * SCRIPT: Créer le premier compte ADMIN SYSTEM (super admin)
 *
 * ⚠️  IMPORTANT: Ce script utilise la clé SERVICE_ROLE
 * Il doit être exécuté une seule fois pour créer le premier admin_system
 *
 * Usage: npx tsx scripts/create-admin-system.ts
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

async function createAdminSystem() {
  console.log('\n🛡️  CRÉATION COMPTE ADMIN SYSTEM (SUPER ADMIN)\n');
  console.log('⚠️  Ce compte aura un accès COMPLET au système.\n');

  // Récupérer credentials Supabase
  const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!SUPABASE_URL) {
    console.error('❌ NEXT_PUBLIC_SUPABASE_URL manquante dans .env.local');
    process.exit(1);
  }

  if (!SUPABASE_SERVICE_ROLE_KEY) {
    console.error('❌ SUPABASE_SERVICE_ROLE_KEY manquante dans .env.local');
    console.error('💡 Cette clé se trouve dans Supabase Dashboard > Settings > API');
    process.exit(1);
  }

  // Créer client avec service_role (bypass RLS)
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  // Demander les informations
  const email = await rl.question('📧 Email admin_system: ');
  const password = await rl.question('🔑 Mot de passe (min 6 caractères): ');

  if (!email || !password) {
    console.error('❌ Email et mot de passe requis');
    process.exit(1);
  }

  if (password.length < 6) {
    console.error('❌ Mot de passe trop court (min 6 caractères)');
    process.exit(1);
  }

  try {
    console.log('\n📝 Création du compte auth...');

    // 1. Créer l'utilisateur dans auth.users
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // Confirmer email automatiquement
    });

    if (authError) {
      console.error('❌ Erreur création auth:', authError.message);
      process.exit(1);
    }

    if (!authData.user) {
      console.error('❌ Aucun utilisateur créé');
      process.exit(1);
    }

    console.log('✅ Compte auth créé:', authData.user.id);

    // 2. Créer l'entrée dans professeur_accounts avec rôle admin_system
    console.log('\n📝 Création de l\'entrée professeur_accounts...');

    const { data: accountData, error: accountError } = await supabase
      .from('professeur_accounts')
      .insert({
        user_id: authData.user.id,
        role: 'admin_system',
        roles: ['admin_system'], // Support multi-rôles
        active_role: 'admin_system',
        actif: true,
      })
      .select()
      .single();

    if (accountError) {
      console.error('❌ Erreur création account:', accountError.message);

      // Rollback: supprimer l'utilisateur auth créé
      console.log('🔄 Rollback: suppression du compte auth...');
      await supabase.auth.admin.deleteUser(authData.user.id);

      process.exit(1);
    }

    console.log('✅ Account créé:', accountData.id);

    // Succès final
    console.log('\n✅ ═══════════════════════════════════════════════════');
    console.log('✅ COMPTE ADMIN SYSTEM CRÉÉ AVEC SUCCÈS!');
    console.log('✅ ═══════════════════════════════════════════════════\n');
    console.log(`📧 Email:       ${email}`);
    console.log(`🆔 User ID:     ${authData.user.id}`);
    console.log(`🛡️  Rôle:        admin_system (SUPER ADMIN)`);
    console.log(`✅ Statut:      Actif`);
    console.log('\n🔑 Connexion:');
    console.log('   URL:         http://localhost:3000/login');
    console.log('   Email:       ' + email);
    console.log('   Redirection: /admin-system (dashboard super admin)\n');
    console.log('⚠️  CONSERVEZ CES IDENTIFIANTS EN LIEU SÛR!\n');

  } catch (error) {
    console.error('\n❌ Erreur inattendue:', error);
    process.exit(1);
  } finally {
    rl.close();
  }
}

// Exécuter
createAdminSystem().catch(console.error);
