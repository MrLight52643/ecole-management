import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/actions';
import { AdminHeader } from './admin-header';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Vérifier l'authentification
  const user = await getCurrentUser();

  if (!user) {
    redirect('/login');
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      <AdminHeader user={user} />
      <main className="container mx-auto py-6 px-4">
        {children}
      </main>
    </div>
  );
}
