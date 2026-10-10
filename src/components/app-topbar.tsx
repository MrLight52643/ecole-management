'use client';

import { usePathname } from 'next/navigation';
import { User } from '@phosphor-icons/react';
import { PushNotificationSetup } from '@/components/push-notification-setup';
import { AccountSheet } from '@/components/account-sheet';
import { RefreshButton } from '@/components/refresh-button';
import RoleSwitcher from '@/components/role-switcher';
import OrganisationSwitcher from '@/components/organisation-switcher';
import type { OrganisationOption } from '@/lib/constants/super-admin';

interface AppTopbarProps {
  navItems: { href: string; label: string; match?: string[] }[];
  userInitial?: string;
  userEmail?: string;
  settingsHref?: string;
  dashboardHref?: string;
  avatarGradientClass?: string;
  profileHref?: string;
  organisations?: OrganisationOption[];
  organisationActive?: string | null;
  actions?: React.ReactNode;
}

export function AppTopbar({
  navItems,
  userInitial,
  userEmail,
  settingsHref,
  dashboardHref,
  avatarGradientClass = 'from-amber-400 to-red-500',
  profileHref,
  organisations = [],
  organisationActive = null,
  actions,
}: AppTopbarProps) {
  const pathname = usePathname();

  const match = navItems
    .flatMap(item => (item.match ?? [item.href]).map(prefixe => ({ prefixe, label: item.label })))
    .sort((a, b) => b.prefixe.length - a.prefixe.length)
    .find(item => pathname === item.prefixe || pathname.startsWith(item.prefixe + '/'));

  const title = match?.label ?? 'Tableau de Bord';

  const avatarElement = (
    <div className={`w-[34px] h-[34px] rounded-full bg-gradient-to-br ${avatarGradientClass} flex items-center justify-center border-2 border-gray-100 overflow-hidden hover:opacity-85 transition-opacity cursor-pointer`}>
      {userInitial ? (
        <span className="text-white font-semibold text-sm leading-none">{userInitial}</span>
      ) : (
        <User size={18} color="white" />
      )}
    </div>
  );

  return (
    <div className="hidden md:flex items-center justify-between h-[58px] px-7 bg-white dark:bg-gray-950 border-b border-gray-200 dark:border-gray-800 flex-shrink-0">
      <div className="flex items-center gap-2">
        <RefreshButton inline />
        <h1 className="text-[22px] font-bold text-gray-900 dark:text-white">{title}</h1>
      </div>
      <div className="flex items-center gap-3">
        {actions}
        <RoleSwitcher compact />
        <OrganisationSwitcher organisations={organisations} organisationActive={organisationActive} />
        <PushNotificationSetup />
        {dashboardHref && settingsHref ? (
          <AccountSheet
            userEmail={userEmail}
            userInitial={userInitial}
            dashboardHref={dashboardHref}
            settingsHref={settingsHref}
            profileHref={profileHref}
          >
            {avatarElement}
          </AccountSheet>
        ) : (
          avatarElement
        )}
      </div>
    </div>
  );
}
