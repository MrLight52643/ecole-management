'use server'

import { query, queryOne, execute } from '@/lib/db'
import { requireOperateur } from '@/lib/auth/actions'

type EntityType = 'eleves' | 'professeurs' | 'classes' | 'inscriptions' | 'presences' | 'parent_eleves'

// Mapping entite -> table reelle + colonnes
type FilterDef = {
  key: string
  label: string
  type: 'select' | 'boolean'
  column: string
  optionsQuery?: string
}

type EntityConfig = {
  table: string
  columns: string
  orderBy: string
  searchable: boolean
  filters: FilterDef[]
}

const ENTITY_CONFIGS: Record<EntityType, EntityConfig> = {
  eleves: {
    table: 'eleves',
    columns: 'id, nom, prenom, date_naissance, sexe, formule_inscription, classe_id, organisation_id, actif, created_at',
    orderBy: 'created_at DESC',
    searchable: true,
    filters: [
      { key: 'organisation_id', label: 'Organisation', type: 'select', column: 'organisation_id', optionsQuery: "SELECT id as value, nom as label FROM organisations ORDER BY nom" },
      { key: 'classe_id', label: 'Classe', type: 'select', column: 'classe_id', optionsQuery: "SELECT id as value, nom as label FROM classes WHERE actif = true ORDER BY nom" },
      { key: 'formule_inscription', label: 'Formule', type: 'select', column: 'formule_inscription', optionsQuery: "SELECT DISTINCT formule_inscription as value, formule_inscription as label FROM eleves WHERE formule_inscription IS NOT NULL ORDER BY formule_inscription" },
      { key: 'sexe', label: 'Sexe', type: 'select', column: 'sexe', optionsQuery: "SELECT 'M' as value, 'Garcon' as label UNION SELECT 'F', 'Fille'" },
      { key: 'actif', label: 'Actif', type: 'boolean', column: 'actif' },
    ],
  },
  professeurs: {
    table: 'professeurs',
    columns: 'id, nom, prenom, email, telephone, organisation_id, actif, created_at',
    orderBy: 'created_at DESC',
    searchable: true,
    filters: [
      { key: 'organisation_id', label: 'Organisation', type: 'select', column: 'organisation_id', optionsQuery: "SELECT id as value, nom as label FROM organisations ORDER BY nom" },
      { key: 'actif', label: 'Actif', type: 'boolean', column: 'actif' },
    ],
  },
  classes: {
    table: 'classes',
    columns: 'id, nom, niveau, capacite_max, organisation_id, actif, created_at',
    orderBy: 'nom ASC',
    searchable: false,
    filters: [
      { key: 'organisation_id', label: 'Organisation', type: 'select', column: 'organisation_id', optionsQuery: "SELECT id as value, nom as label FROM organisations ORDER BY nom" },
      { key: 'niveau', label: 'Niveau', type: 'select', column: 'niveau', optionsQuery: "SELECT DISTINCT niveau as value, niveau as label FROM classes WHERE niveau IS NOT NULL AND niveau != '' ORDER BY niveau" },
      { key: 'actif', label: 'Actif', type: 'boolean', column: 'actif' },
    ],
  },
  inscriptions: {
    table: 'inscriptions',
    columns: 'id, nom, prenom, sexe, formule_inscription, classe_id, organisation_id, statut, created_at',
    orderBy: 'created_at DESC',
    searchable: true,
    filters: [
      { key: 'organisation_id', label: 'Organisation', type: 'select', column: 'organisation_id', optionsQuery: "SELECT id as value, nom as label FROM organisations ORDER BY nom" },
      { key: 'statut', label: 'Statut', type: 'select', column: 'statut', optionsQuery: "SELECT DISTINCT statut as value, statut as label FROM inscriptions WHERE statut IS NOT NULL ORDER BY statut" },
      { key: 'classe_id', label: 'Classe', type: 'select', column: 'classe_id', optionsQuery: "SELECT id as value, nom as label FROM classes WHERE actif = true ORDER BY nom" },
      { key: 'formule_inscription', label: 'Formule', type: 'select', column: 'formule_inscription', optionsQuery: "SELECT DISTINCT formule_inscription as value, formule_inscription as label FROM inscriptions WHERE formule_inscription IS NOT NULL ORDER BY formule_inscription" },
      { key: 'sexe', label: 'Sexe', type: 'select', column: 'sexe', optionsQuery: "SELECT 'M' as value, 'Garcon' as label UNION SELECT 'F', 'Fille'" },
    ],
  },
  presences: {
    table: 'presences',
    columns: 'id, eleve_id, classe_id, organisation_id, date, statut, justifie, created_at',
    orderBy: 'date DESC',
    searchable: false,
    filters: [
      { key: 'organisation_id', label: 'Organisation', type: 'select', column: 'organisation_id', optionsQuery: "SELECT id as value, nom as label FROM organisations ORDER BY nom" },
    ],
  },
  parent_eleves: {
    table: 'parent_eleves',
    columns: 'id, parent_account_id, eleve_id, relation, organisation_id, actif, created_at',
    orderBy: 'created_at DESC',
    searchable: false,
    filters: [
      { key: 'organisation_id', label: 'Organisation', type: 'select', column: 'organisation_id', optionsQuery: "SELECT id as value, nom as label FROM organisations ORDER BY nom" },
      { key: 'actif', label: 'Actif', type: 'boolean', column: 'actif' },
    ],
  },
}

export async function getFilterOptions(entity: EntityType) {
  await requireOperateur()

  const config = ENTITY_CONFIGS[entity]
  if (!config) return {}

  const result: Record<string, { value: string; label: string }[]> = {}

  for (const filter of config.filters) {
    if (filter.type === 'boolean') {
      result[filter.key] = [
        { value: 'true', label: 'Oui' },
        { value: 'false', label: 'Non' },
      ]
    } else if (filter.optionsQuery) {
      const rows = await query<{ value: string; label: string }>(filter.optionsQuery)
      result[filter.key] = rows || []
    }
  }

  return result
}

export async function getFilterDefs(entity: EntityType) {
  const config = ENTITY_CONFIGS[entity]
  if (!config) return []
  return config.filters.map(f => ({ key: f.key, label: f.label, type: f.type }))
}

export async function getEntityList(
  entity: EntityType,
  page: number = 1,
  limit: number = 50,
  search?: string,
  filters?: Record<string, string>
) {
  await requireOperateur()

  const config = ENTITY_CONFIGS[entity]
  if (!config) return { rows: [], total: 0 }

  const offset = (page - 1) * limit

  const conditions: string[] = []
  const params: unknown[] = []

  if (search && config.searchable) {
    params.push(`%${search.toLowerCase()}%`)
    conditions.push(`(LOWER(nom) LIKE $${params.length} OR LOWER(prenom) LIKE $${params.length})`)
  }

  if (filters) {
    for (const filter of config.filters) {
      const val = filters[filter.key]
      if (val === undefined || val === '') continue

      if (filter.type === 'boolean') {
        params.push(val === 'true')
        conditions.push(`${filter.column} = $${params.length}`)
      } else {
        params.push(val)
        conditions.push(`${filter.column} = $${params.length}`)
      }
    }
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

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
