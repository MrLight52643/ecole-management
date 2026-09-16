'use client';

import { useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

interface BlocDepliableProps {
  titre: string;
  sousTitre?: string;
  badges?: ReactNode;
  actions?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}

export function BlocDepliable({
  titre,
  sousTitre,
  badges,
  actions,
  defaultOpen = false,
  children,
}: BlocDepliableProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-xl border border-border overflow-hidden bg-card">
      <div className="flex items-start justify-between gap-2 px-4 py-3 bg-gray-50 dark:bg-gray-800">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="flex items-start gap-2 text-left min-w-0 flex-1"
        >
          {open ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-gray-500 mt-0.5" />
          ) : (
            <ChevronRight className="h-4 w-4 shrink-0 text-gray-500 mt-0.5" />
          )}
          <div className="min-w-0 flex-1">
            {/* Le nom passe a la ligne plutot que d'etre tronque : sur mobile,
                les badges et les boutons de contact ne lui laissaient rien */}
            <p className="font-semibold text-gray-900 dark:text-white break-words">{titre}</p>
            {sousTitre && (
              <p className="text-sm text-gray-600 dark:text-gray-400">{sousTitre}</p>
            )}
            {badges && <div className="flex items-center gap-1.5 flex-wrap mt-1.5">{badges}</div>}
          </div>
        </button>

        {actions && <div className="flex items-center gap-1.5 shrink-0">{actions}</div>}
      </div>

      {open && <div className="divide-y divide-gray-200 dark:divide-gray-700">{children}</div>}
    </div>
  );
}
