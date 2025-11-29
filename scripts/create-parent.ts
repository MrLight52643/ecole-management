import { createClient } from '@supabase/supabase-js';
import * as readline from 'readline';
import { config } from 'dotenv';
import { resolve } from 'path';

// Charger les variables d'environnement depuis .env.local
config({ path: resolve(__dirname, '../.env.local') });

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const question = (query: string): Promise<string> =>
  new Promise((resolve) => rl.question(query, resolve));

async function main() {
  console.log('\n🏫 === CRÉATION COMPTE PARENT ===\n');

  // Initialiser Supabase avec clés admin
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

  if (!supabaseUrl || !supabaseServiceKey) {
    console.error('❌ Variables d\'environnement manquantes');
    console.error('   NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY requis');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  try {
    // 1. Collecte informations parent
    const email = await question('📧 Email du parent : ');
    const password = await question('🔒 Mot de passe : ');
    const nom = await question('👤 Nom du parent : ');
    const prenom = await question('👤 Prénom du parent : ');

    // Validation basique
    if (!email || !password || !nom || !prenom) {
      console.error('❌ Tous les champs sont obligatoires');
      rl.close();
      return;
    }

    if (password.length < 8) {
      console.error('❌ Le mot de passe doit contenir au moins 8 caractères');
      rl.close();
      return;
    }

    // 2. Créer compte Auth
    console.log('\n📝 Création du compte Auth Supabase...');
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // Auto-confirm email
      user_metadata: {
        nom,
        prenom,
        role: 'parent',
      },
    });

    if (authError || !authData.user) {
      console.error('❌ Erreur création compte Auth:', authError?.message);
      rl.close();
      return;
    }

    console.log('✅ Compte Auth créé:', authData.user.id);

    // 3. Créer professeur_account avec role='parent'
    console.log('\n📝 Création du compte parent (professeur_accounts)...');
    const { data: accountData, error: accountError } = await supabase
      .from('professeur_accounts')
      .insert({
        user_id: authData.user.id,
        role: 'parent',
        professeur_id: null, // NULL pour les parents
        actif: true,
      })
      .select()
      .single();

    if (accountError || !accountData) {
      console.error('❌ Erreur création professeur_account:', accountError?.message);
      // Rollback : supprimer user Auth
      await supabase.auth.admin.deleteUser(authData.user.id);
      rl.close();
      return;
    }

    console.log('✅ Compte parent créé:', accountData.id);

    // 4. Lier aux enfants
    console.log('\n👨‍👩‍👧‍👦 Liaison aux enfants');
    console.log('   Liste des élèves disponibles :');

    // Afficher liste des élèves
    const { data: eleves, error: elevesError } = await supabase
      .from('eleves')
      .select('id, prenom, nom, classe_id')
      .eq('actif', true)
      .order('prenom');

    if (elevesError || !eleves || eleves.length === 0) {
      console.error('❌ Aucun élève trouvé ou erreur:', elevesError?.message);
      rl.close();
      return;
    }

    eleves.forEach((eleve, index) => {
      console.log(`   ${index + 1}. ${eleve.prenom} ${eleve.nom} (ID: ${eleve.id})`);
    });

    const enfantsIds = await question('\n📋 IDs des enfants (séparés par virgule) : ');
    const idsArray = enfantsIds.split(',').map((id) => id.trim()).filter(Boolean);

    if (idsArray.length === 0) {
      console.log('⚠️  Aucun enfant lié (vous pouvez le faire plus tard)');
    } else {
      console.log(`\n🔗 Liaison de ${idsArray.length} enfant(s)...`);

      for (const eleveId of idsArray) {
        // Vérifier que l'ID existe
        const eleveExiste = eleves.find((e) => e.id === eleveId);
        if (!eleveExiste) {
          console.log(`   ⚠️  ID ${eleveId} invalide, ignoré`);
          continue;
        }

        // Demander type de relation
        console.log(`\n   Enfant : ${eleveExiste.prenom} ${eleveExiste.nom}`);
        console.log('   1. Père');
        console.log('   2. Mère');
        console.log('   3. Tuteur légal');
        console.log('   4. Autre');
        const choixRelation = await question('   Relation (1-4) : ');

        let relation = 'autre';
        switch (choixRelation) {
          case '1':
            relation = 'pere';
            break;
          case '2':
            relation = 'mere';
            break;
          case '3':
            relation = 'tuteur_legal';
            break;
        }

        const contactPrincipal = await question('   Contact principal ? (o/n) : ');

        // Créer la liaison
        const { error: liaisonError } = await supabase.from('parent_eleves').insert({
          parent_account_id: accountData.id,
          eleve_id: eleveId,
          relation,
          contact_principal: contactPrincipal.toLowerCase() === 'o',
          actif: true,
        });

        if (liaisonError) {
          console.log(`   ❌ Erreur liaison ${eleveId}:`, liaisonError.message);
        } else {
          console.log(`   ✅ Lié à ${eleveExiste.prenom} ${eleveExiste.nom}`);
        }
      }
    }

    // 5. Résumé
    console.log('\n\n✅ === COMPTE PARENT CRÉÉ AVEC SUCCÈS ===');
    console.log(`📧 Email : ${email}`);
    console.log(`🔒 Mot de passe : ${password}`);
    console.log(`👤 Nom : ${prenom} ${nom}`);
    console.log(`🆔 Account ID : ${accountData.id}`);
    console.log(`👨‍👩‍👧‍👦 Enfants liés : ${idsArray.length}`);
    console.log('\n🔗 Le parent peut maintenant se connecter à /login');
    console.log('   et sera redirigé vers /parent/dashboard\n');
  } catch (error) {
    console.error('❌ Erreur fatale:', error);
  } finally {
    rl.close();
  }
}

main();
