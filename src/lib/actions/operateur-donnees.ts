'use server'

import { query, queryOne, execute } from '@/lib/db'
import { requireOperateur } from '@/lib/auth/actions'

type EntityType = 'eleves' | 'parents' | 'professeurs' | 'groupes' | 'inscriptions' | 'presences'

const ENTITY_CONFIGS: Record<EntityType, { columns: string; orderBy: string }> = {
  eleves: {
    columns: 'id, nom, prenom, date_naissance, actif, created_at',
    orderBy: 'created_at DESC',
  },
  parents: {
    columns: 'id, nom, prenom, email, telephone, created_at',
    orderBy: 'created_at DESC',
  },
  professeurs: {
    columns: 'id, nom, prenom, email, telephone, actif, created_at',
    orderBy: 'created_at DESC',
  },
  groupes: {
    columns: 'id, nom, niveau, capacite, created_at',
    orderBy: 'nom ASC',
  },
  inscriptions: {
    columns: 'id, nom, prenom, statut, created_at',
    orderBy: 'created_at DESC',
  },
  presences: {
    columns: 'id, eleve_id, date, statut, created_at',
    orderBy: 'date DESC',
  },
}

export async function getEntityList(
  entity: EntityType,
  page: number = 1,
  limit: number = 50,
  search?: string
) {
  await requireOperateur()

  const config = ENTITY_CONFIGS[entity]
  if (!config) return { rows: [], total: 0 }

  const offset = (page - 1) * limit

  let whereClause = ''
  const params: unknown[] = []

  if (search && ['eleves', 'parents', 'professeurs', 'inscriptions'].includes(entity)) {
    whereClause = `WHERE LOWER(nom) LIKE $1 OR LOWER(prenom) LIKE $1`
    params.push(`%${search.toLowerCase()}%`)
  }

  const countResult = await queryOne<{ count: string }>(
    `SELECT COUNT(*) as count FROM ${entity} ${whereClause}`,
    params
  )

  const limitParam = params.length + 1
  const offsetParam = params.length + 2

  const rows = await query(
    `SELECT ${config.columns} FROM ${entity} ${whereClause} ORDER BY ${config.orderBy} LIMIT $${limitParam} OFFSET $${offsetParam}`,
    [...params, limit, offset]
  )

  return {
    rows,
    total: parseInt(countResult?.count || '0'),
  }
}

export async function deleteEntity(entity: EntityType, id: string) {
  await requireOperateur()

  if (!ENTITY_CONFIGS[entity]) return { success: false, error: 'Entite invalide' }

  await execute(`DELETE FROM ${entity} WHERE id = $1`, [id])
  return { success: true }
}

export async function getEntityCounts() {
  await requireOperateur()

  const entities: EntityType[] = ['eleves', 'parents', 'professeurs', 'groupes', 'inscriptions']

  const counts: Record<string, number> = {}
  for (const entity of entities) {
    const result = await queryOne<{ count: string }>(`SELECT COUNT(*) as count FROM ${entity}`)
    counts[entity] = parseInt(result?.count || '0')
  }

  return counts
}
