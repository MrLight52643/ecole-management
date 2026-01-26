import { NextRequest, NextResponse } from 'next/server'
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
