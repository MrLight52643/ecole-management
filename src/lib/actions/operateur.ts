'use server'

import { query, queryOne, execute, transaction } from '@/lib/db'
import { requireOperateur } from '@/lib/auth/actions'
import bcrypt from 'bcryptjs'

// ============================================
// Dashboard stats
// ============================================

export async function getOperateurDashboardStats() {
  await requireOperateur()

  const [eleves, profs, admins, groupes, parents, inscriptions] = await Promise.all([
    queryOne<{ count: string }>('SELECT COUNT(*) as count FROM eleves WHERE actif = true'),
    queryOne<{ count: string }>('SELECT COUNT(*) as count FROM professeurs WHERE actif = true'),
    queryOne<{ count: string }>("SELECT COUNT(*) as count FROM professeur_accounts WHERE role = 'admin'"),
    queryOne<{ count: string }>('SELECT COUNT(*) as count FROM classes'),
    queryOne<{ count: string }>('SELECT COUNT(*) as count FROM parent_eleves'),
    queryOne<{ count: string }>("SELECT COUNT(*) as count FROM inscriptions WHERE statut = 'en_attente'"),
  ])

  return {
    eleves: parseInt(eleves?.count || '0'),
    profs: parseInt(profs?.count || '0'),
    admins: parseInt(admins?.count || '0'),
    groupes: parseInt(groupes?.count || '0'),
    parents: parseInt(parents?.count || '0'),
    inscriptionsEnAttente: parseInt(inscriptions?.count || '0'),
  }
}

export async function getRecentActions() {
  await requireOperateur()

  // Dernieres inscriptions
  const recentInscriptions = await query<{
    id: string
    nom: string
    prenom: string
    statut: string
    created_at: string
  }>(
    `SELECT id, nom, prenom, statut, created_at
     FROM inscriptions
     ORDER BY created_at DESC
     LIMIT 10`
  )

  return { recentInscriptions }
}

// ============================================
// Gestion des admins
// ============================================

export async function getAdminsList() {
  await requireOperateur()

  const admins = await query<{
    account_id: string
    user_id: string
    email: string
    role: string
    roles: string[] | null
    actif: boolean
    professeur_id: string | null
    prof_nom: string | null
    prof_prenom: string | null
    created_at: string
  }>(
    `SELECT
       pa.id as account_id,
       pa.user_id,
       u.email,
       pa.role,
       pa.roles,
       pa.actif,
       pa.professeur_id,
       p.nom as prof_nom,
       p.prenom as prof_prenom,
       pa.created_at
     FROM professeur_accounts pa
     JOIN users u ON u.id = pa.user_id
     LEFT JOIN professeurs p ON p.id = pa.professeur_id
     WHERE pa.role IN ('admin', 'admin_system')
     ORDER BY pa.created_at DESC`
  )

  return admins
}

export async function createAdmin(data: {
  email: string
  password: string
  nom: string
  prenom: string
}) {
  await requireOperateur()

  return await transaction(async (client) => {
    // Creer l'utilisateur
    const passwordHash = await bcrypt.hash(data.password, 12)
    const userResult = await client.query(
      `INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id`,
      [data.email.toLowerCase(), passwordHash]
    )
    const userId = userResult.rows[0].id

    // Creer le professeur
    const profResult = await client.query(
      `INSERT INTO professeurs (nom, prenom, email, actif) VALUES ($1, $2, $3, true) RETURNING id`,
      [data.nom, data.prenom, data.email.toLowerCase()]
    )
    const profId = profResult.rows[0].id

    // Creer le compte admin
    await client.query(
      `INSERT INTO professeur_accounts (user_id, professeur_id, role, roles, actif)
       VALUES ($1, $2, 'admin', ARRAY['admin'], true)`,
      [userId, profId]
    )

    return { success: true, userId }
  })
}

export async function updateAdmin(accountId: string, data: {
  email?: string
  actif?: boolean
  role?: string
}) {
  await requireOperateur()

  if (data.email !== undefined) {
    const account = await queryOne<{ user_id: string }>(
      'SELECT user_id FROM professeur_accounts WHERE id = $1',
      [accountId]
    )
    if (account) {
      await execute(
        'UPDATE users SET email = $1 WHERE id = $2',
        [data.email.toLowerCase(), account.user_id]
      )
    }
  }

  if (data.actif !== undefined) {
    await execute(
      'UPDATE professeur_accounts SET actif = $1 WHERE id = $2',
      [data.actif, accountId]
    )
  }

  if (data.role !== undefined) {
    await execute(
      'UPDATE professeur_accounts SET role = $1 WHERE id = $2',
      [data.role, accountId]
    )
  }

  return { success: true }
}

export async function deleteAdmin(accountId: string) {
  await requireOperateur()

  return await transaction(async (client) => {
    const account = await client.query(
      'SELECT user_id, professeur_id FROM professeur_accounts WHERE id = $1',
      [accountId]
    )

    if (account.rows.length === 0) {
      return { success: false, error: 'Compte non trouve' }
    }

    const { user_id, professeur_id } = account.rows[0]

    await client.query('DELETE FROM professeur_accounts WHERE id = $1', [accountId])
    if (professeur_id) {
      await client.query('DELETE FROM professeurs WHERE id = $1', [professeur_id])
    }
    await client.query('DELETE FROM users WHERE id = $1', [user_id])

    return { success: true }
  })
}

export async function resetAdminPassword(accountId: string, newPassword: string) {
  await requireOperateur()

  const account = await queryOne<{ user_id: string }>(
    'SELECT user_id FROM professeur_accounts WHERE id = $1',
    [accountId]
  )

  if (!account) {
    return { success: false, error: 'Compte non trouve' }
  }

  const passwordHash = await bcrypt.hash(newPassword, 12)
  await execute(
    'UPDATE users SET password_hash = $1 WHERE id = $2',
    [passwordHash, account.user_id]
  )

  return { success: true }
}
