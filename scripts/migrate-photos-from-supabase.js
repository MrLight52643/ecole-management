#!/usr/bin/env node
/**
 * Script de migration des photos de Supabase vers le stockage local
 *
 * Usage: SUPABASE_URL=https://xxx.supabase.co node scripts/migrate-photos-from-supabase.js
 */

const { Pool } = require('pg');
const fs = require('fs/promises');
const path = require('path');
const https = require('https');
const http = require('http');

const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';
const SUPABASE_URL = process.env.SUPABASE_URL;

if (!SUPABASE_URL) {
  console.error('❌ SUPABASE_URL non défini. Usage: SUPABASE_URL=https://xxx.supabase.co node scripts/migrate-photos-from-supabase.js');
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function downloadFile(url) {
  return new Promise((resolve, reject) => {
    const protocol = url.startsWith('https') ? https : http;

    protocol.get(url, (response) => {
      if (response.statusCode === 301 || response.statusCode === 302) {
        // Suivre la redirection
        downloadFile(response.headers.location).then(resolve).catch(reject);
        return;
      }

      if (response.statusCode !== 200) {
        reject(new Error(`HTTP ${response.statusCode}`));
        return;
      }

      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => resolve(Buffer.concat(chunks)));
      response.on('error', reject);
    }).on('error', reject);
  });
}

async function migratePhotos() {
  console.log('🚀 Début de la migration des photos...');
  console.log(`📁 Dossier de destination: ${UPLOAD_DIR}`);
  console.log(`🔗 URL Supabase: ${SUPABASE_URL}`);

  // Créer les dossiers nécessaires
  await fs.mkdir(path.join(UPLOAD_DIR, 'photos'), { recursive: true });
  await fs.mkdir(path.join(UPLOAD_DIR, 'assurances'), { recursive: true });
  await fs.mkdir(path.join(UPLOAD_DIR, 'justifications'), { recursive: true });

  // Récupérer toutes les photos des élèves
  const elevesResult = await pool.query(`
    SELECT id, nom, prenom, photo_url, assurance_url
    FROM eleves
    WHERE photo_url IS NOT NULL OR assurance_url IS NOT NULL
  `);

  console.log(`\n📸 ${elevesResult.rows.length} élèves avec photos/assurances trouvés`);

  let successCount = 0;
  let errorCount = 0;
  let skippedCount = 0;

  for (const eleve of elevesResult.rows) {
    // Migrer la photo
    if (eleve.photo_url && eleve.photo_url.includes('supabase')) {
      try {
        const newUrl = await migrateFile(eleve.photo_url, 'photos', eleve.id);
        if (newUrl) {
          await pool.query('UPDATE eleves SET photo_url = $1 WHERE id = $2', [newUrl, eleve.id]);
          console.log(`✅ Photo migrée: ${eleve.prenom} ${eleve.nom}`);
          successCount++;
        }
      } catch (error) {
        console.error(`❌ Erreur photo ${eleve.prenom} ${eleve.nom}: ${error.message}`);
        errorCount++;
      }
    } else if (eleve.photo_url && eleve.photo_url.startsWith('/api/uploads')) {
      skippedCount++;
    }

    // Migrer l'assurance
    if (eleve.assurance_url && eleve.assurance_url.includes('supabase')) {
      try {
        const newUrl = await migrateFile(eleve.assurance_url, 'assurances', eleve.id);
        if (newUrl) {
          await pool.query('UPDATE eleves SET assurance_url = $1 WHERE id = $2', [newUrl, eleve.id]);
          console.log(`✅ Assurance migrée: ${eleve.prenom} ${eleve.nom}`);
          successCount++;
        }
      } catch (error) {
        console.error(`❌ Erreur assurance ${eleve.prenom} ${eleve.nom}: ${error.message}`);
        errorCount++;
      }
    }
  }

  // Migrer les photos des inscriptions
  const inscriptionsResult = await pool.query(`
    SELECT id, nom, prenom, photo_url, assurance_url
    FROM inscriptions
    WHERE photo_url IS NOT NULL OR assurance_url IS NOT NULL
  `);

  console.log(`\n📝 ${inscriptionsResult.rows.length} inscriptions avec photos/assurances trouvées`);

  for (const inscription of inscriptionsResult.rows) {
    if (inscription.photo_url && inscription.photo_url.includes('supabase')) {
      try {
        const newUrl = await migrateFile(inscription.photo_url, 'photos', inscription.id);
        if (newUrl) {
          await pool.query('UPDATE inscriptions SET photo_url = $1 WHERE id = $2', [newUrl, inscription.id]);
          console.log(`✅ Photo inscription migrée: ${inscription.prenom} ${inscription.nom}`);
          successCount++;
        }
      } catch (error) {
        console.error(`❌ Erreur photo inscription ${inscription.prenom} ${inscription.nom}: ${error.message}`);
        errorCount++;
      }
    }

    if (inscription.assurance_url && inscription.assurance_url.includes('supabase')) {
      try {
        const newUrl = await migrateFile(inscription.assurance_url, 'assurances', inscription.id);
        if (newUrl) {
          await pool.query('UPDATE inscriptions SET assurance_url = $1 WHERE id = $2', [newUrl, inscription.id]);
          console.log(`✅ Assurance inscription migrée: ${inscription.prenom} ${inscription.nom}`);
          successCount++;
        }
      } catch (error) {
        console.error(`❌ Erreur assurance inscription: ${error.message}`);
        errorCount++;
      }
    }
  }

  // Migrer les justifications
  const justificationsResult = await pool.query(`
    SELECT id, document_url
    FROM justifications
    WHERE document_url IS NOT NULL AND document_url LIKE '%supabase%'
  `);

  console.log(`\n📄 ${justificationsResult.rows.length} justifications avec documents trouvées`);

  for (const justif of justificationsResult.rows) {
    try {
      const newUrl = await migrateFile(justif.document_url, 'justifications', justif.id);
      if (newUrl) {
        await pool.query('UPDATE justifications SET document_url = $1 WHERE id = $2', [newUrl, justif.id]);
        console.log(`✅ Justification migrée: ${justif.id}`);
        successCount++;
      }
    } catch (error) {
      console.error(`❌ Erreur justification ${justif.id}: ${error.message}`);
      errorCount++;
    }
  }

  console.log('\n========================================');
  console.log('📊 RÉSUMÉ DE LA MIGRATION');
  console.log('========================================');
  console.log(`✅ Réussies: ${successCount}`);
  console.log(`⏭️  Ignorées (déjà locales): ${skippedCount}`);
  console.log(`❌ Erreurs: ${errorCount}`);
  console.log('========================================');

  await pool.end();
}

async function migrateFile(supabaseUrl, folder, id) {
  // Construire l'URL complète si nécessaire
  let fullUrl = supabaseUrl;
  if (!supabaseUrl.startsWith('http')) {
    fullUrl = `${SUPABASE_URL}/storage/v1/object/public/${supabaseUrl}`;
  }

  // Extraire l'extension du fichier
  const urlPath = new URL(fullUrl).pathname;
  const ext = path.extname(urlPath) || '.jpg';

  // Télécharger le fichier
  const buffer = await downloadFile(fullUrl);

  // Générer un nom unique
  const filename = `${id}${ext}`;
  const localPath = path.join(UPLOAD_DIR, folder, filename);

  // Sauvegarder localement
  await fs.writeFile(localPath, buffer);

  // Retourner la nouvelle URL locale
  return `/api/uploads/${folder}/${filename}`;
}

migratePhotos().catch((error) => {
  console.error('💥 Erreur fatale:', error);
  process.exit(1);
});
