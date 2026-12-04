import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions'
import { getCurrentUserOrganisationId, getCurrentUserOrganisationType } from '@/lib/helpers/organisation'
import { query, queryOne, execute } from '@/lib/db'
import { uploadBuffer, deleteFile } from '@/lib/storage/local'

const TAILLE_MAX = 20 * 1024 * 1024

/**
 * POST /api/poemes
 * Ajoute un poeme (PDF + titre + nombre de vers). Admin : poeme commun a l'ecole.
 * Prof : poeme rattache aux classes choisies, parmi les siennes.
 *
 * Body: FormData avec file, titre, nbVers, classeIds (un champ par classe)
 */
export async function POST(request: NextRequest) {
  const account = await getCurrentAccount()
  const role = await getCurrentUserRole()
  if (!account || !role) {
    return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
  }

  const estAdmin = role === 'admin' || role === 'admin_system'
  if (!estAdmin && role !== 'professeur') {
    return NextResponse.json({ error: 'Accès refusé' }, { status: 403 })
  }
  if ((await getCurrentUserOrganisationType()) !== 'coran') {
    return NextResponse.json({ error: 'Les poèmes sont réservés à la filière Coran' }, { status: 403 })
  }
  const organisationId = await getCurrentUserOrganisationId()
  if (!organisationId) {
    return NextResponse.json({ error: 'Aucune organisation associée à ce compte' }, { status: 403 })
  }

  const formData = await request.formData()
  const file = formData.get('file')
  const titre = String(formData.get('titre') || '').trim()
  const nbVers = Number(formData.get('nbVers'))
  const classeIds = formData.getAll('classeIds').map(String)

  if (!titre) {
    return NextResponse.json({ error: 'Le titre est obligatoire' }, { status: 400 })
  }
  if (!Number.isInteger(nbVers) || nbVers < 1) {
    return NextResponse.json({ error: 'Nombre de vers invalide' }, { status: 400 })
  }
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: 'Le PDF est obligatoire' }, { status: 400 })
  }
  if (file.size > TAILLE_MAX) {
    return NextResponse.json({ error: 'Le PDF dépasse 20 Mo' }, { status: 400 })
  }

  const buffer = Buffer.from(await file.arrayBuffer())
  if (buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
    return NextResponse.json({ error: 'Le fichier doit être un PDF' }, { status: 400 })
  }

  const professeurId = estAdmin ? null : account.professeur_id || null
  if (!estAdmin) {
    if (!professeurId) {
      return NextResponse.json({ error: 'Compte professeur introuvable' }, { status: 403 })
    }
    if (classeIds.length === 0) {
      return NextResponse.json({ error: 'Choisissez au moins une classe' }, { status: 400 })
    }
    const affectations = await query<{ classe_id: string }>(
      `SELECT classe_id FROM affectations_profs_classes
       WHERE professeur_id = $1 AND actif = true AND classe_id = ANY($2::uuid[])`,
      [professeurId, classeIds]
    )
    if (new Set(affectations.map((a) => a.classe_id)).size !== new Set(classeIds).size) {
      return NextResponse.json({ error: "Vous n'êtes pas affecté à l'une de ces classes" }, { status: 403 })
    }
  }

  const { path } = await uploadBuffer(buffer, 'poemes', '.pdf')

  try {
    const poeme = await queryOne<{ id: string }>(
      `INSERT INTO poemes (titre, fichier_path, nb_vers, professeur_id, cree_par, organisation_id)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [titre, path, nbVers, professeurId, account.id, organisationId]
    )

    if (professeurId) {
      await execute(
        `INSERT INTO poemes_classes (poeme_id, classe_id)
         SELECT $1, unnest($2::uuid[]) ON CONFLICT DO NOTHING`,
        [poeme!.id, [...new Set(classeIds)]]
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
