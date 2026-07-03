import fs from 'fs/promises'
import path from 'path'
import { randomUUID } from 'crypto'

// Dossier d'upload (configurable via env)
const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads'

/**
 * Résout un chemin relatif à l'intérieur de UPLOAD_DIR en bloquant tout
 * échappement (path traversal via ../, chemins absolus, etc.)
 */
function resolveSafe(relPath: string): string | null {
  const root = path.resolve(UPLOAD_DIR)
  const full = path.resolve(root, relPath)
  if (full !== root && !full.startsWith(root + path.sep)) {
    return null
  }
  return full
}

/**
 * Upload un fichier localement
 */
export async function uploadFile(
  file: File,
  folder: string
): Promise<{ path: string; url: string }> {
  // Créer le dossier si nécessaire
  const folderPath = resolveSafe(folder)
  if (!folderPath) throw new Error('Chemin de dossier invalide')
  await fs.mkdir(folderPath, { recursive: true })

  // Générer un nom unique
  const ext = path.extname(file.name) || '.jpg'
  const filename = `${randomUUID()}${ext}`
  const filePath = path.join(folderPath, filename)

  // Sauvegarder le fichier
  const buffer = Buffer.from(await file.arrayBuffer())
  await fs.writeFile(filePath, buffer)

  return {
    path: `${folder}/${filename}`,
    url: `/api/uploads/${folder}/${filename}`
  }
}

/**
 * Upload un fichier depuis un Buffer
 */
export async function uploadBuffer(
  buffer: Buffer,
  folder: string,
  extension: string = '.jpg'
): Promise<{ path: string; url: string }> {
  // Créer le dossier si nécessaire
  const folderPath = resolveSafe(folder)
  if (!folderPath) throw new Error('Chemin de dossier invalide')
  await fs.mkdir(folderPath, { recursive: true })

  // Générer un nom unique
  const filename = `${randomUUID()}${extension}`
  const filePath = path.join(folderPath, filename)

  // Sauvegarder le fichier
  await fs.writeFile(filePath, buffer)

  return {
    path: `${folder}/${filename}`,
    url: `/api/uploads/${folder}/${filename}`
  }
}

/**
 * Supprimer un fichier local
 */
export async function deleteFile(filePath: string): Promise<boolean> {
  try {
    const fullPath = resolveSafe(filePath)
    if (!fullPath) return false
    await fs.unlink(fullPath)
    return true
  } catch (error) {
    console.error('Erreur suppression fichier:', error)
    return false
  }
}

/**
 * Supprimer un fichier par son URL
 */
export async function deleteFileByUrl(url: string): Promise<boolean> {
  try {
    // Extraire le chemin depuis l'URL (/api/uploads/folder/file.jpg → folder/file.jpg)
    const match = url.match(/\/api\/uploads\/(.+)$/)
    if (!match) {
      // Ancienne URL Supabase - ignorer
      console.log('URL non locale, ignorée:', url)
      return true
    }
    return deleteFile(match[1])
  } catch (error) {
    console.error('Erreur suppression fichier par URL:', error)
    return false
  }
}

/**
 * Lire un fichier local
 */
export async function readFile(filePath: string): Promise<Buffer | null> {
  try {
    const fullPath = resolveSafe(filePath)
    if (!fullPath) return null
    return await fs.readFile(fullPath)
  } catch (error) {
    console.error('Erreur lecture fichier:', error)
    return null
  }
}

/**
 * Vérifier si un fichier existe
 */
export async function fileExists(filePath: string): Promise<boolean> {
  try {
    const fullPath = resolveSafe(filePath)
    if (!fullPath) return false
    await fs.access(fullPath)
    return true
  } catch {
    return false
  }
}

/**
 * Obtenir le type MIME d'un fichier
 */
export function getMimeType(filename: string): string {
  const ext = path.extname(filename).toLowerCase()
  const mimeTypes: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.pdf': 'application/pdf',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  }
  return mimeTypes[ext] || 'application/octet-stream'
}
