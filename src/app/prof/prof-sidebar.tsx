'use client';

import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useTransition, useState } from 'react';
import { Button } from '@/components/ui/button';
import { logout } from '@/lib/auth/actions';
import RoleSwitcher from '@/components/role-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import {
  LayoutDashboard,
  ClipboardCheck,
  Users,
  BookOpen,
  Star,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  FileCheck,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
}

export default function ProfSidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [isCollapsed, setIsCollapsed] = useState(false);

  const handleLogout = () => {
    startTransition(async () => {
      await logout();
      router.push('/login');
      router.refresh();
    });
  };

  const navItems: NavItem[] = [
    { href: '/prof/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/prof/appel', label: 'Faire l\'appel', icon: ClipboardCheck },
    { href: '/prof/eleves', label: 'Mes élèves', icon: Users },
    { href: '/prof/recitations', label: 'Récitations', icon: BookOpen },
    { href: '/prof/comportement', label: 'Comportement', icon: Star },
    { href: '/prof/presences', label: 'Présences', icon: ClipboardCheck },
    { href: '/prof/parametres', label: 'Paramètres', icon: Settings },
  ];

  const isActive = (href: string) => {
    if (href === '/prof/dashboard') {
      return pathname === href;
    }
    return pathname.startsWith(href);
  };

  return (
    <div
      className={cn(
        'flex flex-col h-screen bg-white dark:bg-slate-900 border-r border-gray-200 dark:border-slate-700 transition-all duration-300',
        isCollapsed ? 'w-20' : 'w-64'
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between h-16 px-4 border-b border-gray-200 dark:border-slate-700">
        {!isCollapsed && (
          <Link href="/prof/dashboard" className="flex items-center space-x-2">
            <span className="text-2xl">🏫</span>
            <h1 className="text-lg font-bold text-gray-900 dark:text-white">Mosquée Omar </h1>
          </Link>
        )}
        {isCollapsed && (
          <Link href="/prof/dashboard" className="flex items-center justify-center w-full">
            <span className="text-2xl">🏫</span>
          </Link>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIsCollapsed(!isCollapsed)}
          className={cn('p-1', isCollapsed && 'absolute right-2')}
        >
          {isCollapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </Button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4">
        <div className="space-y-1 px-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                  active
                    ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400'
                    : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-gray-900 dark:hover:text-white',
                  isCollapsed && 'justify-center'
                )}
                title={isCollapsed ? item.label : undefined}
              >
                <Icon className={cn('h-5 w-5 flex-shrink-0', active && 'text-blue-700 dark:text-blue-400')} />
                {!isCollapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Footer */}
      <div className="border-t border-gray-200 dark:border-slate-700">
        {/* Role Switcher */}
        {!isCollapsed && (
          <div className="px-3 py-3">
            <RoleSwitcher />
          </div>
        )}

        {/* User Info */}
        <div className={cn('px-3 py-3 border-t border-gray-200 dark:border-slate-700', isCollapsed && 'text-center')}>
          {!isCollapsed ? (
            <>
              <p className="text-sm font-medium text-gray-900 dark:text-white">Professeur</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Mode Enseignant</p>
            </>
          ) : (
            <div className="flex justify-center">
              <div className="h-8 w-8 rounded-full bg-blue-100 dark:bg-blue-900/20 flex items-center justify-center">
                <span className="text-sm font-medium text-blue-700 dark:text-blue-400">P</span>
              </div>
            </div>
          )}
        </div>

        {/* Theme Toggle */}
        <div className="px-3 py-3 border-t border-gray-200 dark:border-slate-700">
          <div className={cn('flex', isCollapsed ? 'justify-center' : 'justify-start')}>
            <ThemeToggle />
            {!isCollapsed && <span className="ml-3 text-sm text-gray-700 dark:text-gray-300 self-center">Mode sombre</span>}
          </div>
        </div>

        {/* Logout Button */}
        <div className="px-3 py-3 border-t border-gray-200 dark:border-slate-700">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            disabled={isPending}
            className={cn(
              'w-full justify-start text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-gray-900 dark:hover:text-white',
              isCollapsed && 'justify-center px-2'
            )}
            title={isCollapsed ? 'Se déconnecter' : undefined}
          >
            <LogOut className="h-5 w-5 flex-shrink-0" />
            {!isCollapsed && <span className="ml-3">{isPending ? 'Déconnexion...' : 'Se déconnecter'}</span>}
          </Button>
        </div>
      </div>
    </div>
  );
}
