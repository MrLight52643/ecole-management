import { auth } from '@/lib/auth/auth'
import { query } from '@/lib/db'

/**
 * Recuperer l'ID du professeur connecte
 */
export async function getCurrentProfesseurId(): Promise<string | null> {
  const session = await auth()
  return session?.user?.professeurId || null
}

/**
 * Classes affectees au professeur connecte.
 *
 * Retourne null quand l'utilisateur est admin : aucune restriction par classe
 * ne s'applique, seul le cloisonnement par organisation compte.
 */
export async function getClasseIdsDuProfesseur(): Promise<string[] | null> {
  const session = await auth()
  const role = session?.user?.role

  if (role === 'admin' || role === 'admin_system') {
    return null
  }

  const professeurId = session?.user?.professeurId
  if (!professeurId) {
    return []
  }

  const affectations = await query<{ classe_id: string }>(
    `SELECT classe_id FROM affectations_profs_classes
     WHERE professeur_id = $1 AND actif = true AND date_fin IS NULL`,
    [professeurId]
  )

  return affectations.map((a) => a.classe_id)
}
