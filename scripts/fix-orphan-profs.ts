import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Charger les variables d'environnement
dotenv.config({ path: path.join(__dirname, '..', '.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Variables d\'environnement manquantes');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

type OrphanProf = {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  telephone: string | null;
};

function generateTempPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let password = '';
  for (let i = 0; i < 12; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
}

async function fixAliMehedbhi() {
  console.log('\n🔧 Étape 1: Réparation Ali Mehedbhi...');

  const { data: account, error: fetchError } = await supabase
    .from('professeur_accounts')
    .select('*')
    .eq('user_id', '37812775-001f-446d-ac33-fb32bda09799')
    .single();

  if (fetchError || !account) {
    console.error('❌ Compte admin d\'Ali introuvable');
    return false;
  }

  const { data: prof } = await supabase
    .from('professeurs')
    .select('id')
    .eq('email', 'mehedhbiali78@gmail.com')
    .single();

  if (!prof) {
    console.error('❌ Fiche professeur d\'Ali introuvable');
    return false;
  }

  const newRoles = Array.from(new Set([...(account.roles || []), 'professeur']));

  const { error: updateError } = await supabase
    .from('professeur_accounts')
    .update({
      professeur_id: prof.id,
      roles: newRoles,
      active_role: 'admin',
    })
    .eq('id', account.id);

  if (updateError) {
    console.error('❌ Erreur mise à jour:', updateError.message);
    return false;
  }

  console.log('✅ Ali Mehedbhi: rôle professeur ajouté');
  return true;
}

async function createOrphanProfsAccounts() {
  console.log('\n🔧 Étape 2: Création des comptes orphelins...');

  const orphanProfs: OrphanProf[] = [
    { id: '5b1a7b6c-78dc-4996-8224-9e45393b3bfa', nom: 'BERRIRI', prenom: 'NOUR', email: 'Nourberriri25@icloud.com', telephone: null },
    { id: '8b9622ac-3366-4419-ac1f-25c70a478a71', nom: 'Ka', prenom: 'Amadou', email: 'amadou.bellot@gmail.com', telephone: null },
    { id: 'fc26effd-9391-432e-a388-ec9c304d93c1', nom: 'Elfad', prenom: 'Nouh', email: 'nouhelfad7@gmail.com', telephone: null },
    { id: '0ea4c7a5-f46e-4d94-b2e0-932b0d295bbe', nom: 'Abou Oumeyma', prenom: 'Abd-Allah', email: 'abi.pro@hotmail.com', telephone: null },
    { id: '01105120-3412-4a29-98eb-ca3daa761785', nom: 'Camara', prenom: 'Djibril', email: 'gibharoun@gmail.com', telephone: null },
    { id: '9df75f6f-bba2-4374-a72e-94ad6680ee05', nom: '.', prenom: 'Mualima', email: 'Aladjigsp@gmail.com', telephone: null },
    { id: '2d72fc22-6b70-45d7-b129-d3fe3c3d2284', nom: 'Fakret', prenom: 'Amar', email: 'firqanajia@hotmail.com', telephone: null },
    { id: 'e8809660-865d-4631-bff7-1ff73326d663', nom: 'Ka', prenom: 'Oumar', email: 'oka26989@gmail.com', telephone: '0675407025' },
  ];

  const { data: orgs } = await supabase
    .from('organisations')
    .select('id')
    .limit(1);

  const orgId = orgs?.[0]?.id || null;

  let created = 0;
  const results: { email: string; password?: string; error?: string }[] = [];

  for (const prof of orphanProfs) {
    const tempPassword = generateTempPassword();

    console.log(`\n📧 ${prof.prenom} ${prof.nom} (${prof.email})`);

    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: prof.email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        nom: prof.nom,
        prenom: prof.prenom,
      },
    });

    if (authError || !authData.user) {
      console.error(`  ❌ Erreur création user:`, authError?.message);
      results.push({ email: prof.email, error: authError?.message || 'Erreur inconnue' });
      continue;
    }

    console.log(`  ✅ User créé: ${authData.user.id}`);

    const { error: accountError } = await supabase
      .from('professeur_accounts')
      .insert({
        user_id: authData.user.id,
        professeur_id: prof.id,
        organisation_id: orgId,
        role: 'professeur',
        roles: ['professeur'],
        active_role: 'professeur',
        actif: true,
      });

    if (accountError) {
      console.error(`  ❌ Erreur création account:`, accountError.message);
      results.push({ email: prof.email, error: accountError.message });
      continue;
    }

    console.log(`  ✅ Account créé`);
    console.log(`  🔑 Mot de passe: ${tempPassword}`);

    results.push({ email: prof.email, password: tempPassword });
    created++;
  }

  console.log(`\n📊 Résumé: ${created}/${orphanProfs.length} comptes créés`);

  // Afficher les identifiants
  console.log('\n📋 IDENTIFIANTS GÉNÉRÉS:\n');
  results.filter(r => r.password).forEach(r => {
    console.log(`${r.email}`);
    console.log(`  → Mot de passe: ${r.password}\n`);
  });

  return created;
}

async function main() {
  console.log('🚀 Démarrage de la réparation des professeurs orphelins\n');

  const aliOk = await fixAliMehedbhi();
  const created = await createOrphanProfsAccounts();

  console.log('\n✅ RÉPARATION TERMINÉE');
  console.log(`   - Ali Mehedbhi: ${aliOk ? 'OK' : 'ÉCHEC'}`);
  console.log(`   - Comptes créés: ${created}/8`);
}

main().catch(console.error);
