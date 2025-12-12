'use client';

import { useState } from 'react';
import Image from 'next/image';
import { X } from 'lucide-react';

type ImageModalProps = {
  src: string;
  alt: string;
  children: React.ReactNode;
};

export function ImageModal({ src, alt, children }: ImageModalProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <div onClick={() => setIsOpen(true)} className="cursor-pointer">
        {children}
      </div>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setIsOpen(false)}
        >
          <button
            onClick={() => setIsOpen(false)}
            className="absolute right-4 top-4 rounded-full bg-white p-2 hover:bg-gray-100 transition-colors"
            aria-label="Fermer"
          >
            <X className="h-6 w-6 text-gray-900" />
          </button>

          <div className="relative max-h-[90vh] max-w-[90vw]" onClick={(e) => e.stopPropagation()}>
            <Image
              src={src}
              alt={alt}
              width={800}
              height={800}
              className="h-auto w-auto max-h-[90vh] max-w-[90vw] object-contain rounded-lg"
              priority
            />
          </div>
        </div>
      )}
    </>
  );
}
