'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  ShieldAlert,
  Database,
  Server,
  HardDrive,
  Users,
  LogOut,
} from 'lucide-react';
import { logout } from '@/lib/auth/actions';

const getNavItems = (token: string) => [
  { href: `/op/${token}`, label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { href: `/op/${token}/admins`, label: 'Admins', icon: ShieldAlert },
  { href: `/op/${token}/donnees`, label: 'Donnees', icon: Users },
  { href: `/op/${token}/base`, label: 'Base de donnees', icon: Database },
  { href: `/op/${token}/systeme`, label: 'Systeme', icon: Server },
  { href: `/op/${token}/sauvegardes`, label: 'Sauvegardes', icon: HardDrive },
];

export function OperateurSidebar({ token }: { token: string }) {
  const pathname = usePathname();
  const navItems = getNavItems(token);

  return (
    <aside className="hidden md:flex flex-col w-64 bg-white border-r border-gray-200">
      <div className="p-4 border-b border-gray-200">
        <h1 className="text-lg font-bold text-emerald-700">OPERATEUR</h1>
        <p className="text-xs text-gray-500 mt-1">Super-admin technique</p>
      </div>

      <nav className="flex-1 p-3 space-y-1">
        {navItems.map((item) => {
          const isActive = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors',
                isActive
                  ? 'bg-emerald-50 text-emerald-700 font-medium'
                  : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
              )}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-gray-200">
        <button
          onClick={() => logout()}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors w-full"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          Deconnexion
        </button>
      </div>
    </aside>
  );
}
