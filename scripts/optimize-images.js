/**
 * Script pour optimiser les images statiques du dossier public/
 * Convertit en WebP et compresse
 */

const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const publicDir = path.join(__dirname, '..', 'public');

async function optimizeImage(imagePath, outputPath, quality = 80) {
  try {
    await sharp(imagePath)
      .webp({ quality, effort: 6 })
      .toFile(outputPath);

    const originalSize = fs.statSync(imagePath).size;
    const optimizedSize = fs.statSync(outputPath).size;
    const reduction = ((1 - optimizedSize / originalSize) * 100).toFixed(1);

    console.log(`✅ ${path.basename(imagePath)}`);
    console.log(`   Taille originale: ${(originalSize / 1024).toFixed(0)} KB`);
    console.log(`   Taille optimisée: ${(optimizedSize / 1024).toFixed(0)} KB`);
    console.log(`   Réduction: ${reduction}%\n`);
  } catch (error) {
    console.error(`❌ Erreur pour ${imagePath}:`, error.message);
  }
}

async function main() {
  console.log('🖼️  Optimisation des images statiques...\n');

  // Logo
  const logoPath = path.join(publicDir, 'logo.png');
  if (fs.existsSync(logoPath)) {
    await optimizeImage(logoPath, path.join(publicDir, 'logo.webp'), 85);
  }

  // Favicon
  const faviconPath = path.join(publicDir, 'favicon.png');
  if (fs.existsSync(faviconPath)) {
    await optimizeImage(faviconPath, path.join(publicDir, 'favicon.webp'), 85);
  }

  // Placeholder avatar (si existe)
  const placeholderPath = path.join(publicDir, 'placeholder-avatar.png');
  if (fs.existsSync(placeholderPath)) {
    await optimizeImage(placeholderPath, path.join(publicDir, 'placeholder-avatar.webp'), 80);
  }

  console.log('✨ Optimisation terminée!');
  console.log('\n💡 Conseil: Utilisez les fichiers .webp dans votre code pour de meilleures performances.');
}

main();
