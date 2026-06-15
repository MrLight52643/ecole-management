'use client';

import { useState } from 'react';
import Image from 'next/image';

interface PhotoLightboxProps {
  src: string;
  alt: string;
  initiales: string;
}

export function PhotoLightbox({ src, alt, initiales }: PhotoLightboxProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div
        className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-gray-200 bg-gray-100 cursor-pointer hover:opacity-80 transition-opacity"
        onClick={() => setOpen(true)}
        title="Agrandir la photo"
      >
        {src ? (
          <Image src={src} alt={alt} fill sizes="64px" className="object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-base font-medium text-gray-500">
            {initiales}
          </div>
        )}
      </div>

      {open && src && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70"
          onClick={() => setOpen(false)}
        >
          <div className="relative h-72 w-72 overflow-hidden rounded-full border-4 border-white shadow-2xl">
            <Image src={src} alt={alt} fill sizes="288px" className="object-cover" />
          </div>
        </div>
      )}
    </>
  );
}
