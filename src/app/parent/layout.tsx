import { requireRole } from '@/lib/auth/actions';
import ParentSidebar from './parent-sidebar';
import { ParentMobileHeader } from './parent-mobile-header';

// Force dynamic rendering (utilise cookies pour auth)
export const dynamic = 'force-dynamic';

export default async function ParentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Vérifier que l'utilisateur est un parent
  await requireRole(['parent']);

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-gray-950">
      <ParentSidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <ParentMobileHeader />
        <main className="flex-1 overflow-y-auto bg-gray-50 dark:bg-gray-950">
          <div className="container mx-auto py-4 md:py-6 px-4 max-w-7xl">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
