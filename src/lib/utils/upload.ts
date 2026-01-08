import { createClient } from '@/lib/supabase/client';
import { logger } from '@/lib/utils/logger';

export type UploadResult = {
  success: boolean;
  url?: string;
  error?: string;
};

/**
 * Upload un fichier dans Supabase Storage
 * @param file - Fichier à uploader
 * @param bucketName - Nom du bucket (ex: 'justifications')
 * @param folder - Dossier dans le bucket (ex: parent_account_id)
 * @returns URL publique du fichier ou erreur
 */
export async function uploadFile(
  file: File,
  bucketName: string,
  folder: string
): Promise<UploadResult> {
  try {
    const supabase = createClient();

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

    // Générer un nom de fichier unique
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 9);
    const extension = file.name.split('.').pop();
    const fileName = `${timestamp}_${random}.${extension}`;
    const filePath = `${folder}/${fileName}`;

    // Upload le fichier
    const { data, error } = await supabase.storage
      .from(bucketName)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
      });

    if (error) {
      logger.error('Erreur upload:', error);
      return {
        success: false,
        error: `Erreur lors de l'upload: ${error.message}`,
      };
    }

    // Récupérer l'URL publique
    const { data: urlData } = supabase.storage
      .from(bucketName)
      .getPublicUrl(data.path);

    return {
      success: true,
      url: urlData.publicUrl,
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
 * Supprime un fichier de Supabase Storage
 * @param bucketName - Nom du bucket
 * @param filePath - Chemin complet du fichier dans le bucket
 */
export async function deleteFile(
  bucketName: string,
  filePath: string
): Promise<UploadResult> {
  try {
    const supabase = createClient();

    const { error } = await supabase.storage
      .from(bucketName)
      .remove([filePath]);

    if (error) {
      return {
        success: false,
        error: `Erreur lors de la suppression: ${error.message}`,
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
 * Extrait le chemin du fichier depuis une URL Supabase Storage
 * @param url - URL complète du fichier
 * @param bucketName - Nom du bucket
 * @returns Chemin du fichier ou null
 */
export function extractFilePathFromUrl(url: string, bucketName: string): string | null {
  try {
    // Format URL: https://PROJECT_ID.supabase.co/storage/v1/object/public/BUCKET_NAME/PATH
    const parts = url.split(`/${bucketName}/`);
    if (parts.length === 2) {
      return parts[1];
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
