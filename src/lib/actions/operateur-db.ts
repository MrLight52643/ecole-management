'use server'

import { query, queryOne, execute } from '@/lib/db'
import { requireOperateur } from '@/lib/auth/actions'

// ============================================
// Lister les tables
// ============================================

export async function getTablesList() {
  await requireOperateur()

  const tables = await query<{
    table_name: string
    row_count: string
  }>(
    `SELECT
       t.table_name,
       s.n_live_tup::text as row_count
     FROM information_schema.tables t
     LEFT JOIN pg_stat_user_tables s ON s.relname = t.table_name
     WHERE t.table_schema = 'public'
       AND t.table_type = 'BASE TABLE'
     ORDER BY t.table_name`
  )

  return tables
}

// ============================================
// Colonnes d'une table
// ============================================

export async function getTableColumns(tableName: string) {
  await requireOperateur()

  // Validation du nom de table (securite)
  if (!/^[a-z_][a-z0-9_]*$/.test(tableName)) {
    return []
  }

  const columns = await query<{
    column_name: string
    data_type: string
    is_nullable: string
    column_default: string | null
  }>(
    `SELECT column_name, data_type, is_nullable, column_default
     FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1
     ORDER BY ordinal_position`,
    [tableName]
  )

  return columns
}

// ============================================
// Contenu d'une table (pagine)
// ============================================

export async function getTableData(
  tableName: string,
  page: number = 1,
  limit: number = 50,
  filters?: Record<string, string>
) {
  await requireOperateur()

  if (!/^[a-z_][a-z0-9_]*$/.test(tableName)) {
    return { rows: [], total: 0 }
  }

  const offset = (page - 1) * limit
  const params: unknown[] = []
  const whereClauses: string[] = []

  if (filters) {
    Object.entries(filters).forEach(([col, val]) => {
      if (val && /^[a-z_][a-z0-9_]*$/.test(col)) {
        params.push(`%${val.toLowerCase()}%`)
        whereClauses.push(`LOWER(${col}::text) LIKE $${params.length}`)
      }
    })
  }

  const whereStr = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : ''

  const countResult = await queryOne<{ count: string }>(
    `SELECT COUNT(*) as count FROM ${tableName} ${whereStr}`,
    params
  )

  const limitIdx = params.length + 1
  const offsetIdx = params.length + 2

  const rows = await query(
    `SELECT * FROM ${tableName} ${whereStr} ORDER BY 1 LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
    [...params, limit, offset]
  )

  return {
    rows,
    total: parseInt(countResult?.count || '0'),
  }
}

// ============================================
// Modifier une cellule
// ============================================

export async function updateCell(
  tableName: string,
  rowId: string,
  column: string,
  value: string | null
) {
  await requireOperateur()

  if (!/^[a-z_][a-z0-9_]*$/.test(tableName)) {
    return { success: false, error: 'Nom de table invalide' }
  }
  if (!/^[a-z_][a-z0-9_]*$/.test(column)) {
    return { success: false, error: 'Nom de colonne invalide' }
  }

  await execute(
    `UPDATE ${tableName} SET ${column} = $1 WHERE id = $2`,
    [value, rowId]
  )

  return { success: true }
}

// ============================================
// Supprimer une ligne
// ============================================

export async function deleteRow(tableName: string, rowId: string) {
  await requireOperateur()

  if (!/^[a-z_][a-z0-9_]*$/.test(tableName)) {
    return { success: false, error: 'Nom de table invalide' }
  }

  await execute(`DELETE FROM ${tableName} WHERE id = $1`, [rowId])
  return { success: true }
}

// ============================================
// Ajouter une ligne
// ============================================

export async function insertRow(
  tableName: string,
  data: Record<string, string | null>
) {
  await requireOperateur()

  if (!/^[a-z_][a-z0-9_]*$/.test(tableName)) {
    return { success: false, error: 'Nom de table invalide' }
  }

  const entries = Object.entries(data).filter(
    ([col]) => /^[a-z_][a-z0-9_]*$/.test(col)
  )

  if (entries.length === 0) {
    return { success: false, error: 'Aucune donnee valide' }
  }

  const columns = entries.map(([col]) => col).join(', ')
  const placeholders = entries.map((_, i) => `$${i + 1}`).join(', ')
  const values = entries.map(([, val]) => val)

  await execute(
    `INSERT INTO ${tableName} (${columns}) VALUES (${placeholders})`,
    values
  )

  return { success: true }
}

// ============================================
// Export
// ============================================

export async function exportTableData(
  tableName: string,
  format: 'csv' | 'json'
) {
  await requireOperateur()

  if (!/^[a-z_][a-z0-9_]*$/.test(tableName)) {
    return { success: false, data: '' }
  }

  // Limiter a 5000 lignes pour l'export
  const rows = await query(`SELECT * FROM ${tableName} ORDER BY 1 LIMIT 5000`)

  if (format === 'json') {
    return { success: true, data: JSON.stringify(rows, null, 2) }
  }

  // CSV
  if (rows.length === 0) {
    return { success: true, data: '' }
  }

  const headers = Object.keys(rows[0] as Record<string, unknown>)
  const csvLines = [
    headers.join(','),
    ...rows.map((row) => {
      const r = row as Record<string, unknown>
      return headers
        .map((h) => {
          const val = r[h]
          if (val === null || val === undefined) return ''
          const str = String(val)
          return str.includes(',') || str.includes('"') || str.includes('\n')
            ? `"${str.replace(/"/g, '""')}"`
            : str
        })
        .join(',')
    }),
  ]

  return { success: true, data: csvLines.join('\n') }
}
