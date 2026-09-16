'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { WifiOff } from 'lucide-react';
import { marquerPresences } from '@/lib/actions/professeur';
import {
  estPerime,
  lireFileAttente,
  retirerDeFileAttente,
  type AppelEnAttente,
} from '@/lib/utils/appel-offline';

/**
 * Renvoie les appels saisis pendant une coupure reseau.
 * Monte dans le layout professeur : la reprise a lieu quelle que soit la page ouverte.
 */
export function AppelSync() {
  const router = useRouter();
  const [enAttente, setEnAttente] = useState<AppelEnAttente[]>([]);

  const vider = useCallback(async () => {
    const file = lireFileAttente();
    if (file.length === 0) {
      setEnAttente([]);
      return;
    }

    // La date de l'appel est fixee par le serveur a l'envoi : un appel de la veille
    // s'enregistrerait sur le mauvais jour, il reste donc affiche a resaisir.
    const aEnvoyer = file.filter((appel) => !estPerime(appel));
    let envoye = false;

    for (const appel of aEnvoyer) {
      try {
        const result = await marquerPresences(appel.classeId, appel.presences);
        if (result.success) {
          retirerDeFileAttente(appel.classeId, appel.date);
          envoye = true;
        }
      } catch {
        // Toujours hors ligne : on retente au prochain retour de connexion
        break;
      }
    }

    setEnAttente(lireFileAttente());
    if (envoye) router.refresh();
  }, [router]);

  useEffect(() => {
    setEnAttente(lireFileAttente());
    if (navigator.onLine) void vider();

    const auRetour = () => void vider();
    window.addEventListener('online', auRetour);
    return () => window.removeEventListener('online', auRetour);
  }, [vider]);

  if (enAttente.length === 0) return null;

  const perimes = enAttente.filter(estPerime);

  return (
    <div className="mx-4 mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 dark:border-amber-900 dark:bg-amber-950/40">
      <p className="flex items-center gap-2 text-sm font-medium text-amber-900 dark:text-amber-300">
        <WifiOff className="h-4 w-4 flex-shrink-0" />
        {enAttente.length} appel{enAttente.length > 1 ? 's' : ''} en attente d&apos;envoi
      </p>
      {perimes.length > 0 && (
        <p className="mt-1 text-xs text-amber-800 dark:text-amber-400">
          {perimes.map((a) => `${a.classeNom} (${a.date})`).join(', ')} : journée passée, l&apos;appel
          doit être ressaisi.
        </p>
      )}
    </div>
  );
}
