import { notFound } from 'next/navigation';
import { requireOperateur } from '@/lib/auth/actions';
import { OperateurSidebar } from './operateur-sidebar';
import { OperateurMobileHeader } from './operateur-mobile-header';

export const dynamic = 'force-dynamic';

export default async function OperateurLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  // Verifier le token secret
  if (token !== process.env.OPERATOR_ROUTE_SECRET) {
    notFound();
  }

  // Verifier l'auth operateur (null = pas connecte ou pas operateur)
  const user = await requireOperateur();

  // Si pas connecte, afficher le contenu brut (login page)
  // Le login page sera affiche sans sidebar
  if (!user) {
    return <>{children}</>;
  }

  return (
    <div className="flex h-screen bg-gray-950">
      <OperateurSidebar token={token} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <OperateurMobileHeader token={token} />
        <main className="flex-1 overflow-y-auto bg-gray-950">
          <div className="container mx-auto py-4 md:py-6 px-4 max-w-7xl">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
