import { requireRole } from '@/lib/auth/actions';
import ParentSidebar from './parent-sidebar';

export default async function ParentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Vérifier que l'utilisateur est un parent
  await requireRole(['parent']);

  return (
    <div className="flex h-screen bg-gray-50">
      <ParentSidebar />
      <main className="flex-1 overflow-y-auto">
        <div className="container mx-auto py-6 px-4 max-w-7xl">
          {children}
        </div>
      </main>
    </div>
  );
}
