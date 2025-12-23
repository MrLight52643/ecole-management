const sharp = require('sharp');
const path = require('path');

async function generateIcons() {
  const inputImage = path.join(__dirname, 'public', 'logo.png');

  try {
    // Générer icon 192x192
    await sharp(inputImage)
      .resize(192, 192, {
        fit: 'contain',
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      })
      .toFile(path.join(__dirname, 'public', 'icon-192x192.png'));

    console.log('✅ icon-192x192.png créée');

    // Générer icon 512x512
    await sharp(inputImage)
      .resize(512, 512, {
        fit: 'contain',
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      })
      .toFile(path.join(__dirname, 'public', 'icon-512x512.png'));

    console.log('✅ icon-512x512.png créée');

    console.log('\n🎉 Icônes PWA générées avec succès !');
  } catch (error) {
    console.error('❌ Erreur:', error.message);
  }
}

generateIcons();
