'use client';

import { RefreshCw } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

export function RefreshButton({ inline = false }: { inline?: boolean }) {
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = () => {
    setIsRefreshing(true);
    window.location.reload();
  };

  return (
    <button
      onClick={handleRefresh}
      className={
        inline
          ? 'p-1.5 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 dark:text-gray-500 dark:hover:text-gray-200 dark:hover:bg-gray-800 transition-colors'
          : 'fixed top-2 left-2 z-40 p-1.5 rounded-full bg-white/60 dark:bg-gray-800/60 opacity-60 hover:opacity-100 transition-opacity backdrop-blur-sm border border-gray-200 dark:border-gray-700'
      }
      aria-label="Rafraîchir la page"
      title="Rafraîchir"
    >
      <RefreshCw
        className={`w-4 h-4 ${inline ? '' : 'text-gray-600 dark:text-gray-300'} ${isRefreshing ? 'animate-spin' : ''}`}
      />
    </button>
  );
}

// Espaces admin/prof/parent : le bouton est dans leurs en-tetes, pas en flottant
export function RefreshButtonGlobal() {
  const pathname = usePathname();

  if (/^\/(admin|prof|parent)(\/|$)/.test(pathname)) {
    return null;
  }

  return <RefreshButton />;
}
