import { redirect } from 'next/navigation';
import { getCurrentUser, requireRole } from '@/lib/auth/actions';
import { AdminHeader } from './admin-header';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const layoutStart = Date.now();
  console.log('🏗️  [ADMIN LAYOUT] START');

  // Vérifier l'authentification
  console.log('🔐 [ADMIN LAYOUT] Checking authentication...');
  const authStart = Date.now();
  const user = await getCurrentUser();
  console.log(`⏱️  [ADMIN LAYOUT] getCurrentUser took ${Date.now() - authStart}ms`);

  if (!user) {
    console.log('⚠️  [ADMIN LAYOUT] No user, redirecting to login');
    redirect('/login');
  }

  // Vérifier que l'utilisateur est admin
  console.log('🔐 [ADMIN LAYOUT] Checking admin role...');
  const roleStart = Date.now();
  await requireRole(['admin']);
  console.log(`⏱️  [ADMIN LAYOUT] requireRole took ${Date.now() - roleStart}ms`);

  console.log(`✅ [ADMIN LAYOUT] DONE in ${Date.now() - layoutStart}ms`);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      <AdminHeader user={user} />
      <main className="container mx-auto py-6 px-4">
        {children}
      </main>
    </div>
  );
}
