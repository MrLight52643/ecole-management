import { createClient } from '@supabase/supabase-js';
import * as readline from 'readline';

// Configuration Supabase
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Variables d\'environnement manquantes');
  console.error('Assurez-vous que NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont définis dans .env.local');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function question(query: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(query, resolve);
  });
}

async function main() {
  console.log('🏫 Création d\'un compte professeur\n');

  // 1. Lister les professeurs existants
  const { data: professeurs, error: profError } = await supabase
    .from('professeurs')
    .select('id, nom, prenom, email')
    .eq('actif', true)
    .order('nom');

  if (profError) {
    console.error('❌ Erreur lors de la récupération des professeurs:', profError.message);
    process.exit(1);
  }

  if (!professeurs || professeurs.length === 0) {
    console.error('❌ Aucun professeur trouvé dans la base de données');
    console.error('Veuillez d\'abord créer des professeurs via l\'interface admin');
    process.exit(1);
  }

  console.log('📋 Professeurs disponibles:\n');
  professeurs.forEach((prof, index) => {
    console.log(`${index + 1}. ${prof.prenom} ${prof.nom} (${prof.email || 'pas d\'email'})`);
  });

  // 2. Sélectionner un professeur
  const profIndexStr = await question('\n👤 Numéro du professeur (1-' + professeurs.length + '): ');
  const profIndex = parseInt(profIndexStr) - 1;

  if (profIndex < 0 || profIndex >= professeurs.length) {
    console.error('❌ Numéro invalide');
    rl.close();
    process.exit(1);
  }

  const selectedProf = professeurs[profIndex];
  console.log(`\n✅ Professeur sélectionné: ${selectedProf.prenom} ${selectedProf.nom}`);

  // 3. Vérifier si un compte existe déjà
  const { data: existingAccount } = await supabase
    .from('professeur_accounts')
    .select('*')
    .eq('professeur_id', selectedProf.id)
    .single();

  if (existingAccount) {
    console.error(`\n❌ Un compte existe déjà pour ce professeur`);
    rl.close();
    process.exit(1);
  }

  // 4. Demander email et mot de passe
  const email = await question('\n📧 Email de connexion: ');
  const password = await question('🔒 Mot de passe (min 6 caractères): ');

  if (!email || !password || password.length < 6) {
    console.error('❌ Email ou mot de passe invalide');
    rl.close();
    process.exit(1);
  }

  // 5. Créer le compte Supabase Auth
  console.log('\n⏳ Création du compte...');

  const { data: authData, error: authError } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true, // Confirmer l'email automatiquement
    user_metadata: {
      nom: selectedProf.nom,
      prenom: selectedProf.prenom,
      role: 'professeur',
    }
  });

  if (authError) {
    console.error('❌ Erreur lors de la création du compte auth:', authError.message);
    rl.close();
    process.exit(1);
  }

  if (!authData.user) {
    console.error('❌ Erreur: Utilisateur non créé');
    rl.close();
    process.exit(1);
  }

  // 6. Créer l'entrée dans professeur_accounts
  const { error: accountError } = await supabase
    .from('professeur_accounts')
    .insert({
      user_id: authData.user.id,
      professeur_id: selectedProf.id,
      role: 'professeur',
      actif: true,
    });

  if (accountError) {
    console.error('❌ Erreur lors de la création du compte professeur:', accountError.message);

    // Nettoyer le compte auth créé
    await supabase.auth.admin.deleteUser(authData.user.id);

    rl.close();
    process.exit(1);
  }

  console.log('\n✅ Compte professeur créé avec succès!');
  console.log('\n📝 Informations de connexion:');
  console.log(`   Email: ${email}`);
  console.log(`   Mot de passe: ${password}`);
  console.log(`   Rôle: professeur`);
  console.log(`\n🌐 URL de connexion: http://localhost:3000/login`);

  rl.close();
}

main().catch((error) => {
  console.error('❌ Erreur:', error);
  rl.close();
  process.exit(1);
});
