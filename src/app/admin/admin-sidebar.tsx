'use client';

import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { logout, stopImpersonation } from '@/lib/auth/actions';
import RoleSwitcher from '@/components/role-switcher';
import type { User } from 'next-auth';
import { ThemeToggle } from '@/components/theme-toggle';
import { PushNotificationSetup } from '@/components/push-notification-setup';
import {
  ChartBar,
  Users,
  Student,
  UsersThree,
  ClipboardText,
  Clock,
  FileText,
  Handshake,
  ChatCircleText,
  Medal,
  BookOpenText,
  Books,
  Archive,
  GearSix,
  SignOut,
  CaretLeft,
  CaretRight,
  Shield,
  Database,
  HardDrive,
  Desktop,
} from '@phosphor-icons/react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

export interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
}

export function getAdminNavItems(organisationType: 'coran' | 'arabe' | null): NavItem[] {
  const groupesLabel = organisationType === 'arabe' ? 'Classes' : 'Groupes';

  return [
    { href: '/admin/dashboard', label: 'Dashboard', icon: ChartBar },
    { href: '/admin/eleves', label: 'Élèves', icon: Users },
    { href: '/admin/professeurs', label: 'Professeurs', icon: Student },
    { href: '/admin/groupes', label: groupesLabel, icon: UsersThree },
    { href: '/admin/presences', label: 'Présences', icon: ClipboardText },
    { href: '/admin/heures-professeurs', label: 'Heures Prof', icon: Clock },
    { href: '/admin/inscriptions', label: 'Inscriptions', icon: FileText },
    { href: '/admin/prises-en-charge', label: 'Prises en charge', icon: Handshake },
    { href: '/admin/justifications', label: 'Justifications', icon: ChatCircleText },
    { href: '/admin/comportements', label: 'Comportement', icon: Medal },
    { href: '/admin/recitations', label: 'Récitations', icon: BookOpenText },
    { href: '/admin/devoirs', label: 'Devoirs', icon: Books },
    { href: '/admin/archives', label: 'Archives', icon: Archive },
    { href: '/admin/parametres', label: 'Paramètres', icon: GearSix },
  ];
}

const operateurNavItems: NavItem[] = [
  { href: '/admin/op-admins', label: 'Admins', icon: Shield },
  { href: '/admin/op-donnees', label: 'Données', icon: Users },
  { href: '/admin/op-base', label: 'Base de données', icon: Database },
  { href: '/admin/op-systeme', label: 'Système', icon: Desktop },
  { href: '/admin/op-sauvegardes', label: 'Sauvegardes', icon: HardDrive },
];

export function AdminSidebar({
  user,
  organisationType,
  isOperateur = false,
  impersonatedEmail = null,
}: {
  user: User;
  organisationType: 'coran' | 'arabe' | null;
  isOperateur?: boolean;
  impersonatedEmail?: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [isCollapsed, setIsCollapsed] = useState(false);

  const handleLogout = () => {
    startTransition(async () => {
      await logout();
    });
  };

  const navItems = getAdminNavItems(organisationType);

  const isActive = (href: string) => pathname === href || pathname?.startsWith(`${href}/`);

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
        <div className="w-8 h-8 rounded-lg bg-[#2dc5b2] flex items-center justify-center flex-shrink-0">
          <span
            className="text-white font-extrabold text-base leading-none"
            style={{ fontFamily: 'Georgia, serif', letterSpacing: '-0.5px' }}
          >
            M.
          </span>
        </div>
        {!isCollapsed && (
          <span className="text-sm font-bold text-gray-900 dark:text-white whitespace-nowrap">
            Mosquée Omar
          </span>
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

      {/* Bannière impersonation */}
      {isOperateur && impersonatedEmail && (
        <div className="px-3 py-2 bg-amber-50 dark:bg-amber-900/20 border-b border-amber-200 dark:border-amber-700">
          {!isCollapsed && (
            <p className="text-xs text-amber-800 dark:text-amber-300 font-medium truncate" title={impersonatedEmail}>
              Mode : {impersonatedEmail}
            </p>
          )}
          <form action={stopImpersonation} className={cn('mt-1', isCollapsed && 'flex justify-center')}>
            <button
              type="submit"
              className="text-xs text-amber-700 dark:text-amber-400 underline hover:text-amber-900"
              title="Quitter le mode admin"
            >
              {isCollapsed ? '✕' : 'Quitter'}
            </button>
          </form>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-1 min-h-0">
        <div className="space-y-0.5 px-2">
          {!isCollapsed && (
            <p className="px-1.5 pt-2 pb-1 text-[11px] font-semibold text-[#b0b7c3] uppercase tracking-[0.08em]">
              Gestion
            </p>
          )}
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-2.5 px-3.5 py-[9px] rounded-lg text-sm transition-all duration-150 mb-0.5',
                  active
                    ? 'bg-[#e8f8f7] text-[#2dc5b2] font-semibold'
                    : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-800 dark:hover:text-white font-normal',
                  isCollapsed && 'justify-center px-2'
                )}
                title={isCollapsed ? item.label : undefined}
              >
                <Icon
                  className={cn(
                    'h-[17px] w-[17px] flex-shrink-0',
                    active ? 'text-[#2dc5b2]' : 'text-[#9ca3af]'
                  )}
                />
                {!isCollapsed && <span>{item.label}</span>}
              </Link>
            );
          })}

          {isOperateur && (
            <>
              <div className={cn('my-2 border-t border-gray-200 dark:border-gray-700', isCollapsed && 'mx-1')} />
              {!isCollapsed && (
                <p className="px-1.5 pt-1 pb-1 text-[11px] font-semibold text-[#b0b7c3] uppercase tracking-[0.08em]">
                  Opérateur
                </p>
              )}
              {operateurNavItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'flex items-center gap-2.5 px-3.5 py-[9px] rounded-lg text-sm transition-all duration-150 mb-0.5',
                      active
                        ? 'bg-[#e8f8f7] text-[#2dc5b2] font-semibold'
                        : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-800 dark:hover:text-white font-normal',
                      isCollapsed && 'justify-center px-2'
                    )}
                    title={isCollapsed ? item.label : undefined}
                  >
                    <Icon
                      className={cn(
                        'h-[17px] w-[17px] flex-shrink-0',
                        active ? 'text-[#2dc5b2]' : 'text-[#9ca3af]'
                      )}
                    />
                    {!isCollapsed && <span>{item.label}</span>}
                  </Link>
                );
              })}
            </>
          )}
        </div>
      </nav>

      {/* Footer */}
      <div className="border-t border-gray-200 dark:border-gray-800">
        <div className={cn('px-3 py-3', isCollapsed && 'text-center')}>
          {!isCollapsed ? (
            <>
              <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{user.email}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{isOperateur ? 'Opérateur' : 'Administrateur'}</p>
            </>
          ) : (
            <div className="flex justify-center">
              <div className="h-8 w-8 rounded-full bg-[#e8f8f7] flex items-center justify-center">
                <span className="text-sm font-semibold text-[#2dc5b2]">
                  {user.email?.charAt(0).toUpperCase()}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className={cn('px-3 py-3 border-t border-gray-200 dark:border-gray-800 flex gap-2', isCollapsed && 'justify-center')}>
          <RoleSwitcher compact />
          <PushNotificationSetup />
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
            {!isCollapsed && <span className="ml-3">{isPending ? 'Déconnexion...' : 'Se déconnecter'}</span>}
          </Button>
        </div>
      </div>
    </div>
  );
}
