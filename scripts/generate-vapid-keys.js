#!/usr/bin/env node

/**
 * Script pour générer les clés VAPID (Web Push)
 * Usage: node scripts/generate-vapid-keys.js
 */

const webpush = require('web-push');

console.log('🔐 Génération des clés VAPID pour Web Push...\n');

const vapidKeys = webpush.generateVAPIDKeys();

console.log('✅ Clés générées avec succès !\n');
console.log('📋 Ajoutez ces valeurs dans votre fichier .env.local :\n');
console.log('# Push Notifications (Web Push API / VAPID)');
console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${vapidKeys.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${vapidKeys.privateKey}`);
console.log('VAPID_SUBJECT=mailto:admin@mosquee-omar.fr');
console.log('\n⚠️  IMPORTANT: Ne partagez JAMAIS la clé privée (VAPID_PRIVATE_KEY)');
console.log('⚠️  La clé publique (NEXT_PUBLIC_VAPID_PUBLIC_KEY) sera exposée côté client\n');
