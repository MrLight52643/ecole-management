'use client';

import { useState } from 'react';
import { CaretDown } from '@phosphor-icons/react';

export function SectionRepliable({
  titre,
  description,
  children,
}: {
  titre: string;
  description?: string;
  children: React.ReactNode;
}) {
  const [deplie, setDeplie] = useState(false);

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
      <button
        type="button"
        onClick={() => setDeplie(!deplie)}
        aria-expanded={deplie}
        className="flex items-center gap-3 w-full text-left p-4 cursor-pointer"
      >
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-gray-900 dark:text-white">{titre}</h3>
          {description && (
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{description}</p>
          )}
        </div>
        <CaretDown
          className={`h-4 w-4 text-gray-400 ml-auto flex-shrink-0 transition-transform ${deplie ? 'rotate-180' : ''}`}
          weight="bold"
        />
      </button>
      {deplie && <div className="px-4 pb-4 space-y-6">{children}</div>}
    </div>
  );
}
