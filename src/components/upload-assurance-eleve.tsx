'use client';

import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { FileText, X, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { logger } from '@/lib/utils/logger';

type Props = {
  onAssuranceUploaded: (url: string) => void;
  initialAssuranceUrl?: string | null;
  eleveId?: string;
};

export function UploadAssuranceEleve({ onAssuranceUploaded, initialAssuranceUrl, eleveId }: Props) {
  const [assuranceUrl, setAssuranceUrl] = useState<string | null>(initialAssuranceUrl || null);
  const [uploading, setUploading] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  logger.log('[UploadAssurance] Render - assuranceUrl:', assuranceUrl);
  logger.log('[UploadAssurance] Render - initialAssuranceUrl (prop):', initialAssuranceUrl);

  useEffect(() => {
    if (initialAssuranceUrl && !assuranceUrl) {
      logger.log('[UploadAssurance] Synchro initialAssuranceUrl:', initialAssuranceUrl);
      setAssuranceUrl(initialAssuranceUrl);
    }
  }, [initialAssuranceUrl, assuranceUrl]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validation du type de fichier
    // Validation du type (iOS Safari peut renvoyer file.type vide)
    const imageExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.gif'];
    const ext = file.name.toLowerCase().slice(file.name.lastIndexOf('.'));
    const isImage = file.type.startsWith('image/') || imageExtensions.includes(ext);
    const isPdf = file.type === 'application/pdf' || ext === '.pdf';
    if (!isImage && !isPdf) {
      toast.error('Format non supporté. Utilisez une image (JPG, PNG) ou un PDF.');
      return;
    }

    // Validation de la taille (5 MB max)
    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      toast.error('Le fichier ne doit pas dépasser 5 MB.');
      return;
    }

    setUploading(true);

    try {
      // Créer le FormData pour l'upload
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'assurances-eleves');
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

      logger.log('[UploadAssurance] URL générée:', publicUrl);
      setAssuranceUrl(publicUrl);
      setFileName(file.name);
      logger.log('[UploadAssurance] Appel onAssuranceUploaded avec:', publicUrl);
      onAssuranceUploaded(publicUrl);
      toast.success('Assurance uploadée avec succès !');

    } catch (error) {
      logger.error('Erreur:', error);
      toast.error('Erreur lors de l\'upload de l\'assurance');
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveAssurance = () => {
    setAssuranceUrl(null);
    setFileName(null);
    onAssuranceUploaded('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-3">
      <Label htmlFor="assurance-upload" className="text-sm font-medium">
        Attestation d'assurance scolaire (Obligatoire)
      </Label>

      {assuranceUrl ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border-2 border-green-200 bg-green-50 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-green-100">
              <FileText className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-green-900">
                {fileName || 'Assurance uploadée'}
              </p>
              <a
                href={assuranceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-green-600 hover:underline"
              >
                Voir le document
              </a>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleRemoveAssurance}
            className="text-red-600 hover:bg-red-50 hover:text-red-700"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <label
            htmlFor="assurance-upload"
            className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2 cursor-pointer ${uploading ? 'opacity-50 pointer-events-none' : ''}`}
          >
            {uploading ? (
              <>
                <Upload className="h-4 w-4 animate-spin" />
                Upload en cours...
              </>
            ) : (
              <>
                <FileText className="h-4 w-4" />
                Choisir un fichier
              </>
            )}
          </label>
          <input
            ref={fileInputRef}
            id="assurance-upload"
            type="file"
            accept="image/*,.pdf"
            onChange={handleFileSelect}
            className="sr-only"
            disabled={uploading}
          />
          <span className="text-xs text-gray-500">
            PDF, JPG ou PNG - Max 5 MB
          </span>
        </div>
      )}

      <p className="text-xs text-gray-500">
        L'attestation d'assurance scolaire est obligatoire pour valider l'inscription.
      </p>
    </div>
  );
}
