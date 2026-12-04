import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { queryOne, execute } from '@/lib/db'
import { uploadBuffer, deleteFile } from '@/lib/storage/local'
import { UUID_REGEX } from '@/lib/constants/super-admin'
import { getAuteurPoeme, lireFormulairePoeme } from '@/lib/helpers/poemes-formulaire'

/**
 * PATCH /api/poemes/[id]
 * Modifie un poeme : titre, nombre de vers, classes et, si un fichier est joint, le PDF.
 * Admin : tout poeme de la filiere. Prof : seulement ceux qu'il a ajoutes.
 *
 * Body: FormData comme pour POST /api/poemes, file facultatif
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: 'Poème introuvable' }, { status: 404 })
  }

  const auteur = await getAuteurPoeme()
  if ('erreur' in auteur) return auteur.erreur

  const poeme = await queryOne<{ fichier_path: string; professeur_id: string | null; organisation_id: string }>(
    'SELECT fichier_path, professeur_id, organisation_id FROM poemes WHERE id = $1',
    [id]
  )
  const autorise =
    poeme &&
    (auteur.estAdmin
      ? poeme.organisation_id === auteur.organisationId
      : poeme.professeur_id === auteur.professeurId)
  if (!autorise) {
    return NextResponse.json({ error: 'Vous ne pouvez pas modifier ce poème' }, { status: 403 })
  }

  const formulaire = await lireFormulairePoeme(request, auteur, false)
  if ('erreur' in formulaire) return formulaire.erreur

  const nouveauPdf = formulaire.pdf ? await uploadBuffer(formulaire.pdf, 'poemes', '.pdf') : null

  try {
    await execute(
      `UPDATE poemes
       SET titre = $2, nb_vers = $3, toutes_classes = $4, fichier_path = COALESCE($5, fichier_path), updated_at = now()
       WHERE id = $1`,
      [id, formulaire.titre, formulaire.nbVers, formulaire.toutesClasses, nouveauPdf?.path ?? null]
    )
    await execute('DELETE FROM poemes_classes WHERE poeme_id = $1', [id])
    if (formulaire.classeIds.length > 0) {
      await execute(
        `INSERT INTO poemes_classes (poeme_id, classe_id)
         SELECT $1, unnest($2::uuid[]) ON CONFLICT DO NOTHING`,
        [id, formulaire.classeIds]
      )
    }
  } catch (error) {
    if (nouveauPdf) await deleteFile(nouveauPdf.path)
    throw error
  }

  if (nouveauPdf) await deleteFile(poeme.fichier_path)

  revalidatePath('/prof/poemes')
  revalidatePath('/admin/poemes')
  revalidatePath('/parent/poemes')

  return NextResponse.json({ id })
}
