import { NextRequest, NextResponse } from 'next/server'
import { uploadFile } from '@/lib/storage/local'
import { auth } from '@/lib/auth/auth'
import { getCurrentAccount } from '@/lib/auth/actions'
import { queryOne } from '@/lib/db'

/**
 * POST /api/uploads/upload
 * Upload un fichier localement
 *
 * Body: FormData avec:
 * - file: le fichier à uploader
 * - folder: le dossier de destination (whitelist)
 * - eleveId: (optionnel) l'ID de l'élève pour organiser les fichiers
 *
 * Autorisation:
 * - Dossiers autorisés uniquement (whitelist).
 * - Anonyme accepté seulement pour l'inscription publique (photo/assurance, sans eleveId).
 * - Avec eleveId: session requise + droit d'accès à l'élève vérifié.
 */

// Dossiers acceptés (bloque tout dossier arbitraire → path traversal / pollution disque)
const ALLOWED_FOLDERS = new Set(['photos-eleves', 'assurances-eleves', 'justifications'])

// Dossiers uploadables sans authentification (formulaire d'inscription public, avant création de l'élève)
const ANONYMOUS_FOLDERS = new Set(['photos-eleves', 'assurances-eleves'])

async function canAccessEleve(
  account: { id: string; organisation_id: string; professeur_id: string | null },
  role: string,
  eleveId: string
): Promise<boolean> {
  if (role === 'admin' || role === 'admin_system') {
    const eleve = await queryOne<{ id: string }>(
      'SELECT id FROM eleves WHERE id = $1 AND organisation_id = $2',
      [eleveId, account.organisation_id]
    )
    return !!eleve
  }

  if (role === 'parent') {
    const liaison = await queryOne<{ id: string }>(
      'SELECT id FROM parent_eleves WHERE parent_account_id = $1 AND eleve_id = $2 AND actif = true',
      [account.id, eleveId]
    )
    return !!liaison
  }

  if (role === 'professeur' || role === 'prof') {
    if (!account.professeur_id) return false
    const eleve = await queryOne<{ classe_id: string | null }>(
      'SELECT classe_id FROM eleves WHERE id = $1',
      [eleveId]
    )
    if (!eleve?.classe_id) return false
    const affectation = await queryOne<{ id: string }>(
      'SELECT id FROM affectations_profs_classes WHERE professeur_id = $1 AND classe_id = $2 AND actif = true',
      [account.professeur_id, eleve.classe_id]
    )
    return !!affectation
  }

  return false
}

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

    if (!folder || !ALLOWED_FOLDERS.has(folder)) {
      return NextResponse.json(
        { error: 'Dossier de destination invalide' },
        { status: 400 }
      )
    }

    // Contrôle d'autorisation
    const session = await auth()

    if (!session?.user) {
      // Anonyme: uniquement le cas inscription publique (aucun élève ciblé)
      if (eleveId || !ANONYMOUS_FOLDERS.has(folder)) {
        return NextResponse.json(
          { error: 'Authentification requise' },
          { status: 401 }
        )
      }
    } else if (eleveId) {
      // Authentifié avec élève ciblé: vérifier le droit d'accès
      const account = await getCurrentAccount()
      if (!account) {
        return NextResponse.json({ error: 'Compte introuvable' }, { status: 401 })
      }
      const role = session.user.role as string
      const allowed = await canAccessEleve(account, role, eleveId)
      if (!allowed) {
        return NextResponse.json({ error: 'Accès refusé' }, { status: 403 })
      }
    }

    // Validation du type de fichier
    // Validation type (iOS Safari peut envoyer file.type vide)
    const imageExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.gif']
    const ext = file.name.toLowerCase().slice(file.name.lastIndexOf('.'))
    const isImage = file.type.startsWith('image/') || imageExtensions.includes(ext)
    const isPdf = file.type === 'application/pdf' || ext === '.pdf'
    if (!isImage && !isPdf) {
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
