'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { SignOut } from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { MobileNav } from '@/components/mobile-nav';
import { ThemeToggle } from '@/components/theme-toggle';
import { PushNotificationSetup } from '@/components/push-notification-setup';
import RoleSwitcher from '@/components/role-switcher';
import { logout } from '@/lib/auth/actions';
import { getAdminNavItems } from './admin-sidebar';
import type { User } from '@supabase/supabase-js';

interface AdminMobileHeaderProps {
  user: User;
  organisationType: 'coran' | 'arabe' | null;
}

export function AdminMobileHeader({ user, organisationType }: AdminMobileHeaderProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleLogout = () => {
    startTransition(async () => {
      const result = await logout();
      if (result.success) {
        router.push('/login');
        router.refresh();
      }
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
            <PushNotificationSetup />
            <ThemeToggle />
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleLogout}
            disabled={isPending}
            className="w-full justify-start mt-2"
          >
            <SignOut className="h-4 w-4 mr-2" weight="bold" />
            {isPending ? 'Déconnexion...' : 'Se déconnecter'}
          </Button>
        </div>
      </MobileNav>

      <Link href="/admin/dashboard" className="flex items-center gap-2 flex-1">
        <span className="text-xl">🕌</span>
        <span className="font-semibold text-gray-900 dark:text-white">Admin</span>
      </Link>

      <div className="flex items-center gap-1">
        <ThemeToggle />
      </div>
    </header>
  );
}
