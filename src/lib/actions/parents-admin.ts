'use server'

import { query, queryOne, execute, transaction } from '@/lib/db'
import { revalidatePath } from 'next/cache'
import { logger } from '@/lib/utils/logger'
import { getCurrentAccount, getCurrentUserRole } from '@/lib/auth/actions'
import { requireOrganisationId } from '@/lib/helpers/organisation'
import { hashPassword } from '@/lib/utils/password'
import { sendEmail } from '@/lib/email/send-email'
import { sendParentCredentials } from '@/lib/email/send-credentials'

async function getParentDisplayName(parentAccountId: string): Promise<string> {
  const row = await queryOne<{ nom_tuteur: string | null; prenom_tuteur: string | null }>(
    `SELECT e.nom_tuteur, e.prenom_tuteur
     FROM parent_eleves pe
     LEFT JOIN eleves e ON e.id = pe.eleve_id
     WHERE pe.parent_account_id = $1
     LIMIT 1`,
    [parentAccountId]
  )
  if (!row) return 'Parent'
  return [row.prenom_tuteur, row.nom_tuteur].filter(Boolean).join(' ') || 'Parent'
}


/**
 * Récupère les élèves actifs sans aucun compte parent lié (comptes orphelins)
 */
export async function getElevesSansCompteParent(): Promise<{
  success: boolean
  eleves?: {
    id: string
    nom: string
    prenom: string
    email_tuteur: string | null
    nom_tuteur: string | null
    prenom_tuteur: string | null
    telephone_tuteur: string | null
    classe_nom: string | null
    cle_fratrie: string
  }[]
  error?: string
}> {
  try {
    const role = await getCurrentUserRole()
    if (role !== 'admin') {
      return { success: false, error: 'Permission refusée' }
    }

    const eleves = await query<{
      id: string
      nom: string
      prenom: string
      email_tuteur: string | null
      nom_tuteur: string | null
      prenom_tuteur: string | null
      telephone_tuteur: string | null
      classe_nom: string | null
      cle_fratrie: string
    }>(
      `SELECT e.id, e.nom, e.prenom, e.email_tuteur, e.nom_tuteur, e.prenom_tuteur,
              e.telephone_tuteur, c.nom as classe_nom,
              LOWER(TRIM(COALESCE(e.nom_tuteur, ''))) || '|' ||
              LOWER(TRIM(COALESCE(e.prenom_tuteur, ''))) || '|' ||
              regexp_replace(COALESCE(e.telephone_tuteur, ''), '\\D', '', 'g') as cle_fratrie
       FROM eleves e
       LEFT JOIN classes c ON c.id = e.classe_id
       WHERE e.actif = true
         AND e.organisation_id = $1
         AND NOT EXISTS (
           SELECT 1 FROM parent_eleves pe
           WHERE pe.eleve_id = e.id AND pe.actif = true
         )
       ORDER BY e.nom ASC, e.prenom ASC`,
      [await requireOrganisationId()]
    )

    return { success: true, eleves }
  } catch (error: any) {
    logger.error('[getElevesSansCompteParent] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Récupère tous les comptes de l'organisation (parent, admin, professeur)
 * pouvant recevoir le rattachement d'un élève
 */
export async function getComptesRattachables(): Promise<{
  success: boolean
  comptes?: { id: string; email: string; roles: string[]; actif: boolean; nombre_enfants: number }[]
  error?: string
}> {
  try {
    const role = await getCurrentUserRole()
    if (role !== 'admin') {
      return { success: false, error: 'Permission refusée' }
    }

    const comptes = await query<{
      id: string
      email: string | null
      roles: string[] | null
      actif: boolean
      nombre_enfants: number
    }>(
      `SELECT pa.id, u.email, pa.roles, pa.actif,
              COALESCE((
                SELECT COUNT(*)::int FROM parent_eleves pe
                WHERE pe.parent_account_id = pa.id AND pe.actif = true
              ), 0) as nombre_enfants
       FROM professeur_accounts pa
       LEFT JOIN users u ON u.id = pa.user_id
       WHERE pa.organisation_id = $1
          OR EXISTS (
            SELECT 1 FROM parent_eleves pe2
            JOIN eleves e ON e.id = pe2.eleve_id
            WHERE pe2.parent_account_id = pa.id AND e.organisation_id = $1
          )
       ORDER BY u.email ASC`,
      [await requireOrganisationId()]
    )

    return {
      success: true,
      comptes: comptes.map(c => ({
        id: c.id,
        email: c.email || 'Email non disponible',
        roles: c.roles || [],
        actif: c.actif,
        nombre_enfants: c.nombre_enfants,
      })),
    }
  } catch (error: any) {
    logger.error('[getComptesRattachables] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Renseigne l'email du tuteur d'une fratrie et cree ou lie le compte parent correspondant
 * a chacun de ses enfants (un seul compte pour toute la fratrie)
 */
export async function lierFratrieParEmailTuteur(
  eleveIds: string[],
  email: string,
  nomTuteur: string,
  prenomTuteur: string
): Promise<{ success: boolean; error?: string; message?: string }> {
  try {
    const role = await getCurrentUserRole()
    if (role !== 'admin') {
      return { success: false, error: 'Permission refusée' }
    }

    if (eleveIds.length === 0) {
      return { success: false, error: 'Aucun élève sélectionné' }
    }

    const emailNormalise = email.toLowerCase().trim()
    if (!emailNormalise.includes('@')) {
      return { success: false, error: 'Adresse email invalide' }
    }

    const orgId = await requireOrganisationId()

    // Cloisonnement : tous les eleves doivent appartenir a l'organisation courante
    const elevesAutorises = await query<{ id: string }>(
      'SELECT id FROM eleves WHERE id = ANY($1::uuid[]) AND organisation_id = $2',
      [eleveIds, orgId]
    )

    if (elevesAutorises.length !== eleveIds.length) {
      return { success: false, error: 'Un ou plusieurs élèves n\'appartiennent pas à cette organisation' }
    }

    await execute(
      `UPDATE eleves SET email_tuteur = $1, nom_tuteur = $2, prenom_tuteur = $3 WHERE id = ANY($4::uuid[])`,
      [emailNormalise, nomTuteur.trim(), prenomTuteur.trim(), eleveIds]
    )

    const { createOrLinkParentAccountNew } = await import('@/lib/helpers/parent-linking')

    let compteCree = false

    for (const eleveId of eleveIds) {
      const result = await createOrLinkParentAccountNew(
        emailNormalise,
        orgId,
        { nom: nomTuteur.trim(), prenom: prenomTuteur.trim() },
        eleveId
      )

      if (!result.success) {
        return { success: false, error: result.error || 'Erreur lors de la création du compte parent' }
      }

      compteCree = compteCree || result.isNewAccount === true
    }

    revalidatePath('/admin/parametres')
    revalidatePath('/admin/eleves')

    const enfants = `${eleveIds.length} enfant(s)`

    return {
      success: true,
      message: compteCree
        ? `Compte parent créé et lié à ${enfants}. Les identifiants ont été envoyés à ${emailNormalise}.`
        : `Compte parent existant lié à ${enfants}.`,
    }
  } catch (error: any) {
    logger.error('[lierFratrieParEmailTuteur] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Récupère tous les comptes parents avec leurs informations
 */
export async function getAllParents(): Promise<{
  success: boolean
  parents?: any[]
  error?: string
}> {
  try {
    // Récupérer tous les comptes avec role 'parent' + email depuis users
    const accounts = await query<{
      id: string
      user_id: string
      role: string
      actif: boolean
      created_at: string
      updated_at: string
      accepte_prise_en_charge: boolean
      email: string
      nombre_enfants: number
    }>(
      `SELECT pa.id,
              pa.user_id,
              pa.role,
              pa.actif,
              pa.created_at,
              pa.updated_at,
              pa.accepte_prise_en_charge,
              u.email,
              COALESCE((
                SELECT COUNT(*)::int
                FROM parent_eleves pe
                WHERE pe.parent_account_id = pa.id
                AND pe.actif = true
              ), 0) as nombre_enfants
       FROM professeur_accounts pa
       LEFT JOIN users u ON u.id = pa.user_id
       WHERE pa.roles @> ARRAY['parent']::text[]
       AND (
         pa.organisation_id = $1
         OR EXISTS (
           SELECT 1 FROM parent_eleves pe2
           JOIN eleves e ON e.id = pe2.eleve_id
           WHERE pe2.parent_account_id = pa.id AND e.organisation_id = $1
         )
       )
       ORDER BY pa.created_at DESC`,
      [await requireOrganisationId()]
    )

    const parentsWithDetails = accounts.map((acc) => ({
      ...acc,
      email: acc.email || 'Email non disponible',
    }))

    return { success: true, parents: parentsWithDetails }
  } catch (error: any) {
    logger.error('[getAllParents] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Récupère les détails d'un compte parent spécifique
 */
export async function getParentDetails(parentAccountId: string): Promise<{
  success: boolean
  parent?: any
  error?: string
}> {
  try {
    // Récupérer le compte + email
    const account = await queryOne<{
      id: string
      user_id: string
      role: string
      roles: string[]
      actif: boolean
      created_at: string
      updated_at: string
      accepte_prise_en_charge: boolean
      email: string
    }>(
      `SELECT pa.*,
              u.email
       FROM professeur_accounts pa
       LEFT JOIN users u ON u.id = pa.user_id
       WHERE pa.id = $1`,
      [parentAccountId]
    )

    if (!account) {
      return { success: false, error: 'Compte parent introuvable' }
    }

    // Récupérer les enfants affectés
    const enfants = await query<{
      id: string
      eleve_id: string
      relation: string
      contact_principal: boolean
      actif: boolean
      created_at: string
      eleve_nom: string
      eleve_prenom: string
      eleve_date_naissance: string
      eleve_classe_id: string
      eleve_actif: boolean
      nom_tuteur: string | null
      prenom_tuteur: string | null
      classe_id: string | null
      classe_nom: string | null
    }>(
      `SELECT pe.id,
              pe.eleve_id,
              pe.relation,
              pe.contact_principal,
              pe.actif,
              pe.created_at,
              e.nom as eleve_nom,
              e.prenom as eleve_prenom,
              e.date_naissance as eleve_date_naissance,
              e.classe_id as eleve_classe_id,
              e.actif as eleve_actif,
              e.nom_tuteur,
              e.prenom_tuteur,
              c.id as classe_id,
              c.nom as classe_nom
       FROM parent_eleves pe
       LEFT JOIN eleves e ON e.id = pe.eleve_id
       LEFT JOIN classes c ON c.id = e.classe_id
       WHERE pe.parent_account_id = $1
       ORDER BY pe.created_at DESC`,
      [parentAccountId]
    )

    // Formater les enfants pour reproduire la structure Supabase
    const enfantsFormates = enfants.map((e) => ({
      id: e.id,
      eleve_id: e.eleve_id,
      relation: e.relation,
      contact_principal: e.contact_principal,
      actif: e.actif,
      created_at: e.created_at,
      eleve: {
        id: e.eleve_id,
        nom: e.eleve_nom,
        prenom: e.eleve_prenom,
        date_naissance: e.eleve_date_naissance,
        classe_id: e.eleve_classe_id,
        actif: e.eleve_actif,
        nom_tuteur: e.nom_tuteur,
        prenom_tuteur: e.prenom_tuteur,
        classe: e.classe_id
          ? { id: e.classe_id, nom: e.classe_nom }
          : null,
      },
    }))

    const parentTuteur = enfants.find((e) => e.nom_tuteur || e.prenom_tuteur)
    const nomComplet = parentTuteur
      ? [parentTuteur.prenom_tuteur, parentTuteur.nom_tuteur].filter(Boolean).join(' ')
      : null

    return {
      success: true,
      parent: {
        ...account,
        email: account.email || 'Email non disponible',
        nom_complet: nomComplet,
        enfants: enfantsFormates,
      },
    }
  } catch (error: any) {
    logger.error('[getParentDetails] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Met à jour l'email d'un compte parent
 */
export async function updateParentEmail(
  parentAccountId: string,
  newEmail: string
): Promise<{
  success: boolean
  error?: string
  conflict?: { parentAccountId: string; email: string; nombreEnfants: number }
}> {
  try {
    // Vérifier que l'utilisateur est admin
    const account = await getCurrentAccount()
    if (!account) {
      return { success: false, error: 'Non authentifié' }
    }

    const role = await getCurrentUserRole()
    if (role !== 'admin') {
      return { success: false, error: 'Permission refusée' }
    }

    // Récupérer le compte parent
    const parentAccount = await queryOne<{ user_id: string; email: string }>(
      `SELECT pa.user_id, u.email
       FROM professeur_accounts pa
       LEFT JOIN users u ON u.id = pa.user_id
       WHERE pa.id = $1`,
      [parentAccountId]
    )

    if (!parentAccount) {
      return { success: false, error: 'Compte parent introuvable' }
    }

    const emailNormalise = newEmail.toLowerCase().trim()

    // Refuser si l'email est deja utilise par un autre compte
    const emailPris = await queryOne<{ id: string }>(
      'SELECT id FROM users WHERE LOWER(email) = $1 AND id != $2',
      [emailNormalise, parentAccount.user_id]
    )

    if (emailPris) {
      // Si l'email appartient a un autre compte parent, proposer la fusion
      const compteConflit = await queryOne<{ id: string; nombre_enfants: number }>(
        `SELECT pa.id,
                COALESCE((
                  SELECT COUNT(*)::int FROM parent_eleves pe
                  WHERE pe.parent_account_id = pa.id AND pe.actif = true
                ), 0) as nombre_enfants
         FROM professeur_accounts pa
         WHERE pa.user_id = $1 AND pa.roles @> ARRAY['parent']::text[]`,
        [emailPris.id]
      )

      if (!compteConflit) {
        return { success: false, error: 'Cet email est déjà utilisé par un autre compte' }
      }

      return {
        success: false,
        error: 'Cet email est déjà utilisé par un autre compte parent',
        conflict: {
          parentAccountId: compteConflit.id,
          email: emailNormalise,
          nombreEnfants: compteConflit.nombre_enfants,
        },
      }
    }

    // Mettre à jour l'email dans la table users
    await execute(
      `UPDATE users SET email = $1, updated_at = NOW() WHERE id = $2`,
      [emailNormalise, parentAccount.user_id]
    )

    // Synchroniser email_tuteur des enfants liés (evite la desynchro qui casse les liens parent-eleve)
    await execute(
      `UPDATE eleves SET email_tuteur = $1
       WHERE id IN (
         SELECT eleve_id FROM parent_eleves WHERE parent_account_id = $2 AND actif = true
       )
       AND LOWER(COALESCE(email_tuteur, '')) = LOWER($3)`,
      [emailNormalise, parentAccountId, parentAccount.email || '']
    )

    // Mettre à jour updated_at dans professeur_accounts
    await execute(
      `UPDATE professeur_accounts SET updated_at = NOW() WHERE id = $1`,
      [parentAccountId]
    )

    const parentName = await getParentDisplayName(parentAccountId)
    const emailResult = await sendEmail({
      to: emailNormalise,
      subject: 'Votre adresse email de connexion a été modifiée',
      html: `
        <p>Assalamou alaykoum ${parentName},</p>
        <p>Votre adresse email de connexion a été modifiée.</p>
        <p>Votre nouvelle adresse de connexion est : <strong>${emailNormalise}</strong></p>
        <p>Si vous n'êtes pas à l'origine de cette demande, contactez l'administration.</p>
      `,
    })

    if (!emailResult.success) {
      logger.error('[updateParentEmail] Email non envoyé:', emailResult.error)
    }

    revalidatePath('/admin/parents')
    revalidatePath(`/admin/parents/${parentAccountId}`)

    return { success: true }
  } catch (error: any) {
    logger.error('[updateParentEmail] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Fusionne deux comptes parents : les enfants et l'historique du compte source
 * sont transferes vers le compte cible, puis le compte source est supprime.
 */
export async function mergeParentAccounts(
  sourceAccountId: string,
  targetAccountId: string
): Promise<{ success: boolean; error?: string; enfantsTransferes?: number }> {
  try {
    const account = await getCurrentAccount()
    if (!account) {
      return { success: false, error: 'Non authentifié' }
    }

    const role = await getCurrentUserRole()
    if (role !== 'admin') {
      return { success: false, error: 'Permission refusée' }
    }

    if (sourceAccountId === targetAccountId) {
      return { success: false, error: 'Impossible de fusionner un compte avec lui-même' }
    }

    const comptes = await query<{
      id: string
      user_id: string
      email: string | null
      roles: string[] | null
    }>(
      `SELECT pa.id, pa.user_id, u.email, pa.roles
       FROM professeur_accounts pa
       LEFT JOIN users u ON u.id = pa.user_id
       WHERE pa.id = ANY($1::uuid[])`,
      [[sourceAccountId, targetAccountId]]
    )

    const source = comptes.find((c) => c.id === sourceAccountId)
    const cible = comptes.find((c) => c.id === targetAccountId)

    if (!source || !cible) {
      return { success: false, error: 'Compte parent introuvable' }
    }

    const rolesSource = source.roles || []
    const rolesCible = cible.roles || []

    if (!rolesSource.includes('parent') || !rolesCible.includes('parent')) {
      return { success: false, error: 'Les deux comptes doivent être des comptes parents' }
    }

    if (rolesSource.some((r) => r !== 'parent')) {
      return {
        success: false,
        error: 'Le compte à fusionner a aussi un rôle professeur ou admin, fusion impossible',
      }
    }

    if (!cible.email) {
      return { success: false, error: 'Le compte cible n\'a pas d\'email' }
    }

    const emailCible = cible.email

    const enfants = await query<{ nom: string; prenom: string }>(
      `SELECT e.nom, e.prenom
       FROM parent_eleves pe
       JOIN eleves e ON e.id = pe.eleve_id
       WHERE pe.parent_account_id = $1 AND pe.actif = true`,
      [sourceAccountId]
    )

    const enfantsTransferes = await transaction(async (client) => {
      // Supprimer les prises en charge du source qui violeraient l'unicite chez la cible
      await client.query(
        `DELETE FROM prises_en_charge p
         WHERE p.parent_responsable_id = $1
           AND EXISTS (
             SELECT 1 FROM prises_en_charge t
             WHERE t.parent_responsable_id = $2
               AND t.eleve_id = p.eleve_id
               AND t.actif IS NOT DISTINCT FROM p.actif
           )`,
        [sourceAccountId, targetAccountId]
      )

      // Repointer les prises en charge vers la liaison equivalente du compte cible
      await client.query(
        `UPDATE prises_en_charge p
         SET parent_eleve_id = t.id
         FROM parent_eleves s
         JOIN parent_eleves t ON t.eleve_id = s.eleve_id AND t.parent_account_id = $2
         WHERE s.parent_account_id = $1 AND p.parent_eleve_id = s.id`,
        [sourceAccountId, targetAccountId]
      )

      // Supprimer les liaisons en double (contrainte unique parent_account_id + eleve_id)
      await client.query(
        `DELETE FROM parent_eleves s
         WHERE s.parent_account_id = $1
           AND EXISTS (
             SELECT 1 FROM parent_eleves t
             WHERE t.parent_account_id = $2 AND t.eleve_id = s.eleve_id
           )`,
        [sourceAccountId, targetAccountId]
      )

      const liaisons = await client.query(
        `UPDATE parent_eleves SET parent_account_id = $2 WHERE parent_account_id = $1`,
        [sourceAccountId, targetAccountId]
      )

      await client.query(
        `UPDATE prises_en_charge SET parent_responsable_id = $2 WHERE parent_responsable_id = $1`,
        [sourceAccountId, targetAccountId]
      )

      await client.query(
        `UPDATE absences_prevues SET parent_account_id = $2 WHERE parent_account_id = $1`,
        [sourceAccountId, targetAccountId]
      )
      await client.query(
        `UPDATE absences_prevues SET valideur_id = $2 WHERE valideur_id = $1`,
        [sourceAccountId, targetAccountId]
      )
      await client.query(
        `UPDATE justifications SET parent_account_id = $2 WHERE parent_account_id = $1`,
        [sourceAccountId, targetAccountId]
      )
      await client.query(
        `UPDATE justifications SET valideur_id = $2 WHERE valideur_id = $1`,
        [sourceAccountId, targetAccountId]
      )
      await client.query(
        `UPDATE messages SET expediteur_account_id = $2 WHERE expediteur_account_id = $1`,
        [sourceAccountId, targetAccountId]
      )
      await client.query(
        `UPDATE messages SET destinataire_account_id = $2 WHERE destinataire_account_id = $1`,
        [sourceAccountId, targetAccountId]
      )

      // Aligner l'email tuteur de tous les enfants du compte cible
      await client.query(
        `UPDATE eleves SET email_tuteur = $1
         WHERE id IN (
           SELECT eleve_id FROM parent_eleves WHERE parent_account_id = $2 AND actif = true
         )`,
        [emailCible, targetAccountId]
      )

      // Purger les abonnements push et l'historique de notifications du compte supprime
      await client.query(`DELETE FROM notification_subscriptions WHERE user_id = $1`, [
        source.user_id,
      ])
      await client.query(`DELETE FROM notifications_envoyees WHERE user_id = $1`, [
        source.user_id,
      ])

      await client.query(`DELETE FROM professeur_accounts WHERE id = $1`, [sourceAccountId])
      await client.query(`DELETE FROM users WHERE id = $1`, [source.user_id])

      return liaisons.rowCount || 0
    })

    const parentName = await getParentDisplayName(targetAccountId)
    const listeEnfants = enfants.map((e) => `${e.prenom} ${e.nom}`).join(', ')

    const emailResult = await sendEmail({
      to: emailCible,
      subject: 'Vos comptes ont été regroupés',
      html: `
        <p>Assalamou alaykoum ${parentName},</p>
        <p>Vos deux comptes ont été regroupés en un seul.</p>
        <p>Vous vous connectez désormais uniquement avec <strong>${emailCible}</strong> et votre mot de passe habituel.</p>
        ${listeEnfants ? `<p>Enfants rattachés à ce compte : ${listeEnfants}.</p>` : ''}
        <p>Si vous n'êtes pas à l'origine de cette demande, contactez l'administration.</p>
      `,
    })

    if (!emailResult.success) {
      logger.error('[mergeParentAccounts] Email non envoyé:', emailResult.error)
    }

    revalidatePath('/admin/parents')
    revalidatePath(`/admin/parents/${targetAccountId}`)

    return { success: true, enfantsTransferes }
  } catch (error: any) {
    logger.error('[mergeParentAccounts] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Réinitialise le mot de passe d'un compte parent
 */
export async function resetParentPassword(
  parentAccountId: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  try {
    // Vérifier que l'utilisateur est admin
    const account = await getCurrentAccount()
    if (!account) {
      return { success: false, error: 'Non authentifié' }
    }

    const role = await getCurrentUserRole()
    if (role !== 'admin') {
      return { success: false, error: 'Permission refusée' }
    }

    // Récupérer le compte parent
    const parentAccount = await queryOne<{ user_id: string; email: string }>(
      `SELECT pa.user_id, u.email
       FROM professeur_accounts pa
       LEFT JOIN users u ON u.id = pa.user_id
       WHERE pa.id = $1`,
      [parentAccountId]
    )

    if (!parentAccount) {
      return { success: false, error: 'Compte parent introuvable' }
    }

    // Hasher le nouveau mot de passe
    const hashedPassword = await hashPassword(newPassword)

    // Mettre à jour le mot de passe dans la table users
    await execute(
      `UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2`,
      [hashedPassword, parentAccount.user_id]
    )

    if (parentAccount.email) {
      const parentName = await getParentDisplayName(parentAccountId)
      const emailResult = await sendParentCredentials(parentAccount.email, newPassword, parentName)

      if (!emailResult.success) {
        logger.error('[resetParentPassword] Email non envoyé:', emailResult.error)
      }
    }

    revalidatePath('/admin/parents')
    revalidatePath(`/admin/parents/${parentAccountId}`)

    return { success: true }
  } catch (error: any) {
    logger.error('[resetParentPassword] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Ajoute un élève à un compte parent
 */
export async function addEnfantToParent(
  parentAccountId: string,
  eleveId: string,
  relation: string,
  contactPrincipal: boolean = false
): Promise<{ success: boolean; error?: string }> {
  try {
    const role = await getCurrentUserRole()
    if (role !== 'admin') {
      return { success: false, error: 'Permission refusée' }
    }

    // Cloisonnement organisation : l'eleve et le compte parent doivent appartenir a l'organisation courante
    const orgId = await requireOrganisationId()

    const eleve = await queryOne<{ organisation_id: string | null }>(
      'SELECT organisation_id FROM eleves WHERE id = $1',
      [eleveId]
    )

    if (!eleve || eleve.organisation_id !== orgId) {
      return { success: false, error: 'Élève introuvable dans cette organisation' }
    }

    const compteCible = await queryOne<{ id: string; roles: string[] | null }>(
      `SELECT pa.id, pa.roles FROM professeur_accounts pa
       WHERE pa.id = $1
         AND (
           pa.organisation_id = $2
           OR EXISTS (
             SELECT 1 FROM parent_eleves pe
             JOIN eleves e ON e.id = pe.eleve_id
             WHERE pe.parent_account_id = pa.id AND e.organisation_id = $2
           )
         )`,
      [parentAccountId, orgId]
    )

    if (!compteCible) {
      return { success: false, error: 'Compte introuvable dans cette organisation' }
    }

    // Sans le role parent, le compte ne verrait pas l'enfant rattache
    if (!(compteCible.roles || []).includes('parent')) {
      await execute(
        `UPDATE professeur_accounts
         SET roles = array_append(COALESCE(roles, ARRAY[]::text[]), 'parent'), updated_at = NOW()
         WHERE id = $1`,
        [parentAccountId]
      )
    }

    // Une ligne peut exister mais etre desactivee : la reactiver au lieu d'inserer un doublon
    const existing = await queryOne<{ id: string; actif: boolean }>(
      `SELECT id, actif FROM parent_eleves
       WHERE parent_account_id = $1 AND eleve_id = $2`,
      [parentAccountId, eleveId]
    )

    if (existing?.actif) {
      return { success: false, error: 'Cet élève est déjà affecté à ce parent' }
    }

    if (existing) {
      await execute(
        `UPDATE parent_eleves
         SET actif = true, relation = $1, contact_principal = $2, updated_at = NOW()
         WHERE id = $3`,
        [relation, contactPrincipal, existing.id]
      )
    } else {
      await execute(
        `INSERT INTO parent_eleves (parent_account_id, eleve_id, relation, contact_principal, actif)
         VALUES ($1, $2, $3, $4, true)`,
        [parentAccountId, eleveId, relation, contactPrincipal]
      )
    }

    revalidatePath('/admin/parents')
    revalidatePath(`/admin/parents/${parentAccountId}`)

    return { success: true }
  } catch (error: any) {
    logger.error('[addEnfantToParent] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Rattache une fratrie a plusieurs comptes en une fois : comptes selectionnes dans la
 * liste et/ou emails saisis librement (compte cree s'il n'existe pas).
 */
export async function rattacherFratrie(params: {
  eleveIds: string[]
  comptesIds: string[]
  emails: string[]
  relation: string
  nomTuteur: string
  prenomTuteur: string
}): Promise<{ success: boolean; error?: string; message?: string }> {
  try {
    const role = await getCurrentUserRole()
    if (role !== 'admin') {
      return { success: false, error: 'Permission refusée' }
    }

    const { eleveIds, comptesIds, relation, nomTuteur, prenomTuteur } = params

    if (eleveIds.length === 0) {
      return { success: false, error: 'Aucun élève sélectionné' }
    }

    const emails = [...new Set(params.emails.map(e => e.toLowerCase().trim()).filter(Boolean))]

    if (comptesIds.length === 0 && emails.length === 0) {
      return { success: false, error: 'Sélectionnez un compte ou saisissez un email' }
    }

    const emailInvalide = emails.find(e => !e.includes('@'))
    if (emailInvalide) {
      return { success: false, error: `Adresse email invalide : ${emailInvalide}` }
    }

    const orgId = await requireOrganisationId()

    // Cloisonnement : les eleves rattaches doivent appartenir a l'organisation courante
    const elevesAutorises = await query<{ id: string }>(
      'SELECT id FROM eleves WHERE id = ANY($1::uuid[]) AND organisation_id = $2',
      [eleveIds, orgId]
    )

    if (elevesAutorises.length !== eleveIds.length) {
      return { success: false, error: 'Un ou plusieurs élèves n\'appartiennent pas à cette organisation' }
    }

    let rattaches = 0
    let crees = 0

    // 1. Comptes choisis dans la liste
    for (const compteId of comptesIds) {
      for (const eleveId of eleveIds) {
        const result = await addEnfantToParent(compteId, eleveId, relation, false)

        if (!result.success) {
          return {
            success: false,
            error: rattaches > 0
              ? `${rattaches} compte(s) rattaché(s), puis échec : ${result.error}`
              : result.error,
          }
        }
      }
      rattaches++
    }

    // 2. Emails saisis : createOrLinkParentAccountNew cree le compte s'il n'existe pas,
    // ajoute le role parent a un compte existant et reactive un lien desactive
    const { createOrLinkParentAccountNew } = await import('@/lib/helpers/parent-linking')

    for (const email of emails) {
      let accountId: string | undefined
      let nouveau = false

      for (const eleveId of eleveIds) {
        const result = await createOrLinkParentAccountNew(
          email,
          orgId,
          { nom: nomTuteur.trim(), prenom: prenomTuteur.trim() },
          eleveId
        )

        if (!result.success) {
          return {
            success: false,
            error: `${rattaches} compte(s) traité(s), puis échec sur ${email} : ${result.error}`,
          }
        }

        accountId = result.accountId
        nouveau = nouveau || result.isNewAccount === true
      }

      if (accountId) {
        await execute(
          `UPDATE parent_eleves SET relation = $1, updated_at = NOW()
           WHERE parent_account_id = $2 AND eleve_id = ANY($3::uuid[])`,
          [relation, accountId, eleveIds]
        )
      }

      rattaches++
      if (nouveau) crees++
    }

    revalidatePath('/admin/parametres')
    revalidatePath('/admin/parents')

    const detail = crees > 0 ? ` dont ${crees} créé(s), identifiants envoyés par email` : ''

    return {
      success: true,
      message: `${rattaches} compte(s) rattaché(s) à ${eleveIds.length} enfant(s)${detail}.`,
    }
  } catch (error: any) {
    logger.error('[rattacherFratrie] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Retire un élève d'un compte parent (désactive la relation)
 */
export async function removeEnfantFromParent(
  relationId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const role = await getCurrentUserRole()
    if (role !== 'admin') {
      return { success: false, error: 'Permission refusée' }
    }

    // Désactiver la relation au lieu de la supprimer
    await execute(
      `UPDATE parent_eleves SET actif = false WHERE id = $1`,
      [relationId]
    )

    revalidatePath('/admin/parents')

    return { success: true }
  } catch (error: any) {
    logger.error('[removeEnfantFromParent] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Met à jour les informations d'une relation parent-élève
 */
export async function updateParentEleveRelation(
  relationId: string,
  data: {
    relation?: string
    contact_principal?: boolean
  }
): Promise<{ success: boolean; error?: string }> {
  try {
    const role = await getCurrentUserRole()
    if (role !== 'admin') {
      return { success: false, error: 'Permission refusée' }
    }

    const setClauses: string[] = []
    const params: any[] = []
    let paramIndex = 1

    if (data.relation !== undefined) {
      setClauses.push(`relation = $${paramIndex++}`)
      params.push(data.relation)
    }
    if (data.contact_principal !== undefined) {
      setClauses.push(`contact_principal = $${paramIndex++}`)
      params.push(data.contact_principal)
    }

    if (setClauses.length === 0) {
      return { success: false, error: 'Aucune modification fournie' }
    }

    params.push(relationId)

    await execute(
      `UPDATE parent_eleves SET ${setClauses.join(', ')} WHERE id = $${paramIndex}`,
      params
    )

    revalidatePath('/admin/parents')

    return { success: true }
  } catch (error: any) {
    logger.error('[updateParentEleveRelation] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Toggle le statut actif d'un compte parent
 */
export async function toggleParentStatus(
  parentAccountId: string
): Promise<{ success: boolean; newStatus?: boolean; error?: string }> {
  try {
    // Récupérer le statut actuel
    const account = await queryOne<{ actif: boolean }>(
      `SELECT actif FROM professeur_accounts WHERE id = $1`,
      [parentAccountId]
    )

    if (!account) {
      return { success: false, error: 'Compte parent introuvable' }
    }

    const newStatus = !account.actif

    // Mettre à jour le statut
    await execute(
      `UPDATE professeur_accounts SET actif = $1, updated_at = NOW() WHERE id = $2`,
      [newStatus, parentAccountId]
    )

    revalidatePath('/admin/parents')
    revalidatePath(`/admin/parents/${parentAccountId}`)

    return { success: true, newStatus }
  } catch (error: any) {
    logger.error('[toggleParentStatus] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Autres comptes parents lies aux enfants actifs de ce compte, et infos tuteur de la fiche eleve
 */
export async function getFamilleParent(parentAccountId: string): Promise<{
  success: boolean
  parentsLies?: {
    id: string
    parent_account_id: string
    email: string | null
    eleve_id: string
    eleve_nom: string
    eleve_prenom: string
    relation: string | null
    contact_principal: boolean | null
  }[]
  tuteur?: {
    nom_tuteur: string | null
    prenom_tuteur: string | null
    telephone_tuteur: string | null
    telephone_tuteur_2: string | null
    email_tuteur: string | null
  } | null
  error?: string
}> {
  try {
    const role = await getCurrentUserRole()
    if (role !== 'admin') {
      return { success: false, error: 'Permission refusée' }
    }

    const orgId = await requireOrganisationId()

    const parentsLies = await query<{
      id: string
      parent_account_id: string
      email: string | null
      eleve_id: string
      eleve_nom: string
      eleve_prenom: string
      relation: string | null
      contact_principal: boolean | null
    }>(
      `SELECT pe2.id, pe2.parent_account_id, u.email, e.id as eleve_id,
              e.nom as eleve_nom, e.prenom as eleve_prenom,
              pe2.relation, pe2.contact_principal
       FROM parent_eleves pe
       JOIN parent_eleves pe2 ON pe2.eleve_id = pe.eleve_id
         AND pe2.parent_account_id <> pe.parent_account_id
         AND pe2.actif = true
       JOIN eleves e ON e.id = pe.eleve_id AND e.organisation_id = $2
       JOIN professeur_accounts pa ON pa.id = pe2.parent_account_id
       LEFT JOIN users u ON u.id = pa.user_id
       WHERE pe.parent_account_id = $1 AND pe.actif = true
       ORDER BY u.email, e.prenom`,
      [parentAccountId, orgId]
    )

    const tuteur = await queryOne<{
      nom_tuteur: string | null
      prenom_tuteur: string | null
      telephone_tuteur: string | null
      telephone_tuteur_2: string | null
      email_tuteur: string | null
    }>(
      `SELECT e.nom_tuteur, e.prenom_tuteur, e.telephone_tuteur, e.telephone_tuteur_2, e.email_tuteur
       FROM parent_eleves pe
       JOIN eleves e ON e.id = pe.eleve_id AND e.organisation_id = $2
       WHERE pe.parent_account_id = $1 AND pe.actif = true
       ORDER BY pe.created_at
       LIMIT 1`,
      [parentAccountId, orgId]
    )

    return { success: true, parentsLies, tuteur }
  } catch (error: any) {
    logger.error('[getFamilleParent] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Detache un autre parent des enfants de ce compte (desactive les liens)
 */
export async function detacherParent(
  parentAccountId: string,
  autreParentId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const role = await getCurrentUserRole()
    if (role !== 'admin') {
      return { success: false, error: 'Permission refusée' }
    }

    const orgId = await requireOrganisationId()

    await execute(
      `UPDATE parent_eleves SET actif = false, updated_at = NOW()
       WHERE parent_account_id = $2
         AND eleve_id IN (
           SELECT pe.eleve_id FROM parent_eleves pe
           JOIN eleves e ON e.id = pe.eleve_id AND e.organisation_id = $3
           WHERE pe.parent_account_id = $1 AND pe.actif = true
         )`,
      [parentAccountId, autreParentId, orgId]
    )

    revalidatePath('/admin/parents')
    revalidatePath('/admin/parametres/comptes')

    return { success: true }
  } catch (error: any) {
    logger.error('[detacherParent] Erreur:', error)
    return { success: false, error: error.message }
  }
}

/**
 * Met a jour les infos tuteur (fiche eleve) des enfants selectionnes
 */
export async function updateTuteurEnfants(
  eleveIds: string[],
  data: {
    nom_tuteur: string
    prenom_tuteur: string
    telephone_tuteur: string
    telephone_tuteur_2: string
    email_tuteur: string
  }
): Promise<{ success: boolean; error?: string }> {
  try {
    const role = await getCurrentUserRole()
    if (role !== 'admin') {
      return { success: false, error: 'Permission refusée' }
    }

    if (eleveIds.length === 0) {
      return { success: false, error: 'Aucun élève sélectionné' }
    }

    const orgId = await requireOrganisationId()

    const email = data.email_tuteur.toLowerCase().trim()
    if (email && !email.includes('@')) {
      return { success: false, error: 'Adresse email invalide' }
    }

    await execute(
      `UPDATE eleves
       SET nom_tuteur = $1, prenom_tuteur = $2, telephone_tuteur = $3,
           telephone_tuteur_2 = $4, email_tuteur = $5, updated_at = NOW()
       WHERE id = ANY($6::uuid[]) AND organisation_id = $7`,
      [
        data.nom_tuteur.trim(),
        data.prenom_tuteur.trim(),
        data.telephone_tuteur.trim(),
        data.telephone_tuteur_2.trim() || null,
        email || null,
        eleveIds,
        orgId,
      ]
    )

    revalidatePath('/admin/eleves')
    revalidatePath('/admin/parametres/comptes')

    return { success: true }
  } catch (error: any) {
    logger.error('[updateTuteurEnfants] Erreur:', error)
    return { success: false, error: error.message }
  }
}
