import { redirect } from 'next/navigation';
import { getCurrentUser, requireRole } from '@/lib/auth/actions';
import { getCurrentUserOrganisationType } from '@/lib/helpers/organisation';
import { AdminSidebar, getAdminNavItems } from './admin-sidebar';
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

  return (
    <div className="flex h-screen bg-[#f5f6fa] dark:bg-gray-950">
      <AdminSidebar user={user} organisationType={organisationType} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <AdminMobileHeader user={user} organisationType={organisationType} />
        <AppTopbar navItems={getAdminNavItems(organisationType).map(({ href, label }) => ({ href, label }))} userInitial={user.email?.charAt(0).toUpperCase()} userEmail={user.email ?? undefined} settingsHref="/admin/parametres" dashboardHref="/admin/dashboard" />
        <main className="flex-1 overflow-y-auto bg-[#f5f6fa] dark:bg-gray-950">
          <div className="container mx-auto py-4 md:py-6 px-4 max-w-7xl">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
