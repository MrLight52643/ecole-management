#!/usr/bin/env node

/**
 * Script pour corriger les imports du logger mal placés
 * Usage: node scripts/fix-logger-imports.js
 */

const fs = require('fs');
const path = require('path');

// Configuration
const SRC_DIR = path.join(__dirname, '..', 'src');
const EXTENSIONS = ['.ts', '.tsx'];
const LOGGER_IMPORT = "import { logger } from '@/lib/utils/logger';";

// Statistiques
let stats = {
  filesProcessed: 0,
  filesFixed: 0,
  importsMoved: 0,
};

/**
 * Vérifie si un fichier doit être traité
 */
function shouldProcessFile(filePath) {
  return EXTENSIONS.some(ext => filePath.endsWith(ext));
}

/**
 * Récupère tous les fichiers récursivement
 */
function getAllFiles(dir) {
  let results = [];
  const list = fs.readdirSync(dir);

  list.forEach(file => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);

    if (stat && stat.isDirectory()) {
      // Ignorer node_modules et .next
      if (file !== 'node_modules' && file !== '.next' && file !== 'dist') {
        results = results.concat(getAllFiles(filePath));
      }
    } else if (shouldProcessFile(filePath)) {
      results.push(filePath);
    }
  });

  return results;
}

/**
 * Corrige les imports du logger dans un fichier
 */
function fixLoggerImports(content) {
  // Pattern pour détecter l'import mal placé au milieu d'un autre import
  const badImportPattern = /^(import\s*{[^}]*\n)(import\s*{\s*logger\s*}\s*from\s*['"]@\/lib\/utils\/logger['"];?\s*\n)([^}]*}\s*from\s*['"][^'"]+['"];?)/gm;

  let modified = content;
  let foundBadImport = false;

  // Détecter et supprimer les imports mal placés
  if (badImportPattern.test(content)) {
    foundBadImport = true;
    modified = content.replace(badImportPattern, (match, before, loggerImport, after) => {
      // Reconstruire l'import original sans le logger
      return before + after;
    });
    stats.importsMoved++;
  }

  // Si un import mal placé a été trouvé OU si l'import n'existe pas du tout
  if (foundBadImport || !content.includes("from '@/lib/utils/logger'")) {
    // Supprimer tous les imports logger existants (mal placés ou en double)
    modified = modified.replace(/^import\s*{\s*logger\s*}\s*from\s*['"]@\/lib\/utils\/logger['"];?\s*\n/gm, '');

    // Trouver la bonne position pour l'import
    const lines = modified.split('\n');
    let lastImportIndex = -1;
    let afterUseDirective = false;

    // Chercher le dernier import
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();

      // Passer les directives 'use client' ou 'use server'
      if (line.startsWith("'use") || line.startsWith('"use')) {
        afterUseDirective = true;
        continue;
      }

      // Trouver les imports
      if (line.startsWith('import ') && !line.includes('logger')) {
        lastImportIndex = i;
      } else if (afterUseDirective && lastImportIndex !== -1 && line !== '' && !line.startsWith('//') && !line.startsWith('import')) {
        // On a trouvé une ligne non-import après des imports
        break;
      }
    }

    // Ajouter l'import après le dernier import trouvé
    if (lastImportIndex !== -1) {
      lines.splice(lastImportIndex + 1, 0, LOGGER_IMPORT);
      modified = lines.join('\n');
    } else {
      // Pas d'imports trouvés, ajouter après 'use client/server'
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if ((line.startsWith("'use") || line.startsWith('"use')) && lines[i + 1] === '') {
          lines.splice(i + 2, 0, LOGGER_IMPORT);
          modified = lines.join('\n');
          break;
        }
      }
    }
  }

  return modified;
}

/**
 * Traite un fichier
 */
function processFile(filePath) {
  stats.filesProcessed++;

  let content = fs.readFileSync(filePath, 'utf8');

  // Ne traiter que les fichiers avec logger
  if (!content.includes('logger.')) {
    return;
  }

  const modified = fixLoggerImports(content);

  // Sauvegarder le fichier modifié
  if (modified !== content) {
    fs.writeFileSync(filePath, modified, 'utf8');
    stats.filesFixed++;

    const relativePath = path.relative(SRC_DIR, filePath);
    console.log(`✅ ${relativePath}`);
  }
}

/**
 * Main
 */
function main() {
  console.log('🔧 Correction des imports du logger mal placés\n');
  console.log(`📁 Répertoire: ${SRC_DIR}\n`);

  const files = getAllFiles(SRC_DIR);
  console.log(`📄 ${files.length} fichiers trouvés\n`);

  files.forEach(processFile);

  console.log('\n✨ Terminé!\n');
  console.log('📊 Statistiques:');
  console.log(`   - Fichiers traités: ${stats.filesProcessed}`);
  console.log(`   - Fichiers corrigés: ${stats.filesFixed}`);
  console.log(`   - Imports déplacés: ${stats.importsMoved}\n`);
}

main();
