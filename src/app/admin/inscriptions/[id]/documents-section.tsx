'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ImageLightbox } from '@/components/ui/image-lightbox';
import { getProxiedImageUrl } from '@/lib/utils/image';

type Props = {
  photoUrl: string | null;
  assuranceUrl: string | null;
  nom: string;
  prenom: string;
};

// Vérifie si l'URL est un PDF
const isPdf = (url: string) => {
  return url.toLowerCase().endsWith('.pdf');
};

export function DocumentsSection({ photoUrl, assuranceUrl, nom, prenom }: Props) {
  const [lightboxImage, setLightboxImage] = useState<{ src: string; alt: string; filename: string } | null>(null);

  // Ouvre le document : lightbox pour images, nouvel onglet pour PDFs
  const openAssurance = () => {
    if (!assuranceUrl) return;
    const url = getProxiedImageUrl(assuranceUrl);

    if (isPdf(assuranceUrl)) {
      // PDF : ouvrir dans un nouvel onglet
      window.open(url, '_blank');
    } else {
      // Image : utiliser la lightbox
      setLightboxImage({
        src: url,
        alt: `Assurance de ${prenom} ${nom}`,
        filename: `assurance-${prenom}-${nom}`
      });
    }
  };

  return (
    <>
      {/* Lightbox */}
      {lightboxImage && (
        <ImageLightbox
          src={lightboxImage.src}
          alt={lightboxImage.alt}
          filename={lightboxImage.filename}
          onClose={() => setLightboxImage(null)}
        />
      )}

      <Card>
        <CardHeader>
          <CardTitle>Documents</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Photo */}
          {photoUrl ? (
            <div>
              <dt className="text-sm font-medium text-gray-500 mb-2">Photo d&apos;identité</dt>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setLightboxImage({
                    src: getProxiedImageUrl(photoUrl),
                    alt: `Photo de ${prenom} ${nom}`,
                    filename: `photo-${prenom}-${nom}.jpg`
                  })}
                  className="relative h-32 w-32 overflow-hidden rounded-lg border-2 border-gray-200 cursor-pointer hover:border-blue-400 transition-colors"
                >
                  <Image
                    src={getProxiedImageUrl(photoUrl)}
                    alt={`Photo de ${prenom} ${nom}`}
                    fill
                    className="object-cover"
                  />
                </button>
                <button
                  onClick={() => setLightboxImage({
                    src: getProxiedImageUrl(photoUrl),
                    alt: `Photo de ${prenom} ${nom}`,
                    filename: `photo-${prenom}-${nom}.jpg`
                  })}
                  className="text-sm text-blue-600 hover:text-blue-800 underline"
                >
                  Ouvrir en grand
                </button>
              </div>
            </div>
          ) : (
            <div>
              <dt className="text-sm font-medium text-gray-500">Photo d&apos;identité</dt>
              <dd className="mt-1 text-sm text-gray-400">Aucune photo fournie</dd>
            </div>
          )}

          {/* Assurance */}
          {assuranceUrl ? (
            <div>
              <dt className="text-sm font-medium text-gray-500 mb-2">Attestation d&apos;assurance</dt>
              <div className="flex items-center gap-3">
                <button
                  onClick={openAssurance}
                  className="p-3 bg-gray-100 rounded-lg cursor-pointer hover:bg-gray-200 transition-colors"
                >
                  <svg className="h-8 w-8 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                  </svg>
                </button>
                <div className="flex flex-col gap-1">
                  <button
                    onClick={openAssurance}
                    className="text-sm text-blue-600 hover:text-blue-800 underline font-medium text-left"
                  >
                    {isPdf(assuranceUrl) ? 'Ouvrir le PDF' : 'Voir l\'assurance'}
                  </button>
                  <span className="text-xs text-gray-500">
                    {isPdf(assuranceUrl) ? 'Document PDF' : 'Image'}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div>
              <dt className="text-sm font-medium text-gray-500">Attestation d&apos;assurance</dt>
              <dd className="mt-1 text-sm text-gray-400">Aucune assurance fournie</dd>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
