'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { X } from 'lucide-react';

type PushPayload = {
  title?: string;
  body?: string;
  data?: { url?: string; notificationId?: string };
};

type Bandeau = PushPayload & { cle: string };

const DUREE_MS = 6000;

/**
 * Bandeau affiché quand un push arrive alors que l'app est au premier plan.
 * Android supprime sa bannière pour l'application active : sans ça, la
 * notification tombe directement dans le panneau sans rien montrer à l'écran.
 */
export function PushForegroundBanner() {
  const [bandeaux, setBandeaux] = useState<Bandeau[]>([]);
  const router = useRouter();

  const retirer = useCallback((cle: string) => {
    setBandeaux((precedents) => precedents.filter((b) => b.cle !== cle));
  }, []);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    const onMessage = (event: MessageEvent) => {
      if (event.data?.type !== 'PUSH_RECU') return;

      const payload: PushPayload = event.data.payload || {};
      const cle = payload.data?.notificationId || `${Date.now()}-${Math.random()}`;

      setBandeaux((precedents) => [...precedents, { ...payload, cle }]);
      setTimeout(() => retirer(cle), DUREE_MS);
    };

    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [retirer]);

  const ouvrir = (bandeau: Bandeau) => {
    retirer(bandeau.cle);

    if (bandeau.data?.notificationId) {
      fetch('/api/notifications/clic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: bandeau.data.notificationId }),
      }).catch(() => {});
    }

    router.push(bandeau.data?.url || '/');
  };

  if (bandeaux.length === 0) {
    return null;
  }

  return (
    <div
      className="fixed inset-x-0 top-0 z-[60] flex flex-col gap-2 p-3"
      style={{ paddingTop: 'calc(env(safe-area-inset-top) + 0.75rem)' }}
    >
      {bandeaux.map((bandeau) => (
        <div
          key={bandeau.cle}
          className="animate-slide-in-top flex items-start gap-3 rounded-xl border bg-card p-3 shadow-lg"
        >
          <button
            type="button"
            onClick={() => ouvrir(bandeau)}
            className="flex flex-1 items-start gap-3 text-left min-w-0"
          >
            <Image
              src="/icon-192x192.png"
              alt=""
              width={32}
              height={32}
              className="mt-0.5 h-8 w-8 shrink-0 rounded-lg object-cover"
            />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">
                {bandeau.title || 'Mosquée Omar'}
              </span>
              {bandeau.body && (
                <span className="mt-0.5 block text-sm text-muted-foreground line-clamp-3">
                  {bandeau.body}
                </span>
              )}
            </span>
          </button>
          <button
            type="button"
            onClick={() => retirer(bandeau.cle)}
            className="shrink-0 text-muted-foreground hover:text-foreground"
            aria-label="Fermer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
