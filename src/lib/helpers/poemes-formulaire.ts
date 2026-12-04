import { NextRequest, NextResponse } from 'next/server'
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions'
import { getCurrentUserOrganisationId, getCurrentUserOrganisationType } from '@/lib/helpers/organisation'
import { query } from '@/lib/db'
import { UUID_REGEX } from '@/lib/constants/super-admin'

const TAILLE_MAX = 20 * 1024 * 1024

type Erreur = { erreur: NextResponse }

const refus = (message: string, status: number): Erreur => ({
  erreur: NextResponse.json({ error: message }, { status }),
})

export type AuteurPoeme = {
  accountId: string
  organisationId: string
  // null : administration
  professeurId: string | null
  estAdmin: boolean
}

/**
 * Admin ou prof de la filiere Coran, seuls a pouvoir ajouter ou modifier un poeme
 */
export async function getAuteurPoeme(): Promise<AuteurPoeme | Erreur> {
  const account = await getCurrentAccount()
  const role = await getCurrentUserRole()
  if (!account || !role) return refus('Non authentifié', 401)

  const estAdmin = role === 'admin' || role === 'admin_system'
  if (!estAdmin && role !== 'professeur') return refus('Accès refusé', 403)
  if ((await getCurrentUserOrganisationType()) !== 'coran') {
    return refus('Les poèmes sont réservés à la filière Coran', 403)
  }
  const organisationId = await getCurrentUserOrganisationId()
  if (!organisationId) return refus('Aucune organisation associée à ce compte', 403)

  const professeurId = estAdmin ? null : account.professeur_id || null
  if (!estAdmin && !professeurId) return refus('Compte professeur introuvable', 403)

  return { accountId: account.id, organisationId, professeurId, estAdmin }
}

export type FormulairePoeme = {
  titre: string
  nbVers: number
  // null : PDF inchange (modification)
  pdf: Buffer | null
  toutesClasses: boolean
  classeIds: string[]
}

/**
 * Lit et valide le formulaire d'un poeme : titre, nbVers, file, toutesClasses (admin),
 * classeIds (un champ par classe). Un prof ne choisit que parmi ses classes.
 */
export async function lireFormulairePoeme(
  request: NextRequest,
  auteur: AuteurPoeme,
  pdfObligatoire: boolean
): Promise<FormulairePoeme | Erreur> {
  const formData = await request.formData()
  const file = formData.get('file')
  const titre = String(formData.get('titre') || '').trim()
  const nbVers = Number(formData.get('nbVers'))
  const toutesClasses = auteur.estAdmin && formData.get('toutesClasses') === '1'
  const classeIds = toutesClasses ? [] : [...new Set(formData.getAll('classeIds').map(String))]

  if (!titre) return refus('Le titre est obligatoire', 400)
  if (!Number.isInteger(nbVers) || nbVers < 1) return refus('Nombre de vers invalide', 400)

  let pdf: Buffer | null = null
  if (file instanceof File && file.size > 0) {
    if (file.size > TAILLE_MAX) return refus('Le PDF dépasse 20 Mo', 400)
    pdf = Buffer.from(await file.arrayBuffer())
    if (pdf.subarray(0, 5).toString('latin1') !== '%PDF-') {
      return refus('Le fichier doit être un PDF', 400)
    }
  } else if (pdfObligatoire) {
    return refus('Le PDF est obligatoire', 400)
  }

  if (!toutesClasses) {
    if (classeIds.length === 0) return refus('Choisissez au moins une classe', 400)
    if (!classeIds.every((id) => UUID_REGEX.test(id))) return refus('Classe introuvable', 400)

    const autorisees = auteur.estAdmin
      ? await query<{ id: string }>(
          'SELECT id FROM classes WHERE organisation_id = $1 AND id = ANY($2::uuid[])',
          [auteur.organisationId, classeIds]
        )
      : await query<{ id: string }>(
          `SELECT classe_id AS id FROM affectations_profs_classes
           WHERE professeur_id = $1 AND actif = true AND classe_id = ANY($2::uuid[])`,
          [auteur.professeurId, classeIds]
        )
    if (new Set(autorisees.map((c) => c.id)).size !== classeIds.length) {
      return refus(
        auteur.estAdmin ? 'Classe introuvable' : "Vous n'êtes pas affecté à l'une de ces classes",
        403
      )
    }
  }

  return { titre, nbVers, pdf, toutesClasses, classeIds }
}
