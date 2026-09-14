'use client';

import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useTransition, useState } from 'react';
import { Button } from '@/components/ui/button';
import { logout } from '@/lib/auth/actions';
import RoleSwitcher from '@/components/role-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import {
  ChartBar,
  ClipboardText,
  Users,
  BookOpenText,
  Medal,
  GearSix,
  SignOut,
  CaretLeft,
  CaretRight,
  BookOpen,
  CheckSquare,
  CalendarX,
  VideoCamera,
} from '@phosphor-icons/react';
import { cn } from '@/lib/utils';

export interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
}

export const profNavItems: NavItem[] = [
  { href: '/prof/dashboard', label: 'Dashboard', icon: ChartBar },
  { href: '/prof/appel', label: "Faire l'appel", icon: CheckSquare },
  { href: '/prof/eleves', label: 'Mes élèves', icon: Users },
  { href: '/prof/recitations', label: 'Récitations', icon: BookOpenText },
  { href: '/prof/comportement', label: 'Comportement', icon: Medal },
  { href: '/prof/devoirs', label: 'Devoirs', icon: BookOpen },
  { href: '/prof/reunions', label: 'Réunions', icon: VideoCamera },
  { href: '/prof/presences', label: 'Présences', icon: ClipboardText },
  { href: '/prof/absences-prevues', label: 'Absences annoncées', icon: CalendarX },
  { href: '/prof/parametres', label: 'Paramètres', icon: GearSix },
];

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

  const isActive = (href: string) => {
    if (href === '/prof/dashboard') return pathname === href;
    return pathname.startsWith(href);
  };

  return (
    <div
      className={cn(
        'hidden md:flex flex-col h-screen bg-white dark:bg-gray-950 border-r border-gray-200 dark:border-gray-800 transition-all duration-200 flex-shrink-0 relative',
        isCollapsed ? 'w-[58px]' : 'w-[210px]'
      )}
    >
      {/* Logo */}
      <Link
        href="/prof/dashboard"
        className={cn(
          'flex items-center gap-2.5 px-5 py-5 flex-shrink-0',
          isCollapsed && 'justify-center px-3'
        )}
      >
        <div className="w-[34px] h-[34px] rounded-[9px] bg-[#22c55e] flex items-center justify-center flex-shrink-0">
          <span
            className="text-white font-extrabold text-base leading-none"
            style={{ fontFamily: 'serif' }}
          >
            م
          </span>
        </div>
        {!isCollapsed && (
          <div className="overflow-hidden">
            <div className="text-sm font-bold text-gray-900 dark:text-white whitespace-nowrap leading-tight">Mosquée Omar</div>
            <div className="text-[11px] text-gray-500 dark:text-gray-400">Enseignant</div>
          </div>
        )}
      </Link>

      {/* Toggle */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="absolute top-6 -right-3 w-6 h-6 rounded-full bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 flex items-center justify-center shadow-sm text-gray-400 hover:bg-gray-50 z-10 cursor-pointer"
      >
        {isCollapsed ? (
          <CaretRight className="h-3 w-3" weight="bold" />
        ) : (
          <CaretLeft className="h-3 w-3" weight="bold" />
        )}
      </button>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-1 min-h-0">
        <div className="space-y-0.5 px-2">
          {!isCollapsed && (
            <p className="px-1.5 pt-2 pb-1 text-[10.5px] font-semibold text-[#b0b7c3] uppercase tracking-[0.07em]">
              Gestion
            </p>
          )}
          {profNavItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-2.5 px-3.5 py-[9px] rounded-lg text-sm transition-all duration-150 mb-0.5',
                  active
                    ? 'bg-[#f0fdf4] text-[#22c55e] font-semibold'
                    : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-800 dark:hover:text-white font-normal',
                  isCollapsed && 'justify-center px-2'
                )}
                title={isCollapsed ? item.label : undefined}
              >
                <Icon
                  className={cn(
                    'h-[17px] w-[17px] flex-shrink-0',
                    active ? 'text-[#22c55e]' : 'text-[#9ca3af]'
                  )}
                />
                {!isCollapsed && (
                  <span className="whitespace-nowrap overflow-hidden text-ellipsis">{item.label}</span>
                )}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Footer */}
      <div className="border-t border-gray-200 dark:border-gray-800">
        <div className={cn('px-3 py-3', isCollapsed && 'text-center')}>
          {!isCollapsed ? (
            <>
              <p className="text-sm font-medium text-gray-900 dark:text-white">Professeur</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Mode Enseignant</p>
            </>
          ) : (
            <div className="flex justify-center">
              <div className="h-8 w-8 rounded-full bg-[#f0fdf4] flex items-center justify-center">
                <span className="text-sm font-semibold text-[#22c55e]">P</span>
              </div>
            </div>
          )}
        </div>

        <div className={cn('px-3 py-3 border-t border-gray-200 dark:border-gray-800 flex gap-2', isCollapsed && 'justify-center')}>
          <RoleSwitcher compact />
          <ThemeToggle />
        </div>

        <div className="px-3 py-3 border-t border-gray-200 dark:border-gray-800">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            disabled={isPending}
            className={cn(
              'w-full justify-start text-gray-500 hover:bg-gray-100 hover:text-gray-900',
              isCollapsed && 'justify-center px-2'
            )}
            title={isCollapsed ? 'Se déconnecter' : undefined}
          >
            <SignOut className="h-5 w-5 flex-shrink-0" weight="bold" />
            {!isCollapsed && (
              <span className="ml-3">{isPending ? 'Déconnexion...' : 'Se déconnecter'}</span>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
