'use client';

import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useTransition, useState } from 'react';
import { Button } from '@/components/ui/button';
import { logout } from '@/lib/auth/actions';
import RoleSwitcher from '@/components/role-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import { PushNotificationSetup } from '@/components/push-notification-setup';
import {
  ChartBar,
  Users,
  BookOpen,
  BookOpenText,
  FileText,
  GearSix,
  SignOut,
  CaretLeft,
  CaretRight,
} from '@phosphor-icons/react';
import { cn } from '@/lib/utils';

export interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
}

// Exporter les items de navigation pour le menu mobile
export const parentNavItems: NavItem[] = [
  { href: '/parent/dashboard', label: 'Dashboard', icon: ChartBar },
  { href: '/parent/enfants', label: 'Mes enfants', icon: Users },
  { href: '/parent/recitations', label: 'Récitations', icon: BookOpenText },
  { href: '/parent/devoirs', label: 'Devoirs', icon: BookOpen },
  { href: '/parent/justifications', label: 'Justifications', icon: FileText },
  { href: '/parent/parametres', label: 'Paramètres', icon: GearSix },
];

export default function ParentSidebar() {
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

  const isActive = (href: string) => {
    if (href === '/parent/dashboard') {
      return pathname === href;
    }
    return pathname.startsWith(href);
  };

  return (
    <div
      className={cn(
        'hidden md:flex flex-col h-screen bg-white dark:bg-black border-r border-gray-200 dark:border-white transition-all duration-300',
        isCollapsed ? 'w-20' : 'w-64'
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between h-16 px-4 border-b border-gray-200 dark:border-white">
        {!isCollapsed && (
          <Link href="/parent/dashboard" className="flex items-center space-x-2">
            <span className="text-2xl">👨‍👩‍👧‍👦</span>
            <h1 className="text-lg font-bold text-gray-900 dark:text-white">Espace Parent</h1>
          </Link>
        )}
        {isCollapsed && (
          <Link href="/parent/dashboard" className="flex items-center justify-center w-full">
            <span className="text-2xl">👨‍👩‍👧‍👦</span>
          </Link>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIsCollapsed(!isCollapsed)}
          className={cn('p-1', isCollapsed && 'absolute right-2')}
        >
          {isCollapsed ? (
            <CaretRight className="h-4 w-4" weight="bold" />
          ) : (
            <CaretLeft className="h-4 w-4" weight="bold" />
          )}
        </Button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4 min-h-0">
        <div className="space-y-1 px-3">
          {parentNavItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                  active
                    ? 'bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-400'
                    : 'text-gray-700 dark:text-white hover:bg-gray-100 dark:hover:bg-gray-900 hover:text-gray-900 dark:hover:text-white',
                  isCollapsed && 'justify-center'
                )}
                title={isCollapsed ? item.label : undefined}
              >
                <Icon className={cn('h-5 w-5 flex-shrink-0', active && 'text-purple-700 dark:text-purple-400')} />
                {!isCollapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Footer */}
      <div className="border-t border-gray-200 dark:border-white">
        {/* User Info */}
        <div className={cn('px-3 py-3 border-t border-gray-200 dark:border-white', isCollapsed && 'text-center')}>
          {!isCollapsed ? (
            <>
              <p className="text-sm font-medium text-gray-900 dark:text-white">Parent</p>
              <p className="text-xs text-gray-500 dark:text-white">Espace Famille</p>
            </>
          ) : (
            <div className="flex justify-center">
              <div className="h-8 w-8 rounded-full bg-purple-100 dark:bg-purple-900/20 flex items-center justify-center">
                <span className="text-sm font-medium text-purple-700 dark:text-purple-400">P</span>
              </div>
            </div>
          )}
        </div>

        {/* Actions (Role Switcher + Notifications + Theme) */}
        <div className={cn('px-3 py-3 border-t border-gray-200 dark:border-white flex gap-2', isCollapsed && 'justify-center')}>
          <RoleSwitcher compact />
          <PushNotificationSetup />
          <ThemeToggle />
        </div>

        {/* Logout Button */}
        <div className="px-3 py-3 border-t border-gray-200 dark:border-white">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            disabled={isPending}
            className={cn(
              'w-full justify-start text-gray-700 dark:text-white hover:bg-gray-100 dark:hover:bg-gray-900 hover:text-gray-900 dark:hover:text-white',
              isCollapsed && 'justify-center px-2'
            )}
            title={isCollapsed ? 'Se déconnecter' : undefined}
          >
            <SignOut className="h-5 w-5 flex-shrink-0" weight="bold" />
            {!isCollapsed && <span className="ml-3">{isPending ? 'Déconnexion...' : 'Se déconnecter'}</span>}
          </Button>
        </div>
      </div>
    </div>
  );
}
