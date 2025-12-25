'use client';

import { RefreshCw } from 'lucide-react';
import { useState } from 'react';

export function RefreshButton() {
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = () => {
    setIsRefreshing(true);
    window.location.reload();
  };

  return (
    <button
      onClick={handleRefresh}
      className="fixed top-4 left-4 z-40 p-2 rounded-full bg-white/80 dark:bg-gray-800/80 shadow-md hover:bg-white dark:hover:bg-gray-800 transition-all duration-200 backdrop-blur-sm border border-gray-200 dark:border-gray-700"
      aria-label="Rafraîchir la page"
      title="Rafraîchir"
    >
      <RefreshCw
        className={`w-5 h-5 text-gray-600 dark:text-gray-300 ${isRefreshing ? 'animate-spin' : ''}`}
      />
    </button>
  );
}
