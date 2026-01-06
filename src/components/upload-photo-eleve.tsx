'use client';

import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Camera, X, Upload } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'sonner';
import Image from 'next/image';
import { getProxiedImageUrl } from '@/lib/utils/image';

type Props = {
  onPhotoUploaded: (url: string) => void;
  initialPhotoUrl?: string | null;
  eleveId?: string; // Pour l'organisation dans le storage
};

export function UploadPhotoEleve({ onPhotoUploaded, initialPhotoUrl, eleveId }: Props) {
  const [photoUrl, setPhotoUrl] = useState<string | null>(initialPhotoUrl || null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validation du type de fichier
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      toast.error('Format de fichier non supporté. Utilisez JPG, PNG ou WebP.');
      return;
    }

    // Validation de la taille (5 MB max)
    const maxSize = 5 * 1024 * 1024; // 5 MB
    if (file.size > maxSize) {
      toast.error('La photo ne doit pas dépasser 5 MB.');
      return;
    }

    setUploading(true);

    try {
      const supabase = createClient();

      // Générer un nom de fichier unique
      const fileExt = file.name.split('.').pop();
      const fileName = `${eleveId || Date.now()}_${Math.random().toString(36).substring(2)}.${fileExt}`;
      const filePath = eleveId ? `${eleveId}/${fileName}` : fileName;

      // Upload vers Supabase Storage
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('photos-eleves')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false,
        });

      if (uploadError) {
        console.error('Erreur upload:', uploadError);
        toast.error(`Erreur lors de l'upload: ${uploadError.message}`);
        return;
      }

      // Obtenir l'URL publique (signée)
      const { data: urlData } = supabase.storage
        .from('photos-eleves')
        .getPublicUrl(uploadData.path);

      const publicUrl = urlData.publicUrl;

      setPhotoUrl(publicUrl);
      onPhotoUploaded(publicUrl);
      toast.success('Photo uploadée avec succès !');

    } catch (error) {
      console.error('Erreur:', error);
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
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          {/* Bouton principal - plus grand sur mobile */}
          <Button
            type="button"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="gap-2 min-h-[48px] px-4 py-3 text-base sm:text-sm sm:min-h-0 sm:py-2 w-full sm:w-auto"
          >
            {uploading ? (
              <>
                <Upload className="h-5 w-5 sm:h-4 sm:w-4 animate-spin" />
                Upload en cours...
              </>
            ) : (
              <>
                <Camera className="h-5 w-5 sm:h-4 sm:w-4" />
                Choisir ou prendre une photo
              </>
            )}
          </Button>
          {/* Input file avec support caméra mobile */}
          <input
            ref={fileInputRef}
            id="photo-upload"
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileSelect}
            className="sr-only"
            aria-label="Sélectionner ou prendre une photo"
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
