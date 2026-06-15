'use client';

import { useRef, useState, useTransition } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Camera, FileText, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { getProxiedImageUrl } from '@/lib/utils/image';
import { updateEnfantPhoto, updateEnfantAssurance } from '@/lib/actions/parent';

type Props = {
  enfantId: string;
  prenom: string;
  nom: string;
  photoUrl: string | null;
  assuranceUrl: string | null;
};

const MAX_SIZE = 5 * 1024 * 1024;
const IMG_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.gif'];

async function uploadFile(file: File, folder: string, eleveId: string): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('folder', folder);
  formData.append('eleveId', eleveId);
  const res = await fetch('/api/uploads/upload', { method: 'POST', body: formData });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Erreur d'upload");
  return json.url as string;
}

export function DocumentsEnfant({ enfantId, prenom, nom, photoUrl, assuranceUrl }: Props) {
  const router = useRouter();
  const photoInputRef = useRef<HTMLInputElement>(null);
  const assuranceInputRef = useRef<HTMLInputElement>(null);
  const [busyPhoto, setBusyPhoto] = useState(false);
  const [busyAssurance, setBusyAssurance] = useState(false);
  const [, startTransition] = useTransition();

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.toLowerCase().slice(file.name.lastIndexOf('.'));
    const isImage = file.type.startsWith('image/') || IMG_EXTS.includes(ext);
    if (!isImage) {
      toast.error('Veuillez sélectionner une image (JPG, PNG, WebP...).');
      return;
    }
    if (file.size > MAX_SIZE) {
      toast.error('La photo ne doit pas dépasser 5 MB.');
      return;
    }
    setBusyPhoto(true);
    try {
      const url = await uploadFile(file, 'photos-eleves', enfantId);
      const result = await updateEnfantPhoto(enfantId, url);
      if (!result.success) {
        toast.error(result.error || 'Erreur lors de la mise à jour.');
        return;
      }
      toast.success('Photo mise à jour.');
      startTransition(() => router.refresh());
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur lors de l'upload.");
    } finally {
      setBusyPhoto(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  };

  const handleAssuranceChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.toLowerCase().slice(file.name.lastIndexOf('.'));
    const isImage = file.type.startsWith('image/') || IMG_EXTS.includes(ext);
    const isPdf = file.type === 'application/pdf' || ext === '.pdf';
    if (!isImage && !isPdf) {
      toast.error('Format non supporté. Utilisez une image ou un PDF.');
      return;
    }
    if (file.size > MAX_SIZE) {
      toast.error('Le fichier ne doit pas dépasser 5 MB.');
      return;
    }
    setBusyAssurance(true);
    try {
      const url = await uploadFile(file, 'assurances-eleves', enfantId);
      const result = await updateEnfantAssurance(enfantId, url);
      if (!result.success) {
        toast.error(result.error || 'Erreur lors de la mise à jour.');
        return;
      }
      toast.success('Attestation mise à jour.');
      startTransition(() => router.refresh());
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur lors de l'upload.");
    } finally {
      setBusyAssurance(false);
      if (assuranceInputRef.current) assuranceInputRef.current.value = '';
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Documents de l'enfant</CardTitle>
        <CardDescription>
          Vous pouvez mettre à jour la photo et l'attestation d'assurance à tout moment.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-lg border-2 border-gray-200 bg-gray-50">
            {photoUrl ? (
              <Image
                src={getProxiedImageUrl(photoUrl)}
                alt={`Photo de ${prenom} ${nom}`}
                fill
                sizes="112px"
                className="object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs text-gray-400">
                Aucune photo
              </div>
            )}
          </div>
          <div className="flex-1 space-y-1">
            <p className="text-sm font-medium">Photo</p>
            <p className="text-xs text-gray-500">JPG, PNG ou WebP - Max 5 MB</p>
            <div className="pt-2">
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                id={`photo-input-${enfantId}`}
                onChange={handlePhotoChange}
                disabled={busyPhoto}
              />
              <label
                htmlFor={`photo-input-${enfantId}`}
                className={`inline-flex h-9 items-center gap-2 rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-accent hover:text-accent-foreground ${busyPhoto ? 'pointer-events-none opacity-50' : 'cursor-pointer'}`}
              >
                {busyPhoto ? <Upload className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                {busyPhoto ? 'Envoi...' : 'Changer la photo'}
              </label>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg border-2 border-gray-200 bg-gray-50">
            <FileText className={`h-8 w-8 ${assuranceUrl ? 'text-green-600' : 'text-gray-300'}`} />
          </div>
          <div className="flex-1 space-y-1">
            <p className="text-sm font-medium">Attestation d'assurance</p>
            {assuranceUrl ? (
              <a
                href={assuranceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-blue-600 hover:underline"
              >
                Voir le document actuel
              </a>
            ) : (
              <p className="text-xs text-gray-500">Aucune attestation enregistrée.</p>
            )}
            <p className="text-xs text-gray-500">PDF, JPG ou PNG - Max 5 MB</p>
            <div className="pt-2">
              <input
                ref={assuranceInputRef}
                type="file"
                accept="image/*,.pdf"
                className="sr-only"
                id={`assurance-input-${enfantId}`}
                onChange={handleAssuranceChange}
                disabled={busyAssurance}
              />
              <label
                htmlFor={`assurance-input-${enfantId}`}
                className={`inline-flex h-9 items-center gap-2 rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-accent hover:text-accent-foreground ${busyAssurance ? 'pointer-events-none opacity-50' : 'cursor-pointer'}`}
              >
                {busyAssurance ? <Upload className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                {busyAssurance ? 'Envoi...' : "Changer l'attestation"}
              </label>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default DocumentsEnfant;
