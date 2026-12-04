import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { queryOne, execute } from '@/lib/db'
import { uploadBuffer, deleteFile } from '@/lib/storage/local'
import { getAuteurPoeme, lireFormulairePoeme } from '@/lib/helpers/poemes-formulaire'

/**
 * POST /api/poemes
 * Ajoute un poeme (PDF + titre + nombre de vers). Admin : toutes les classes ou classes
 * choisies. Prof : classes choisies parmi les siennes.
 *
 * Body: FormData avec file, titre, nbVers, toutesClasses ('1', admin), classeIds (un champ par classe)
 */
export async function POST(request: NextRequest) {
  const auteur = await getAuteurPoeme()
  if ('erreur' in auteur) return auteur.erreur

  const formulaire = await lireFormulairePoeme(request, auteur, true)
  if ('erreur' in formulaire) return formulaire.erreur

  const { path } = await uploadBuffer(formulaire.pdf!, 'poemes', '.pdf')

  try {
    const poeme = await queryOne<{ id: string }>(
      `INSERT INTO poemes (titre, fichier_path, nb_vers, professeur_id, toutes_classes, cree_par, organisation_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [
        formulaire.titre,
        path,
        formulaire.nbVers,
        auteur.professeurId,
        formulaire.toutesClasses,
        auteur.accountId,
        auteur.organisationId,
      ]
    )

    if (formulaire.classeIds.length > 0) {
      await execute(
        `INSERT INTO poemes_classes (poeme_id, classe_id)
         SELECT $1, unnest($2::uuid[]) ON CONFLICT DO NOTHING`,
        [poeme!.id, formulaire.classeIds]
      )
    }

    revalidatePath('/prof/poemes')
    revalidatePath('/admin/poemes')
    revalidatePath('/parent/poemes')

    return NextResponse.json({ id: poeme!.id })
  } catch (error) {
    await deleteFile(path)
    throw error
  }
}
