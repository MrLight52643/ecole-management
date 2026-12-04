import { NextRequest, NextResponse } from 'next/server'
import { queryOne } from '@/lib/db'
import { readFile } from '@/lib/storage/local'
import { peutVoirPoeme } from '@/lib/actions/poemes'

/**
 * GET /api/poemes/[id]/pdf
 * Sert le PDF d'un poeme, uniquement a un admin, prof ou parent qui y a acces.
 * ?telecharger=1 : propose le telechargement au lieu de l'affichage.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params

  if (!(await peutVoirPoeme(id))) {
    return NextResponse.json({ error: 'Poème introuvable' }, { status: 404 })
  }

  const poeme = await queryOne<{ titre: string; fichier_path: string }>(
    'SELECT titre, fichier_path FROM poemes WHERE id = $1',
    [id]
  )
  const fichier = poeme ? await readFile(poeme.fichier_path) : null
  if (!poeme || !fichier) {
    return NextResponse.json({ error: 'Fichier non trouvé' }, { status: 404 })
  }

  const nom = `${poeme.titre.replace(/[\\/:*?"<>|]/g, '').trim() || 'poeme'}.pdf`
  const disposition = request.nextUrl.searchParams.get('telecharger') ? 'attachment' : 'inline'

  return new NextResponse(new Uint8Array(fichier), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${disposition}; filename*=UTF-8''${encodeURIComponent(nom)}`,
      'Cache-Control': 'private, no-store',
    },
  })
}
