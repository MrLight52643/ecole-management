import { redirect } from 'next/navigation';
import { getCurrentUser, requireRole, getCurrentAccount } from '@/lib/auth/actions';
import { getCurrentUserOrganisationType, getCurrentUserOrganisationId } from '@/lib/helpers/organisation';
import { AdminSidebar } from './admin-sidebar';
import { getAdminNavLinks } from './admin-nav-items';
import { AdminMobileHeader } from './admin-mobile-header';
import { AppTopbar } from '@/components/app-topbar';
// Force dynamic rendering (utilise cookies pour auth)
export const dynamic = 'force-dynamic';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  await requireRole(['admin']);

  const organisationType = await getCurrentUserOrganisationType();
  const organisationId = await getCurrentUserOrganisationId();
  const account = await getCurrentAccount();

  return (
    <div className="flex h-screen bg-[#f5f6fa] dark:bg-gray-950">
      <AdminSidebar user={user} organisationType={organisationType} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <AdminMobileHeader user={user} organisationType={organisationType} profileHref={account ? `/admin/parametres/comptes/${account.id}` : undefined} />
        <AppTopbar navItems={getAdminNavLinks(organisationType)} userInitial={user.email?.charAt(0).toUpperCase()} userEmail={user.email ?? undefined} settingsHref="/admin/parametres" dashboardHref="/admin/dashboard" avatarGradientClass="from-green-500 to-green-700" profileHref={account ? `/admin/parametres/comptes/${account.id}` : undefined} />
        <main className="flex-1 overflow-y-auto bg-[#f5f6fa] dark:bg-gray-950">
          {/* key sur la filiere active : quand le super-admin bascule, tout le sous-arbre
              est remonte, sinon les composants qui chargent leurs donnees en useEffect
              continueraient d'afficher la filiere precedente */}
          <div key={organisationId ?? 'sans-organisation'} className="mx-auto py-6 px-6 md:py-7 md:px-8 max-w-[1400px]">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
