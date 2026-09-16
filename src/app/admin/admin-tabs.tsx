'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { getAdminTabGroups } from './admin-nav-items';
import { cn } from '@/lib/utils';

export function AdminTabs({ organisationType }: { organisationType: 'coran' | 'arabe' | null }) {
  const pathname = usePathname();

  const correspond = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const tabs = getAdminTabGroups(organisationType).find((groupe) =>
    groupe.some((tab) => correspond(tab.href))
  );

  if (!tabs) return null;

  return (
    <div className="border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 flex-shrink-0">
      <div className="mx-auto px-6 md:px-8 max-w-[1400px]">
        <nav className="flex gap-1 overflow-x-auto">
          {tabs.map((tab) => {
            const active = correspond(tab.href);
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
