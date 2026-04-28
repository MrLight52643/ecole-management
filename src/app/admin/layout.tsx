import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser, requireRole } from '@/lib/auth/actions';
import { getCurrentUserOrganisationType } from '@/lib/helpers/organisation';
import { AdminSidebar, getAdminNavItems } from './admin-sidebar';
import { AdminMobileHeader } from './admin-mobile-header';
import { AppTopbar } from '@/components/app-topbar';
import { logger } from '@/lib/utils/logger';

// Force dynamic rendering (utilise cookies pour auth)
export const dynamic = 'force-dynamic';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const layoutStart = Date.now();
  logger.log('🏗️  [ADMIN LAYOUT] START');

  // Vérifier l'authentification
  logger.log('🔐 [ADMIN LAYOUT] Checking authentication...');
  const authStart = Date.now();
  const user = await getCurrentUser();
  logger.log(`⏱️  [ADMIN LAYOUT] getCurrentUser took ${Date.now() - authStart}ms`);

  if (!user) {
    logger.log('⚠️  [ADMIN LAYOUT] No user, redirecting to login');
    redirect('/login');
  }

  // Vérifier que l'utilisateur est admin
  logger.log('🔐 [ADMIN LAYOUT] Checking admin role...');
  const roleStart = Date.now();
  await requireRole(['admin']);
  logger.log(`⏱️  [ADMIN LAYOUT] requireRole took ${Date.now() - roleStart}ms`);

  // Récupérer le type d'organisation
  const organisationType = await getCurrentUserOrganisationType();

  // Détecter l'impersonation active
  let impersonatedEmail: string | null = null;
  if (user.isOperateur) {
    try {
      const cookieStore = await cookies();
      const raw = cookieStore.get('op_impersonate')?.value;
      if (raw) impersonatedEmail = JSON.parse(raw).email || null;
    } catch {}
  }

  logger.log(`✅ [ADMIN LAYOUT] DONE in ${Date.now() - layoutStart}ms`);

  return (
    <div className="flex h-screen bg-[#f5f6fa] dark:bg-gray-950">
      <AdminSidebar user={user} organisationType={organisationType} isOperateur={user.isOperateur ?? false} impersonatedEmail={impersonatedEmail} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <AdminMobileHeader user={user} organisationType={organisationType} isOperateur={user.isOperateur ?? false} />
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
