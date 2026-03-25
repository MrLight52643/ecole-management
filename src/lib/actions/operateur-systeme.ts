'use server'

import { query, queryOne } from '@/lib/db'
import { requireOperateur } from '@/lib/auth/actions'
import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)

export async function getSystemInfo() {
  await requireOperateur()

  try {
    const [disk, memory, uptime, nodeVersion] = await Promise.all([
      execAsync("df -h / | tail -1 | awk '{print $2, $3, $4, $5}'").catch(() => ({ stdout: 'N/A' })),
      execAsync("free -h | grep Mem | awk '{print $2, $3, $4}'").catch(() => ({ stdout: 'N/A' })),
      execAsync("uptime -p").catch(() => ({ stdout: 'N/A' })),
      execAsync("node --version").catch(() => ({ stdout: 'N/A' })),
    ])

    const diskParts = disk.stdout.trim().split(' ')
    const memParts = memory.stdout.trim().split(' ')

    return {
      disk: {
        total: diskParts[0] || 'N/A',
        used: diskParts[1] || 'N/A',
        available: diskParts[2] || 'N/A',
        usage: diskParts[3] || 'N/A',
      },
      memory: {
        total: memParts[0] || 'N/A',
        used: memParts[1] || 'N/A',
        free: memParts[2] || 'N/A',
      },
      uptime: uptime.stdout.trim(),
      nodeVersion: nodeVersion.stdout.trim(),
    }
  } catch {
    return {
      disk: { total: 'N/A', used: 'N/A', available: 'N/A', usage: 'N/A' },
      memory: { total: 'N/A', used: 'N/A', free: 'N/A' },
      uptime: 'N/A',
      nodeVersion: 'N/A',
    }
  }
}

export async function getDbInfo() {
  await requireOperateur()

  const dbSize = await queryOne<{ size: string }>(
    "SELECT pg_size_pretty(pg_database_size(current_database())) as size"
  )

  const connectionCount = await queryOne<{ count: string }>(
    "SELECT COUNT(*) as count FROM pg_stat_activity WHERE datname = current_database()"
  )

  const version = await queryOne<{ version: string }>("SELECT version()")

  return {
    size: dbSize?.size || 'N/A',
    connections: parseInt(connectionCount?.count || '0'),
    version: version?.version?.split(' ').slice(0, 2).join(' ') || 'N/A',
  }
}

export async function getRecentLogs(lines: number = 50) {
  await requireOperateur()

  try {
    const result = await execAsync(`tail -${lines} /app/.next/server/logs/*.log 2>/dev/null || tail -${lines} /tmp/app.log 2>/dev/null || echo "Pas de fichier de logs trouve"`)
    return result.stdout.trim()
  } catch {
    return 'Impossible de lire les logs'
  }
}

export async function getDockerStatus() {
  await requireOperateur()

  try {
    const result = await execAsync("docker ps --format '{{.Names}}|{{.Status}}|{{.Ports}}' 2>/dev/null || echo 'Docker non disponible'")
    const lines = result.stdout.trim().split('\n').filter(Boolean)

    if (lines[0] === 'Docker non disponible') {
      return []
    }

    return lines.map((line) => {
      const [name, status, ports] = line.split('|')
      return { name, status, ports }
    })
  } catch {
    return []
  }
}
