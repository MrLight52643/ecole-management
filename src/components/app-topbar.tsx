'use client';

import { usePathname } from 'next/navigation';
import { Bell, User } from '@phosphor-icons/react';

interface AppTopbarProps {
  navItems: { href: string; label: string }[];
  userInitial?: string;
}

export function AppTopbar({ navItems, userInitial }: AppTopbarProps) {
  const pathname = usePathname();

  const match = [...navItems]
    .sort((a, b) => b.href.length - a.href.length)
    .find(item => pathname === item.href || pathname.startsWith(item.href + '/'));

  const title = match?.label ?? 'Tableau de Bord';

  return (
    <div className="hidden md:flex items-center justify-between h-[58px] px-7 bg-white dark:bg-gray-950 border-b border-gray-200 dark:border-gray-800 flex-shrink-0">
      <h1 className="text-[22px] font-bold text-gray-900 dark:text-white">{title}</h1>
      <div className="flex items-center gap-3">
        <button className="w-[34px] h-[34px] rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
          <Bell size={16} />
        </button>
        <div className="w-[34px] h-[34px] rounded-full bg-gradient-to-br from-amber-400 to-red-500 flex items-center justify-center border-2 border-gray-100 overflow-hidden">
          {userInitial ? (
            <span className="text-white font-semibold text-sm leading-none">{userInitial}</span>
          ) : (
            <User size={18} color="white" />
          )}
        </div>
      </div>
    </div>
  );
}
