import { auth } from '@/lib/auth/auth'

/**
 * Recuperer l'ID du professeur connecte
 */
export async function getCurrentProfesseurId(): Promise<string | null> {
  const session = await auth()
  return session?.user?.professeurId || null
}
