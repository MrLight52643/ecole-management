import { requireRole } from '@/lib/auth/actions';
import ProfHeader from './prof-header';

export default async function ProfLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Vérifier que l'utilisateur est un professeur
  await requireRole(['professeur']);

  return (
    <div className="min-h-screen bg-gray-50">
      <ProfHeader />
      <main className="container mx-auto px-4 py-6">
        {children}
      </main>
    </div>
  );
}
