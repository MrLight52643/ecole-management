'use client';

import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Camera, X, Upload } from 'lucide-react';
import { toast } from 'sonner';
import Image from 'next/image';
import { getProxiedImageUrl } from '@/lib/utils/image';
import { logger } from '@/lib/utils/logger';

type Props = {
  onPhotoUploaded: (url: string) => void;
  initialPhotoUrl?: string | null;
  eleveId?: string;
};

export function UploadPhotoEleve({ onPhotoUploaded, initialPhotoUrl, eleveId }: Props) {
  const [photoUrl, setPhotoUrl] = useState<string | null>(initialPhotoUrl || null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validation du type de fichier (inclut HEIC/HEIF pour iOS)
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
    // Sur iOS, le type MIME peut être vide ou différent, on accepte si c'est une image
    const isImage = file.type.startsWith('image/') || validTypes.includes(file.type) || file.type === '';
    if (!isImage) {
      toast.error('Format de fichier non supporté. Utilisez JPG, PNG, WebP ou HEIC.');
      return;
    }

    // Validation de la taille (5 MB max)
    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      toast.error('La photo ne doit pas dépasser 5 MB.');
      return;
    }

    setUploading(true);

    try {
      // Créer le FormData pour l'upload
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'photos-eleves');
      if (eleveId) {
        formData.append('eleveId', eleveId);
      }

      // Upload vers l'API locale
      const response = await fetch('/api/uploads/upload', {
        method: 'POST',
        body: formData,
      });

      const result = await response.json();

      if (!response.ok) {
        logger.error('Erreur upload:', result.error);
        toast.error(`Erreur lors de l'upload: ${result.error}`);
        return;
      }

      const publicUrl = result.url;

      setPhotoUrl(publicUrl);
      onPhotoUploaded(publicUrl);
      toast.success('Photo uploadée avec succès !');

    } catch (error) {
      logger.error('Erreur:', error);
      toast.error('Erreur lors de l\'upload de la photo');
    } finally {
      setUploading(false);
    }
  };

  const handleRemovePhoto = () => {
    setPhotoUrl(null);
    onPhotoUploaded('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-3">
      <Label htmlFor="photo-upload" className="text-sm font-medium">
        Photo de l'élève(OBLIGATOIRE pour les enfants)
      </Label>

      {photoUrl ? (
        <div className="relative inline-block">
          <div className="relative h-40 w-40 overflow-hidden rounded-lg border-2 border-gray-200">
            <Image
              src={getProxiedImageUrl(photoUrl)}
              alt="Photo de l'élève"
              fill
              sizes="160px"
              className="object-cover"
              loading="lazy"
            />
          </div>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            className="absolute -right-2 -top-2 h-8 w-8 rounded-full p-0"
            onClick={handleRemovePhoto}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <label
            htmlFor="photo-upload"
            className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2 cursor-pointer ${uploading ? 'opacity-50 pointer-events-none' : ''}`}
          >
            {uploading ? (
              <>
                <Upload className="h-4 w-4 animate-spin" />
                Upload en cours...
              </>
            ) : (
              <>
                <Camera className="h-4 w-4" />
                Choisir une photo
              </>
            )}
          </label>
          <input
            ref={fileInputRef}
            id="photo-upload"
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp"
            capture="environment"
            onChange={handleFileSelect}
            className="sr-only"
            disabled={uploading}
          />
          <span className="text-xs text-gray-500">
            JPG, PNG ou WebP - Max 5 MB
          </span>
        </div>
      )}

      <p className="text-xs text-gray-500">
        La photo apparaîtra dans la fiche de l'élève après validation de l'inscription.
      </p>
    </div>
  );
}
