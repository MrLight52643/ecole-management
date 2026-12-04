import { NextRequest, NextResponse } from 'next/server';
import { readFile } from 'fs/promises';
import { resolve, sep } from 'path';
import { logger } from '@/lib/utils/logger';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const { path: pathArray } = await params;
    const path = pathArray.join('/');
    const uploadDir = resolve(process.env.UPLOAD_DIR || './uploads');
    const filePath = resolve(uploadDir, path);

    // Bloque toute sortie du dossier d'upload (../, chemin absolu), et les PDF de poemes
    // qui exigent une connexion : ils passent par /api/poemes/[id]/pdf
    if (!filePath.startsWith(uploadDir + sep) || filePath.startsWith(resolve(uploadDir, 'poemes') + sep)) {
      return NextResponse.json({ error: 'Image not found' }, { status: 404 });
    }

    const file = await readFile(filePath);

    // Déterminer le content-type
    const ext = path.split('.').pop()?.toLowerCase();
    const contentTypes: Record<string, string> = {
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      gif: 'image/gif',
      webp: 'image/webp',
    };
    const contentType = contentTypes[ext || ''] || 'image/jpeg';

    return new NextResponse(file, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (error) {
    logger.error('Error serving image:', error);
    return NextResponse.json({ error: 'Image not found' }, { status: 404 });
  }
}
