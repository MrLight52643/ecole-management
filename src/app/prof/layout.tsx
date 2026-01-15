import { requireRole } from '@/lib/auth/actions';
import ProfSidebar from './prof-sidebar';
import { ProfMobileHeader } from './prof-mobile-header';

// Force dynamic rendering (utilise cookies pour auth)
export const dynamic = 'force-dynamic';

export default async function ProfLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Vérifier que l'utilisateur est un professeur
  await requireRole(['professeur']);

  return (
    <div className="flex h-screen bg-background">
      <ProfSidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <ProfMobileHeader />
        <main className="flex-1 overflow-y-auto">
          <div className="container mx-auto py-4 md:py-6 px-4 max-w-7xl">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
