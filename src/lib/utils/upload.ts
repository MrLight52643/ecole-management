import { logger } from '@/lib/utils/logger';

export type UploadResult = {
  success: boolean;
  url?: string;
  error?: string;
};

/**
 * Upload un fichier via l'API locale
 * @param file - Fichier à uploader
 * @param folder - Dossier de stockage (ex: 'photos', 'justifications')
 * @param eleveId - ID de l'élève (optionnel)
 * @returns URL du fichier ou erreur
 */
export async function uploadFile(
  file: File,
  folder: string,
  eleveId?: string
): Promise<UploadResult> {
  try {
    // Vérifier la taille du fichier (max 5MB)
    const maxSize = 5 * 1024 * 1024; // 5MB
    if (file.size > maxSize) {
      return {
        success: false,
        error: 'Le fichier est trop volumineux (max 5MB)',
      };
    }

    // Vérifier le type de fichier
    const allowedTypes = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'application/pdf',
    ];
    if (!allowedTypes.includes(file.type)) {
      return {
        success: false,
        error: 'Type de fichier non autorisé. Seuls les images (JPG, PNG, WEBP) et PDF sont acceptés.',
      };
    }

    // Préparer le FormData
    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', folder);
    if (eleveId) {
      formData.append('eleveId', eleveId);
    }

    // Upload via l'API
    const response = await fetch('/api/uploads/upload', {
      method: 'POST',
      body: formData,
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      return {
        success: false,
        error: result.error || 'Erreur lors de l\'upload',
      };
    }

    return {
      success: true,
      url: result.url,
    };
  } catch (error) {
    logger.error('Erreur upload:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de l\'upload',
    };
  }
}

/**
 * Supprime un fichier via l'API locale
 * @param url - URL du fichier à supprimer
 */
export async function deleteFile(url: string): Promise<UploadResult> {
  try {
    // Extraire le chemin depuis l'URL
    const filePath = extractFilePathFromUrl(url);
    if (!filePath) {
      return {
        success: false,
        error: 'URL de fichier invalide',
      };
    }

    const response = await fetch(`/api/uploads/${filePath}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      const result = await response.json();
      return {
        success: false,
        error: result.error || 'Erreur lors de la suppression',
      };
    }

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur lors de la suppression',
    };
  }
}

/**
 * Extrait le chemin du fichier depuis une URL locale
 * @param url - URL complète du fichier
 * @returns Chemin du fichier ou null
 */
export function extractFilePathFromUrl(url: string): string | null {
  try {
    // Format URL: /api/uploads/PATH ou https://domain/api/uploads/PATH
    const match = url.match(/\/api\/uploads\/(.+)$/);
    if (match) {
      return match[1];
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Obtient le nom d'affichage d'un fichier depuis son URL
 * @param url - URL du fichier
 * @returns Nom du fichier
 */
export function getFileNameFromUrl(url: string): string {
  try {
    const parts = url.split('/');
    const fileName = parts[parts.length - 1];
    // Enlever le timestamp et random du début (format: timestamp_random.ext)
    const match = fileName.match(/^\d+_[a-z0-9]+\.(.+)$/);
    if (match) {
      return `fichier.${match[1]}`;
    }
    return fileName;
  } catch {
    return 'fichier';
  }
}

/**
 * Obtient l'extension d'un fichier
 * @param fileName - Nom du fichier
 * @returns Extension (ex: 'pdf', 'jpg')
 */
export function getFileExtension(fileName: string): string {
  const parts = fileName.split('.');
  return parts[parts.length - 1].toLowerCase();
}

/**
 * Vérifie si un fichier est une image
 * @param url - URL ou nom du fichier
 * @returns true si c'est une image
 */
export function isImageFile(url: string): boolean {
  const imageExtensions = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
  const ext = getFileExtension(url);
  return imageExtensions.includes(ext);
}

/**
 * Formate la taille d'un fichier
 * @param bytes - Taille en bytes
 * @returns Taille formatée (ex: '2.5 MB')
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}
