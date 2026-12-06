'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import {
  SignOut,
  ChartBar,
  Users,
  BookOpenText,
  FileText,
  GearSix,
  VideoCamera,
  ChatCircleDots,
} from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { MobileNav } from '@/components/mobile-nav';
import { RefreshButton } from '@/components/refresh-button';
import { ThemeToggle } from '@/components/theme-toggle';
import RoleSwitcher from '@/components/role-switcher';
import { PushNotificationSetup } from '@/components/push-notification-setup';
import { logout } from '@/lib/auth/actions';
import { PointDirect } from '@/components/reunions/point-direct';
import { parentNavItems } from './parent-nav-items';

const iconByHref: Record<string, React.ElementType> = {
  '/parent/dashboard': ChartBar,
  '/parent/enfants': Users,
  '/parent/recitations': BookOpenText,
  '/parent/messages': ChatCircleDots,
  '/parent/reunions': VideoCamera,
  '/parent/justifications': FileText,
  '/parent/parametres': GearSix,
};

const parentNavItemsWithIcons = parentNavItems.map((item) => ({
  ...item,
  icon: iconByHref[item.href],
  badge: item.href === '/parent/reunions' ? <PointDirect /> : undefined,
}));

export function ParentMobileHeader() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleLogout = () => {
    startTransition(async () => {
      await logout();
      router.push('/login');
      router.refresh();
    });
  };

  return (
    <header className="sticky top-0 z-50 flex h-14 items-center gap-4 border-b bg-white dark:bg-gray-950 border-gray-200 dark:border-gray-800 px-4 md:hidden shadow-sm dark:shadow-gray-900">
      <MobileNav navItems={parentNavItemsWithIcons} title="Espace Parent" emoji="👨‍👩‍👧‍👦" triggerBadge={<PointDirect />}>
        {/* Footer du drawer */}
        <div className="space-y-3">
          <p className="text-sm font-medium text-gray-900 dark:text-white">Parent</p>
          <p className="text-xs text-gray-600 dark:text-gray-400">Espace Famille</p>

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

      <RefreshButton inline />

      <Link href="/parent/dashboard" className="flex items-center gap-2 flex-1">
        <span className="text-xl">👨‍👩‍👧‍👦</span>
        <span className="font-semibold text-gray-900 dark:text-white">Parent</span>
      </Link>

      <div className="flex items-center gap-1">
        <ThemeToggle />
      </div>
    </header>
  );
}
