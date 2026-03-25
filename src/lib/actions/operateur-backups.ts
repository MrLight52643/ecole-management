'use server'

import { requireOperateur } from '@/lib/auth/actions'
import { exec } from 'child_process'
import { promisify } from 'util'
import { readdir, stat } from 'fs/promises'
import { join } from 'path'

const execAsync = promisify(exec)

const BACKUP_DIR = '/backups'

export type BackupFile = {
  name: string
  size: string
  date: string
  path: string
}

export async function listBackups(): Promise<BackupFile[]> {
  await requireOperateur()

  try {
    const entries = await readdir(BACKUP_DIR, { recursive: true })
    const backups: BackupFile[] = []

    for (const entry of entries) {
      const fullPath = join(BACKUP_DIR, String(entry))
      try {
        const stats = await stat(fullPath)
        if (stats.isFile() && (String(entry).endsWith('.sql') || String(entry).endsWith('.sql.gz') || String(entry).endsWith('.dump'))) {
          const sizeMb = (stats.size / (1024 * 1024)).toFixed(2)
          backups.push({
            name: String(entry),
            size: `${sizeMb} MB`,
            date: stats.mtime.toISOString(),
            path: fullPath,
          })
        }
      } catch {
        // Skip inaccessible files
      }
    }

    return backups.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  } catch {
    return []
  }
}

export async function createBackup(): Promise<{ success: boolean; message: string }> {
  await requireOperateur()

  try {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    const filename = `manual_backup_${timestamp}.sql.gz`
    const filepath = join(BACKUP_DIR, filename)

    const dbUrl = process.env.DATABASE_URL || ''
    // Parse DATABASE_URL pour extraire les infos
    const match = dbUrl.match(/postgresql:\/\/([^:]+):([^@]+)@([^:]+):(\d+)\/(.+)/)

    if (!match) {
      return { success: false, message: 'DATABASE_URL invalide' }
    }

    const [, user, password, host, port, dbname] = match

    await execAsync(
      `PGPASSWORD="${password}" pg_dump -h ${host} -p ${port} -U ${user} ${dbname} | gzip > ${filepath}`,
      { timeout: 120000 }
    )

    return { success: true, message: `Backup cree : ${filename}` }
  } catch (error) {
    return { success: false, message: `Erreur : ${error instanceof Error ? error.message : 'Erreur inconnue'}` }
  }
}

export async function restoreBackup(backupPath: string): Promise<{ success: boolean; message: string }> {
  await requireOperateur()

  try {
    // Validation du chemin
    if (!backupPath.startsWith(BACKUP_DIR)) {
      return { success: false, message: 'Chemin de backup invalide' }
    }

    const dbUrl = process.env.DATABASE_URL || ''
    const match = dbUrl.match(/postgresql:\/\/([^:]+):([^@]+)@([^:]+):(\d+)\/(.+)/)

    if (!match) {
      return { success: false, message: 'DATABASE_URL invalide' }
    }

    const [, user, password, host, port, dbname] = match

    const cmd = backupPath.endsWith('.gz')
      ? `gunzip -c ${backupPath} | PGPASSWORD="${password}" psql -h ${host} -p ${port} -U ${user} ${dbname}`
      : `PGPASSWORD="${password}" psql -h ${host} -p ${port} -U ${user} ${dbname} < ${backupPath}`

    await execAsync(cmd, { timeout: 300000 })

    return { success: true, message: 'Restauration terminee' }
  } catch (error) {
    return { success: false, message: `Erreur : ${error instanceof Error ? error.message : 'Erreur inconnue'}` }
  }
}
