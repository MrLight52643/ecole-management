/**
 * Script pour auditer et lier les professeurs/élèves existants sans comptes
 *
 * Usage:
 * npx tsx scripts/link-existing-accounts.ts --audit     (voir l'état actuel)
 * npx tsx scripts/link-existing-accounts.ts --link      (créer les comptes manquants)
 */

import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

import { createClient } from '@supabase/supabase-js';
import { createOrLinkProfesseurAccount, createOrLinkParentAccount } from '../src/lib/helpers/account-management';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

async function auditProfesseurs() {
  console.log('\n📊 === AUDIT PROFESSEURS ===\n');

  // Récupérer tous les professeurs actifs
  const { data: professeurs } = await supabase
    .from('professeurs')
    .select('id, nom, prenom, email, organisation_id')
    .eq('actif', true);

  if (!professeurs || professeurs.length === 0) {
    console.log('✅ Aucun professeur trouvé');
    return { total: 0, withAccount: 0, withoutAccount: 0, missingEmails: [] };
  }

  console.log(`Total professeurs actifs: ${professeurs.length}`);

  const stats = {
    total: professeurs.length,
    withAccount: 0,
    withoutAccount: 0,
    missingEmails: [] as any[],
  };

  for (const prof of professeurs) {
    if (!prof.email) {
      console.log(`⚠️  ${prof.prenom} ${prof.nom} - PAS D'EMAIL`);
      stats.missingEmails.push(prof);
      continue;
    }

    // Vérifier si compte existe
    const { data: userRole } = await supabase
      .from('user_roles')
      .select('user_id, role')
      .eq('email', prof.email)
      .eq('role', 'professeur')
      .maybeSingle();

    if (userRole) {
      console.log(`✅ ${prof.prenom} ${prof.nom} (${prof.email}) - Compte existant`);
      stats.withAccount++;
    } else {
      console.log(`❌ ${prof.prenom} ${prof.nom} (${prof.email}) - SANS COMPTE`);
      stats.withoutAccount++;
    }
  }

  console.log('\n📈 Résumé professeurs:');
  console.log(`  ✅ Avec compte: ${stats.withAccount}`);
  console.log(`  ❌ Sans compte: ${stats.withoutAccount}`);
  console.log(`  ⚠️  Sans email: ${stats.missingEmails.length}`);

  return stats;
}

async function auditEleves() {
  console.log('\n📊 === AUDIT ÉLÈVES (PARENTS) ===\n');

  // Récupérer tous les élèves actifs avec email tuteur
  const { data: eleves } = await supabase
    .from('eleves')
    .select('id, nom, prenom, nom_tuteur, prenom_tuteur, email_tuteur, organisation_id')
    .eq('actif', true)
    .not('email_tuteur', 'is', null);

  if (!eleves || eleves.length === 0) {
    console.log('✅ Aucun élève avec email tuteur trouvé');
    return { total: 0, withAccount: 0, withoutAccount: 0, notLinked: 0 };
  }

  console.log(`Total élèves avec email tuteur: ${eleves.length}`);

  const stats = {
    total: eleves.length,
    withAccount: 0,
    withoutAccount: 0,
    notLinked: 0,
  };

  for (const eleve of eleves) {
    // Vérifier si compte parent existe
    const { data: parentAccount } = await supabase
      .from('parent_accounts')
      .select('id, user_id, email')
      .eq('email', eleve.email_tuteur!)
      .maybeSingle();

    if (parentAccount) {
      // Vérifier si élève est lié au parent
      const { data: link } = await supabase
        .from('parent_eleves')
        .select('id')
        .eq('parent_account_id', parentAccount.id)
        .eq('eleve_id', eleve.id)
        .maybeSingle();

      if (link) {
        console.log(`✅ ${eleve.prenom} ${eleve.nom} - Parent: ${eleve.email_tuteur} (lié)`);
        stats.withAccount++;
      } else {
        console.log(`⚠️  ${eleve.prenom} ${eleve.nom} - Parent: ${eleve.email_tuteur} (NON LIÉ)`);
        stats.withAccount++;
        stats.notLinked++;
      }
    } else {
      console.log(`❌ ${eleve.prenom} ${eleve.nom} - Parent: ${eleve.email_tuteur} (SANS COMPTE)`);
      stats.withoutAccount++;
    }
  }

  console.log('\n📈 Résumé élèves/parents:');
  console.log(`  ✅ Avec compte parent: ${stats.withAccount}`);
  console.log(`  ❌ Sans compte parent: ${stats.withoutAccount}`);
  console.log(`  ⚠️  Non liés: ${stats.notLinked}`);

  return stats;
}

async function linkProfesseurs(dryRun = true) {
  console.log('\n🔗 === LIAISON PROFESSEURS ===\n');

  const { data: professeurs } = await supabase
    .from('professeurs')
    .select('id, nom, prenom, email, organisation_id')
    .eq('actif', true)
    .not('email', 'is', null);

  if (!professeurs || professeurs.length === 0) {
    console.log('Aucun professeur à lier');
    return;
  }

  let created = 0;
  let linked = 0;
  let errors = 0;

  for (const prof of professeurs) {
    // Vérifier si compte existe déjà
    const { data: userRole } = await supabase
      .from('user_roles')
      .select('user_id')
      .eq('email', prof.email!)
      .eq('role', 'professeur')
      .maybeSingle();

    if (userRole) {
      console.log(`⏭️  ${prof.prenom} ${prof.nom} - Déjà lié`);
      continue;
    }

    if (dryRun) {
      console.log(`🔍 [DRY RUN] ${prof.prenom} ${prof.nom} (${prof.email}) - Serait créé/lié`);
      continue;
    }

    // Créer ou lier le compte
    console.log(`🔧 ${prof.prenom} ${prof.nom} (${prof.email}) - Création/liaison...`);

    const result = await createOrLinkProfesseurAccount(
      prof.email!,
      prof.organisation_id!,
      { nom: prof.nom, prenom: prof.prenom }
    );

    if (result.success) {
      if (result.isNewAccount) {
        console.log(`  ✅ Nouveau compte créé + email envoyé`);
        created++;
      } else {
        console.log(`  ✅ Compte existant lié`);
        linked++;
      }
    } else {
      console.log(`  ❌ Erreur: ${result.error}`);
      errors++;
    }
  }

  console.log('\n📈 Résumé liaison professeurs:');
  console.log(`  🆕 Nouveaux comptes créés: ${created}`);
  console.log(`  🔗 Comptes existants liés: ${linked}`);
  console.log(`  ❌ Erreurs: ${errors}`);
}

async function linkEleves(dryRun = true) {
  console.log('\n🔗 === LIAISON ÉLÈVES/PARENTS ===\n');

  const { data: eleves } = await supabase
    .from('eleves')
    .select('id, nom, prenom, nom_tuteur, prenom_tuteur, email_tuteur, organisation_id')
    .eq('actif', true)
    .not('email_tuteur', 'is', null);

  if (!eleves || eleves.length === 0) {
    console.log('Aucun élève à lier');
    return;
  }

  let created = 0;
  let linked = 0;
  let errors = 0;

  for (const eleve of eleves) {
    // Vérifier si compte parent existe
    const { data: parentAccount } = await supabase
      .from('parent_accounts')
      .select('id')
      .eq('email', eleve.email_tuteur!)
      .maybeSingle();

    if (parentAccount) {
      // Vérifier si déjà lié
      const { data: link } = await supabase
        .from('parent_eleves')
        .select('id')
        .eq('parent_account_id', parentAccount.id)
        .eq('eleve_id', eleve.id)
        .maybeSingle();

      if (link) {
        console.log(`⏭️  ${eleve.prenom} ${eleve.nom} - Déjà lié`);
        continue;
      }

      if (dryRun) {
        console.log(`🔍 [DRY RUN] ${eleve.prenom} ${eleve.nom} - Serait lié au parent existant`);
        continue;
      }

      // Lier au parent existant
      await supabase.from('parent_eleves').insert({
        parent_account_id: parentAccount.id,
        eleve_id: eleve.id,
        organisation_id: eleve.organisation_id,
      });
      console.log(`  ✅ Lié au parent existant`);
      linked++;
      continue;
    }

    if (dryRun) {
      console.log(`🔍 [DRY RUN] ${eleve.prenom} ${eleve.nom} - Parent ${eleve.email_tuteur} serait créé`);
      continue;
    }

    // Créer compte parent et lier
    console.log(`🔧 ${eleve.prenom} ${eleve.nom} - Création parent ${eleve.email_tuteur}...`);

    const result = await createOrLinkParentAccount(
      eleve.email_tuteur!,
      eleve.organisation_id!,
      { nom: eleve.nom_tuteur, prenom: eleve.prenom_tuteur }
    );

    if (result.success && result.parentAccountId) {
      // Lier l'élève au parent
      await supabase.from('parent_eleves').insert({
        parent_account_id: result.parentAccountId,
        eleve_id: eleve.id,
        organisation_id: eleve.organisation_id,
      });

      if (result.isNewAccount) {
        console.log(`  ✅ Nouveau compte parent créé + email envoyé + élève lié`);
        created++;
      } else {
        console.log(`  ✅ Compte parent existant lié + élève lié`);
        linked++;
      }
    } else {
      console.log(`  ❌ Erreur: ${result.error}`);
      errors++;
    }
  }

  console.log('\n📈 Résumé liaison élèves/parents:');
  console.log(`  🆕 Nouveaux comptes parents créés: ${created}`);
  console.log(`  🔗 Comptes existants liés: ${linked}`);
  console.log(`  ❌ Erreurs: ${errors}`);
}

async function main() {
  const args = process.argv.slice(2);
  const mode = args[0];

  if (!supabaseUrl || !supabaseServiceKey) {
    console.error('❌ Variables d\'environnement manquantes');
    console.error('   NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY requis');
    process.exit(1);
  }

  console.log('🚀 Script de liaison des comptes existants');
  console.log('==========================================\n');

  if (mode === '--audit') {
    await auditProfesseurs();
    await auditEleves();
  } else if (mode === '--link') {
    console.log('⚠️  MODE LIAISON RÉEL - Les comptes seront créés et les emails envoyés\n');
    await linkProfesseurs(false);
    await linkEleves(false);
  } else if (mode === '--dry-run' || !mode) {
    console.log('🔍 MODE DRY RUN - Aucune modification ne sera effectuée\n');
    await auditProfesseurs();
    await auditEleves();
    console.log('\n---\n');
    await linkProfesseurs(true);
    await linkEleves(true);
    console.log('\n💡 Utilisez --link pour effectuer réellement les liaisons');
  } else {
    console.error('Usage: npx tsx scripts/link-existing-accounts.ts [--audit|--dry-run|--link]');
    process.exit(1);
  }

  console.log('\n✅ Script terminé');
}

main().catch(console.error);
