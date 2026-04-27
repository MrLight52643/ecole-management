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

// Exporter les items de navigation pour le menu mobile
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

export function AdminSidebar({ user, organisationType, isOperateur = false, impersonatedEmail = null }: { user: User; organisationType: 'coran' | 'arabe' | null; isOperateur?: boolean; impersonatedEmail?: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [isCollapsed, setIsCollapsed] = useState(false);

  const handleLogout = () => {
    startTransition(async () => {
      await logout();
    });
  };

  // Utiliser la fonction exportée pour les navItems
  const navItems = getAdminNavItems(organisationType);

  const isActive = (href: string) => {
    return pathname === href || pathname?.startsWith(`${href}/`);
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
          <Link href="/admin/dashboard" className="flex items-center space-x-2">
            <span className="text-2xl">🕌</span>
            <h1 className="text-lg font-bold text-gray-900 dark:text-white">Mosquée Omar</h1>
          </Link>
        )}
        {isCollapsed && (
          <Link href="/admin/dashboard" className="flex items-center justify-center w-full">
            <span className="text-2xl">🕌</span>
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
      <nav className="flex-1 overflow-y-auto py-4 min-h-0">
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
                    ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400'
                    : 'text-gray-700 dark:text-white hover:bg-gray-100 dark:hover:bg-gray-900 hover:text-gray-900 dark:hover:text-white',
                  isCollapsed && 'justify-center'
                )}
                title={isCollapsed ? item.label : undefined}
              >
                <Icon className={cn('h-5 w-5 flex-shrink-0', active && 'text-green-700 dark:text-green-400')} />
                {!isCollapsed && <span>{item.label}</span>}
              </Link>
            );
          })}

          {isOperateur && (
            <>
              <div className={cn('my-2 border-t border-gray-200 dark:border-gray-700', isCollapsed && 'mx-1')} />
              {!isCollapsed && (
                <p className="px-3 py-1 text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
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
                      'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                      active
                        ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400'
                        : 'text-gray-700 dark:text-white hover:bg-gray-100 dark:hover:bg-gray-900 hover:text-gray-900 dark:hover:text-white',
                      isCollapsed && 'justify-center'
                    )}
                    title={isCollapsed ? item.label : undefined}
                  >
                    <Icon className={cn('h-5 w-5 flex-shrink-0', active && 'text-emerald-700 dark:text-emerald-400')} />
                    {!isCollapsed && <span>{item.label}</span>}
                  </Link>
                );
              })}
            </>
          )}
        </div>
      </nav>

      {/* Footer */}
      <div className="border-t border-gray-200 dark:border-white">
        {/* User Info */}
        <div className={cn('px-3 py-3 border-t border-gray-200 dark:border-white', isCollapsed && 'text-center')}>
          {!isCollapsed ? (
            <>
              <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{user.email}</p>
              <p className="text-xs text-gray-500 dark:text-white">{isOperateur ? 'Opérateur' : 'Administrateur'}</p>
            </>
          ) : (
            <div className="flex justify-center">
              <div className="h-8 w-8 rounded-full bg-green-100 dark:bg-green-900/20 flex items-center justify-center">
                <span className="text-sm font-medium text-green-700 dark:text-green-400">
                  {user.email?.charAt(0).toUpperCase()}
                </span>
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
