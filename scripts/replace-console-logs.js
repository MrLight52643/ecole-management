#!/usr/bin/env node

/**
 * Script pour remplacer tous les console.log par logger.log
 * Usage: node scripts/replace-console-logs.js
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
  filesModified: 0,
  consoleLogReplaced: 0,
  consoleErrorReplaced: 0,
  consoleWarnReplaced: 0,
  consoleInfoReplaced: 0,
  consoleDebugReplaced: 0,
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
 * Vérifie si le fichier contient déjà des console.*
 */
function hasConsoleCalls(content) {
  return /console\.(log|error|warn|info|debug|group|groupEnd|time|timeEnd)/.test(content);
}

/**
 * Vérifie si le fichier a déjà l'import du logger
 */
function hasLoggerImport(content) {
  return content.includes("from '@/lib/utils/logger'") ||
         content.includes('from "@/lib/utils/logger"');
}

/**
 * Ajoute l'import du logger en haut du fichier
 */
function addLoggerImport(content) {
  // Trouver la position après les imports existants
  const lines = content.split('\n');
  let lastImportIndex = -1;

  // Chercher le dernier import ou la première ligne non vide
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.startsWith('import ') || line.startsWith("import'")) {
      lastImportIndex = i;
    } else if (lastImportIndex !== -1 && line !== '' && !line.startsWith('//')) {
      // On a trouvé une ligne non-import après des imports
      break;
    }
  }

  if (lastImportIndex === -1) {
    // Pas d'imports trouvés, ajouter au début (après 'use client' ou 'use server')
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line.startsWith("'use") && !line.startsWith('"use') && line !== '') {
        lines.splice(i, 0, '', LOGGER_IMPORT);
        break;
      }
    }
  } else {
    // Ajouter après le dernier import
    lines.splice(lastImportIndex + 1, 0, LOGGER_IMPORT);
  }

  return lines.join('\n');
}

/**
 * Remplace tous les console.* par logger.*
 */
function replaceConsoleCalls(content) {
  let modified = content;
  let localStats = {
    log: 0,
    error: 0,
    warn: 0,
    info: 0,
    debug: 0,
  };

  // Remplacer console.log par logger.log
  const logMatches = modified.match(/console\.log/g);
  if (logMatches) {
    localStats.log = logMatches.length;
    modified = modified.replace(/console\.log/g, 'logger.log');
  }

  // Remplacer console.error par logger.error
  const errorMatches = modified.match(/console\.error/g);
  if (errorMatches) {
    localStats.error = errorMatches.length;
    modified = modified.replace(/console\.error/g, 'logger.error');
  }

  // Remplacer console.warn par logger.warn
  const warnMatches = modified.match(/console\.warn/g);
  if (warnMatches) {
    localStats.warn = warnMatches.length;
    modified = modified.replace(/console\.warn/g, 'logger.warn');
  }

  // Remplacer console.info par logger.info
  const infoMatches = modified.match(/console\.info/g);
  if (infoMatches) {
    localStats.info = infoMatches.length;
    modified = modified.replace(/console\.info/g, 'logger.info');
  }

  // Remplacer console.debug par logger.debug
  const debugMatches = modified.match(/console\.debug/g);
  if (debugMatches) {
    localStats.debug = debugMatches.length;
    modified = modified.replace(/console\.debug/g, 'logger.debug');
  }

  // Remplacer console.group par logger.group
  modified = modified.replace(/console\.group/g, 'logger.group');

  // Remplacer console.groupEnd par logger.groupEnd
  modified = modified.replace(/console\.groupEnd/g, 'logger.groupEnd');

  // Remplacer console.time par logger.time
  modified = modified.replace(/console\.time/g, 'logger.time');

  // Remplacer console.timeEnd par logger.timeEnd
  modified = modified.replace(/console\.timeEnd/g, 'logger.timeEnd');

  return { content: modified, stats: localStats };
}

/**
 * Traite un fichier
 */
function processFile(filePath) {
  stats.filesProcessed++;

  let content = fs.readFileSync(filePath, 'utf8');

  // Ne traiter que les fichiers avec des console.*
  if (!hasConsoleCalls(content)) {
    return;
  }

  let modified = content;

  // Ajouter l'import du logger si nécessaire
  if (!hasLoggerImport(modified)) {
    modified = addLoggerImport(modified);
  }

  // Remplacer les console.*
  const result = replaceConsoleCalls(modified);
  modified = result.content;

  // Mettre à jour les statistiques
  stats.consoleLogReplaced += result.stats.log;
  stats.consoleErrorReplaced += result.stats.error;
  stats.consoleWarnReplaced += result.stats.warn;
  stats.consoleInfoReplaced += result.stats.info;
  stats.consoleDebugReplaced += result.stats.debug;

  // Sauvegarder le fichier modifié
  if (modified !== content) {
    fs.writeFileSync(filePath, modified, 'utf8');
    stats.filesModified++;

    const relativePath = path.relative(SRC_DIR, filePath);
    const totalReplaced = result.stats.log + result.stats.error + result.stats.warn +
                          result.stats.info + result.stats.debug;
    console.log(`✅ ${relativePath} (${totalReplaced} remplacements)`);
  }
}

/**
 * Main
 */
function main() {
  console.log('🚀 Remplacement des console.* par logger.*\n');
  console.log(`📁 Répertoire: ${SRC_DIR}\n`);

  const files = getAllFiles(SRC_DIR);
  console.log(`📄 ${files.length} fichiers trouvés\n`);

  files.forEach(processFile);

  console.log('\n✨ Terminé!\n');
  console.log('📊 Statistiques:');
  console.log(`   - Fichiers traités: ${stats.filesProcessed}`);
  console.log(`   - Fichiers modifiés: ${stats.filesModified}`);
  console.log(`   - console.log → logger.log: ${stats.consoleLogReplaced}`);
  console.log(`   - console.error → logger.error: ${stats.consoleErrorReplaced}`);
  console.log(`   - console.warn → logger.warn: ${stats.consoleWarnReplaced}`);
  console.log(`   - console.info → logger.info: ${stats.consoleInfoReplaced}`);
  console.log(`   - console.debug → logger.debug: ${stats.consoleDebugReplaced}`);

  const total = stats.consoleLogReplaced + stats.consoleErrorReplaced +
                stats.consoleWarnReplaced + stats.consoleInfoReplaced +
                stats.consoleDebugReplaced;
  console.log(`   - TOTAL: ${total} remplacements\n`);
}

main();
