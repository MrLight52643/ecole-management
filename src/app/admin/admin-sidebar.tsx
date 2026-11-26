'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { logout } from '@/lib/auth/actions';
import RoleSwitcher from '@/components/role-switcher';
import type { User } from 'next-auth';
import { ThemeToggle } from '@/components/theme-toggle';
import { PushNotificationSetup } from '@/components/push-notification-setup';
import {
  ChartBar,
  Users,
  ClipboardText,
  FileText,
  BookOpenText,
  GearSix,
  SignOut,
  CaretLeft,
  CaretRight,
  Student,
  UsersThree,
  ChalkboardTeacher,
  HandHeart,
  Paperclip,
  CalendarX,
  Medal,
  BookOpen,
  PencilSimple,
  CalendarBlank,
  Archive,
  Bell,
  Exam,
  ChatCircleText,
} from '@phosphor-icons/react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { getAdminNavLinks, type AdminNavLink } from './admin-nav-items';

export interface NavItem extends AdminNavLink {
  icon: React.ElementType;
}

const ICONES: Record<string, React.ElementType> = {
  '/admin/dashboard': ChartBar,
  '/admin/presences': ClipboardText,
  '/admin/eleves': Users,
  '/admin/groupes': BookOpenText,
  '/admin/inscriptions': FileText,
  '/admin/parametres': GearSix,
};

const ICONES_ARABE: Record<string, React.ElementType> = {
  ...ICONES,
  '/admin/eleves': Student,
  '/admin/parents': UsersThree,
  '/admin/professeurs': ChalkboardTeacher,
  '/admin/prises-en-charge': HandHeart,
  '/admin/justifications': Paperclip,
  '/admin/absences-prevues': CalendarX,
  '/admin/comportements': Medal,
  '/admin/recitations': BookOpen,
  '/admin/devoirs': PencilSimple,
  '/admin/bilans': Exam,
  '/admin/messages-profs': ChatCircleText,
  '/admin/cycle-scolaire': CalendarBlank,
  '/admin/archives': Archive,
  '/admin/notifications': Bell,
};

export function getAdminNavItems(organisationType: 'coran' | 'arabe' | null): NavItem[] {
  const icones = organisationType === 'arabe' ? ICONES_ARABE : ICONES;
  return getAdminNavLinks(organisationType).map((lien) => ({ ...lien, icon: icones[lien.href] }));
}

export function AdminSidebar({ user, organisationType }: { user: User; organisationType: 'coran' | 'arabe' | null }) {
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [isCollapsed, setIsCollapsed] = useState(false);

  const handleLogout = () => {
    startTransition(async () => {
      await logout();
    });
  };

  const isActive = (item: NavItem) =>
    (item.match ?? [item.href]).some(
      (prefixe) => pathname === prefixe || pathname?.startsWith(`${prefixe}/`)
    );

  return (
    <div
      className={cn(
        'hidden md:flex flex-col h-screen bg-white dark:bg-gray-950 border-r border-gray-200 dark:border-gray-800 transition-all duration-200 flex-shrink-0 relative',
        isCollapsed ? 'w-[58px]' : 'w-[210px]'
      )}
    >
      {/* Logo */}
      <Link
        href="/admin/dashboard"
        className={cn(
          'flex items-center gap-2.5 px-5 py-5 flex-shrink-0',
          isCollapsed && 'justify-center px-3'
        )}
      >
        <div className="w-[34px] h-[34px] rounded-[9px] bg-[#22c55e] flex items-center justify-center flex-shrink-0">
          <span
            className="text-white font-extrabold text-base leading-none"
            style={{ fontFamily: 'serif', letterSpacing: '0' }}
          >
            م
          </span>
        </div>
        {!isCollapsed && (
          <div className="overflow-hidden">
            <div className="text-sm font-bold text-gray-900 dark:text-white whitespace-nowrap leading-tight">Mosquée Omar</div>
            <div className="text-[11px] text-gray-500 dark:text-gray-400">Administration</div>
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
        <div className="px-2 space-y-0.5">
          {getAdminNavItems(organisationType).map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-2.5 px-3.5 py-[8px] rounded-lg text-[13.5px] transition-all duration-150',
                  active
                    ? 'bg-[#f0fdf4] text-[#22c55e] font-semibold'
                    : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-800 dark:hover:text-white font-normal',
                  isCollapsed && 'justify-center px-2'
                )}
                title={isCollapsed ? item.label : undefined}
              >
                <Icon
                  className={cn(
                    'h-[15px] w-[15px] flex-shrink-0',
                    active ? 'text-[#22c55e]' : 'text-[#9ca3af]'
                  )}
                />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </div>
      </nav>

    </div>
  );
}
