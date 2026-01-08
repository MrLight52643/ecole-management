import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { logger } from '@/lib/utils/logger';

export async function GET() {
  try {
    // Lire le fichier manifest.json depuis /public
    const manifestPath = path.join(process.cwd(), 'public', 'manifest.json');
    const manifestContent = fs.readFileSync(manifestPath, 'utf8');

    // Parser pour valider le JSON
    const manifest = JSON.parse(manifestContent);

    // Retourner avec les bons headers
    return new NextResponse(JSON.stringify(manifest), {
      status: 200,
      headers: {
        'Content-Type': 'application/manifest+json',
        'Cache-Control': 'public, max-age=0, must-revalidate',
      },
    });
  } catch (error) {
    logger.error('Erreur lecture manifest:', error);
    return new NextResponse('Manifest non trouvé', { status: 404 });
  }
}
