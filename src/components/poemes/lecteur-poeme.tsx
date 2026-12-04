'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { BookOpen, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';

const PdfViewer = dynamic(() => import('./pdf-viewer'), {
  ssr: false,
  loading: () => <p className="py-10 text-center text-gray-500">Chargement du lecteur...</p>,
});

// Boutons Lire / Telecharger d'un poeme ; le lecteur se charge a la demande
export default function LecteurPoeme({
  poemeId,
  ouvertParDefaut = false,
}: {
  poemeId: string;
  ouvertParDefaut?: boolean;
}) {
  const [ouvert, setOuvert] = useState(ouvertParDefaut);
  const url = `/api/poemes/${poemeId}/pdf`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button variant={ouvert ? 'secondary' : 'outline'} size="sm" onClick={() => setOuvert((o) => !o)}>
          <BookOpen className="h-4 w-4 mr-2" />
          {ouvert ? 'Fermer le poème' : 'Lire le poème'}
        </Button>
        <Button asChild variant="outline" size="sm">
          <a href={`${url}?telecharger=1`}>
            <Download className="h-4 w-4 mr-2" />
            Télécharger
          </a>
        </Button>
      </div>
      {ouvert && <PdfViewer url={url} />}
    </div>
  );
}
