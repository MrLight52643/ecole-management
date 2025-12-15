import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://mxhvcgxzjrophndsklmb.supabase.co';
const supabaseServiceKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im14aHZjZ3h6anJvcGhuZHNrbG1iIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NDA1NTU5MCwiZXhwIjoyMDc5NjMxNTkwfQ.GDKRzyXlZU2j0goIhllrwyXsnd-5CZ__AT0WPDXUAbg';

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function checkTables() {
  console.log('🔍 Vérification des tables...\n');

  // Méthode 1: Essayer de requêter parent_accounts
  console.log('1. Test parent_accounts:');
  const { data: parentAccounts, error: parentError } = await supabase
    .from('parent_accounts')
    .select('*')
    .limit(1);

  if (parentError) {
    console.log(`   ❌ Erreur: ${parentError.message}`);
    console.log(`   Code: ${parentError.code}`);
  } else {
    console.log(`   ✅ Table existe! (${parentAccounts?.length || 0} rows)`);
  }

  // Méthode 2: Essayer professeur_accounts avec roles parent
  console.log('\n2. Test professeur_accounts (roles=parent):');
  const { data: profAccounts, error: profError } = await supabase
    .from('professeur_accounts')
    .select('id, user_id, roles, actif')
    .contains('roles', ['parent'])
    .limit(5);

  if (profError) {
    console.log(`   ❌ Erreur: ${profError.message}`);
  } else {
    console.log(`   ✅ Trouvé ${profAccounts?.length || 0} parents`);
    if (profAccounts && profAccounts.length > 0) {
      console.log(`   Exemple:`, profAccounts[0]);
    }
  }

  // Méthode 3: Requête SQL directe pour lister les tables
  console.log('\n3. Liste des tables publiques:');
  const { data: tables, error: tablesError } = await supabase.rpc('exec_sql', {
    sql: `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name;`
  });

  if (tablesError) {
    console.log(`   ❌ RPC non disponible: ${tablesError.message}`);

    // Alternative: utiliser une vraie requête
    console.log('\n4. Vérification via parent_eleves (table de liaison):');
    const { data: parentEleves, error: peError } = await supabase
      .from('parent_eleves')
      .select('parent_account_id')
      .limit(1);

    if (peError) {
      console.log(`   ❌ Erreur: ${peError.message}`);
    } else {
      console.log(`   ✅ parent_eleves existe (référence: parent_account_id)`);
      console.log(`      → parent_account_id pointe vers quelle table?`);
    }
  } else {
    console.log('   Tables trouvées:', tables);
  }
}

checkTables()
  .then(() => {
    console.log('\n✅ Vérification terminée');
    process.exit(0);
  })
  .catch((err) => {
    console.error('❌ Erreur:', err);
    process.exit(1);
  });
