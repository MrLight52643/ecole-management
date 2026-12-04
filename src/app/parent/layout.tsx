import { requireRole, getCurrentUser } from '@/lib/auth/actions';
import ParentSidebar from './parent-sidebar';
import { parentNavItems } from './parent-nav-items';
import { ParentMobileHeader } from './parent-mobile-header';
import { ParentTabs } from './parent-tabs';
import { AppTopbar } from '@/components/app-topbar';
import { NotificationsSeenTracker } from '@/components/notifications-seen-tracker';
import { getEtatMaintenance } from '@/lib/actions/maintenance';
import { MaintenanceScreen } from '@/components/maintenance-screen';
import { parentAEnfantCoran } from '@/lib/actions/poemes';

// Force dynamic rendering (utilise cookies pour auth)
export const dynamic = 'force-dynamic';

export default async function ParentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireRole(['parent']);

  const maintenance = await getEtatMaintenance();
  if (maintenance.enCours && !maintenance.estResponsable) {
    return <MaintenanceScreen fin={maintenance.fin} message={maintenance.message} />;
  }
  const [user, aEnfantCoran] = await Promise.all([getCurrentUser(), parentAEnfantCoran()]);
  const userInitial = user?.email?.charAt(0).toUpperCase();

  return (
    <div className="flex h-screen bg-[#f5f6fa] dark:bg-gray-950">
      <NotificationsSeenTracker />
      <ParentSidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <ParentMobileHeader />
        <AppTopbar navItems={parentNavItems} userInitial={userInitial} userEmail={user?.email ?? undefined} settingsHref="/parent/parametres" dashboardHref="/parent/dashboard" avatarGradientClass="from-green-500 to-green-700" />
        <ParentTabs aEnfantCoran={aEnfantCoran} />
        <main className="flex-1 overflow-y-auto bg-[#f5f6fa] dark:bg-gray-950">
          <div className="container mx-auto py-4 md:py-6 px-4 max-w-7xl">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
