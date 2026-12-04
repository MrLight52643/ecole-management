import { NextRequest, NextResponse } from 'next/server'
import { posix } from 'path'
import { readFile, getMimeType } from '@/lib/storage/local'

/**
 * GET /api/uploads/[...path]
 * Sert les fichiers uploadés localement
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const { path } = await params
    const filePath = path.join('/')

    // Les PDF de poemes exigent une connexion : ils passent par /api/poemes/[id]/pdf
    if (posix.normalize(filePath).replace(/^\.?\/+/, '').split('/')[0] === 'poemes') {
      return NextResponse.json(
        { error: 'Fichier non trouvé' },
        { status: 404 }
      )
    }

    const fileBuffer = await readFile(filePath)

    if (!fileBuffer) {
      return NextResponse.json(
        { error: 'Fichier non trouvé' },
        { status: 404 }
      )
    }

    const mimeType = getMimeType(filePath)

    return new NextResponse(new Uint8Array(fileBuffer), {
      headers: {
        'Content-Type': mimeType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    })
  } catch (error) {
    console.error('Erreur lecture fichier:', error)
    return NextResponse.json(
      { error: 'Erreur serveur' },
      { status: 500 }
    )
  }
}
