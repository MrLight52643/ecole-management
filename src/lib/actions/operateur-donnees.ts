'use server'

import { query, queryOne, execute } from '@/lib/db'
import { requireOperateur } from '@/lib/auth/actions'

type EntityType = 'eleves' | 'professeurs' | 'classes' | 'inscriptions' | 'presences' | 'parent_eleves'

// Mapping entite -> table reelle + colonnes
const ENTITY_CONFIGS: Record<EntityType, { table: string; columns: string; orderBy: string; searchable: boolean }> = {
  eleves: {
    table: 'eleves',
    columns: 'id, nom, prenom, date_naissance, actif, created_at',
    orderBy: 'created_at DESC',
    searchable: true,
  },
  professeurs: {
    table: 'professeurs',
    columns: 'id, nom, prenom, email, telephone, actif, created_at',
    orderBy: 'created_at DESC',
    searchable: true,
  },
  classes: {
    table: 'classes',
    columns: 'id, nom, niveau, capacite_max, actif, created_at',
    orderBy: 'nom ASC',
    searchable: false,
  },
  inscriptions: {
    table: 'inscriptions',
    columns: 'id, nom, prenom, statut, created_at',
    orderBy: 'created_at DESC',
    searchable: true,
  },
  presences: {
    table: 'presences',
    columns: 'id, eleve_id, classe_id, date, statut, justifie, created_at',
    orderBy: 'date DESC',
    searchable: false,
  },
  parent_eleves: {
    table: 'parent_eleves',
    columns: 'id, parent_account_id, eleve_id, relation, actif, created_at',
    orderBy: 'created_at DESC',
    searchable: false,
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

  if (search && config.searchable) {
    whereClause = `WHERE LOWER(nom) LIKE $1 OR LOWER(prenom) LIKE $1`
    params.push(`%${search.toLowerCase()}%`)
  }

  const countResult = await queryOne<{ count: string }>(
    `SELECT COUNT(*) as count FROM ${config.table} ${whereClause}`,
    params
  )

  const limitParam = params.length + 1
  const offsetParam = params.length + 2

  const rows = await query(
    `SELECT ${config.columns} FROM ${config.table} ${whereClause} ORDER BY ${config.orderBy} LIMIT $${limitParam} OFFSET $${offsetParam}`,
    [...params, limit, offset]
  )

  return {
    rows,
    total: parseInt(countResult?.count || '0'),
  }
}

export async function deleteEntity(entity: EntityType, id: string) {
  await requireOperateur()

  const config = ENTITY_CONFIGS[entity]
  if (!config) return { success: false, error: 'Entite invalide' }

  await execute(`DELETE FROM ${config.table} WHERE id = $1`, [id])
  return { success: true }
}

export async function getEntityDetail(entity: EntityType, id: string) {
  await requireOperateur()

  const config = ENTITY_CONFIGS[entity]
  if (!config) return null

  const row = await queryOne(`SELECT * FROM ${config.table} WHERE id = $1`, [id])
  return row
}

export async function getEntityCounts() {
  await requireOperateur()

  const entities: EntityType[] = ['eleves', 'professeurs', 'classes', 'inscriptions', 'parent_eleves']

  const counts: Record<string, number> = {}
  for (const entity of entities) {
    const config = ENTITY_CONFIGS[entity]
    const result = await queryOne<{ count: string }>(`SELECT COUNT(*) as count FROM ${config.table}`)
    counts[entity] = parseInt(result?.count || '0')
  }

  return counts
}
