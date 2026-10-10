'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { SignOut, UserCircle, Gear } from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { MobileNav } from '@/components/mobile-nav';
import { RefreshButton } from '@/components/refresh-button';
import { ThemeToggle } from '@/components/theme-toggle';
import { PushNotificationSetup } from '@/components/push-notification-setup';
import RoleSwitcher from '@/components/role-switcher';
import OrganisationSwitcher from '@/components/organisation-switcher';
import type { OrganisationOption } from '@/lib/constants/super-admin';
import { logout } from '@/lib/auth/actions';
import { getAdminNavItems } from './admin-sidebar';
import { BoutonPalette } from '@/components/command-palette';
import type { User } from 'next-auth';

interface AdminMobileHeaderProps {
  user: User;
  profileHref?: string;
  organisations: OrganisationOption[];
  organisationActive: string | null;
  organisationType: 'coran' | 'arabe' | null;
}

export function AdminMobileHeader({ user, profileHref, organisations, organisationActive, organisationType }: AdminMobileHeaderProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleLogout = () => {
    startTransition(async () => {
      await logout();
    });
  };

  const navItems = getAdminNavItems(organisationType);

  return (
    <header className="sticky top-0 z-50 flex h-14 items-center gap-4 border-b bg-white dark:bg-gray-950 border-gray-200 dark:border-gray-800 px-4 md:hidden shadow-sm dark:shadow-gray-900">
      <MobileNav navItems={navItems} title="Mosquée Omar" emoji="🕌">
        {/* Footer du drawer */}
        <div className="space-y-3">
          <p className="text-sm font-medium truncate text-gray-900 dark:text-white">{user.email}</p>
          <p className="text-xs text-gray-600 dark:text-gray-400">Administrateur</p>

          <div className="flex items-center gap-2 pt-2">
            <RoleSwitcher compact />
            <OrganisationSwitcher organisations={organisations} organisationActive={organisationActive} />
            <PushNotificationSetup />
            <ThemeToggle />
          </div>

          <div className="flex flex-col gap-1 pt-1">
            {profileHref && (
              <Link
                href={profileHref}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                <UserCircle className="h-4 w-4" />
                Profil
              </Link>
            )}
            <Link
              href="/admin/parametres"
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              <Gear className="h-4 w-4" />
              Paramètres
            </Link>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleLogout}
            disabled={isPending}
            className="w-full justify-start"
          >
            <SignOut className="h-4 w-4 mr-2" weight="bold" />
            {isPending ? 'Déconnexion...' : 'Se déconnecter'}
          </Button>
        </div>
      </MobileNav>

      <RefreshButton inline />

      <Link href="/admin/dashboard" className="flex items-center gap-2 flex-1">
        <span className="text-xl">🕌</span>
        <span className="font-semibold text-gray-900 dark:text-white">Admin</span>
      </Link>

      <div className="flex items-center gap-1">
        <BoutonPalette />
        <ThemeToggle />
      </div>
    </header>
  );
}
