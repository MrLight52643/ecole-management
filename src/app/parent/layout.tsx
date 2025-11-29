import { requireRole } from '@/lib/auth/actions';
import ParentHeader from './parent-header';

export default async function ParentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Vérifier que l'utilisateur est un parent
  await requireRole(['parent']);

  return (
    <div className="min-h-screen bg-gray-50">
      <ParentHeader />
      <main className="container mx-auto px-4 py-6">
        {children}
      </main>
    </div>
  );
}
