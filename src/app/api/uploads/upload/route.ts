import { NextRequest, NextResponse } from 'next/server'
import { uploadFile } from '@/lib/storage/local'

/**
 * POST /api/uploads/upload
 * Upload un fichier localement
 *
 * Body: FormData avec:
 * - file: le fichier à uploader
 * - folder: le dossier de destination (ex: "photos-eleves", "assurances-eleves")
 * - eleveId: (optionnel) l'ID de l'élève pour organiser les fichiers
 */
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File | null
    const folder = formData.get('folder') as string | null
    const eleveId = formData.get('eleveId') as string | null

    if (!file) {
      return NextResponse.json(
        { error: 'Aucun fichier fourni' },
        { status: 400 }
      )
    }

    if (!folder) {
      return NextResponse.json(
        { error: 'Dossier de destination non spécifié' },
        { status: 400 }
      )
    }

    // Validation du type de fichier (inclut HEIC/HEIF pour iOS)
    const validTypes = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'image/heic',
      'image/heif',
      'application/pdf',
    ]

    // Accepter si le type est dans la liste OU si c'est une image (pour compatibilité iOS)
    const isValidType = validTypes.includes(file.type) ||
                        file.type.startsWith('image/') ||
                        file.type === ''

    if (!isValidType) {
      return NextResponse.json(
        { error: 'Format de fichier non supporté' },
        { status: 400 }
      )
    }

    // Validation de la taille (5 MB max)
    const maxSize = 5 * 1024 * 1024
    if (file.size > maxSize) {
      return NextResponse.json(
        { error: 'Le fichier ne doit pas dépasser 5 MB' },
        { status: 400 }
      )
    }

    // Construire le chemin du dossier
    const targetFolder = eleveId ? `${folder}/${eleveId}` : folder

    // Upload le fichier
    const result = await uploadFile(file, targetFolder)

    return NextResponse.json({
      success: true,
      path: result.path,
      url: result.url,
    })
  } catch (error) {
    console.error('Erreur upload:', error)
    return NextResponse.json(
      { error: 'Erreur lors de l\'upload' },
      { status: 500 }
    )
  }
}
