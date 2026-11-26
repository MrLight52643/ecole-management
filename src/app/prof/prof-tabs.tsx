'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { profTabGroups } from './prof-nav-items';
import { cn } from '@/lib/utils';

export function ProfTabs({ organisationType }: { organisationType: 'coran' | 'arabe' | null }) {
  const pathname = usePathname();

  const groupe = profTabGroups.find((tabs) => tabs.some((tab) => tab.href === pathname));

  if (!groupe) return null;

  const tabs = groupe.filter(
    (tab) =>
      (!tab.coranOnly || organisationType === 'coran') &&
      (!tab.arabeOnly || organisationType === 'arabe')
  );

  if (tabs.length < 2) return null;

  return (
    <div className="border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 flex-shrink-0">
      <div className="container mx-auto max-w-7xl px-4">
        <nav className="flex gap-1 overflow-x-auto">
          {tabs.map((tab) => {
            const active = tab.href === pathname;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  'whitespace-nowrap px-3 py-3 text-sm border-b-2 transition-colors',
                  active
                    ? 'border-[#22c55e] text-[#22c55e] font-semibold'
                    : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
