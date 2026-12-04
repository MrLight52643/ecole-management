'use client';

import { useEffect, useRef, useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

const ZOOMS = [1, 1.5, 2, 3];

// Lecteur PDF.js : s'affiche aussi dans l'application installee sur Android,
// ou le lecteur du navigateur telecharge le fichier au lieu de l'ouvrir
export default function PdfViewer({ url }: { url: string }) {
  const conteneurRef = useRef<HTMLDivElement>(null);
  const [largeur, setLargeur] = useState<number>();
  const [nbPages, setNbPages] = useState(0);
  const [zoom, setZoom] = useState(0);

  useEffect(() => {
    const conteneur = conteneurRef.current;
    if (!conteneur) return;
    const observer = new ResizeObserver(([entree]) => setLargeur(entree.contentRect.width));
    observer.observe(conteneur);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-end gap-1">
        <Button
          variant="outline"
          size="icon"
          aria-label="Dézoomer"
          disabled={zoom === 0}
          onClick={() => setZoom((z) => z - 1)}
        >
          <Minus className="h-4 w-4" />
        </Button>
        <span className="text-sm text-gray-500 w-12 text-center">{ZOOMS[zoom] * 100}%</span>
        <Button
          variant="outline"
          size="icon"
          aria-label="Zoomer"
          disabled={zoom === ZOOMS.length - 1}
          onClick={() => setZoom((z) => z + 1)}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      <div ref={conteneurRef} className="overflow-auto max-h-[80vh] rounded-md border bg-gray-100 dark:bg-gray-900">
        {largeur && (
          <Document
            file={url}
            onLoadSuccess={({ numPages }) => setNbPages(numPages)}
            loading={<p className="py-10 text-center text-gray-500">Chargement du PDF...</p>}
            error={<p className="py-10 text-center text-red-600">Impossible d&apos;afficher le PDF</p>}
          >
            {Array.from({ length: nbPages }, (_, i) => (
              <Page
                key={i}
                pageNumber={i + 1}
                width={largeur * ZOOMS[zoom]}
                renderTextLayer={false}
                renderAnnotationLayer={false}
                className="mb-2 last:mb-0"
              />
            ))}
          </Document>
        )}
      </div>
    </div>
  );
}
