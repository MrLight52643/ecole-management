import { requireRole, getCurrentUser } from '@/lib/auth/actions';
import { getCurrentUserOrganisationType } from '@/lib/helpers/organisation';
import ProfSidebar from './prof-sidebar';
import { profNavLinks } from './prof-nav-items';
import { ProfMobileHeader } from './prof-mobile-header';
import { ProfTabs } from './prof-tabs';
import { AppTopbar } from '@/components/app-topbar';
import { AppelSync } from '@/components/presences/appel-sync';
import { getEtatMaintenance } from '@/lib/actions/maintenance';
import { MaintenanceScreen } from '@/components/maintenance-screen';

// Force dynamic rendering (utilise cookies pour auth)
export const dynamic = 'force-dynamic';

export default async function ProfLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireRole(['professeur']);

  const maintenance = await getEtatMaintenance();
  if (maintenance.enCours && !maintenance.estResponsable) {
    return <MaintenanceScreen fin={maintenance.fin} message={maintenance.message} />;
  }
  const user = await getCurrentUser();
  const organisationType = await getCurrentUserOrganisationType();
  const userInitial = user?.email?.charAt(0).toUpperCase();

  return (
    <div className="flex h-screen bg-[#f5f6fa] dark:bg-gray-950">
      <ProfSidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <ProfMobileHeader />
        <AppTopbar navItems={profNavLinks} userInitial={userInitial} userEmail={user?.email ?? undefined} settingsHref="/prof/parametres" dashboardHref="/prof/dashboard" avatarGradientClass="from-green-500 to-green-700" />
        <ProfTabs organisationType={organisationType} />
        <AppelSync />
        <main className="flex-1 overflow-y-auto bg-[#f5f6fa] dark:bg-gray-950">
          <div className="container mx-auto py-4 md:py-6 px-4 max-w-7xl">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
