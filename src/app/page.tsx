import Link from 'next/link';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { isInscriptionsActives } from '@/lib/actions/parametres-systeme';
import { RefreshButton } from '@/components/refresh-button';

// Force dynamic rendering (utilise cookies pour vérifier inscriptions ouvertes)
export const dynamic = 'force-dynamic';

export default async function Home() {
  const inscriptionsActives = await isInscriptionsActives();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-24">
      <RefreshButton />
      <div className="text-center space-y-6">
        <div className="flex justify-center mb-8">
          <Image
            src="/logo.png"
            alt="Logo Mosquée Omar"
            width={200}
            height={200}
            priority
            className="object-contain"
          />
        </div>
        <h1 className="text-4xl font-bold mb-4">
          Mosquée Omar
        </h1>
        <p className="text-xl text-gray-500 dark:text-gray-400">
          Accueil
        </p>

        <div className="flex gap-4 justify-center mt-8">
          <Link href="/login">
            <Button size="lg">
              Se connecter
            </Button>
          </Link>
          {inscriptionsActives && (
            <Link href="/inscription">
              <Button size="lg" variant="outline">
                Nouvelle inscription
              </Button>
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}
