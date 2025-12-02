import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-24">
      <div className="text-center space-y-6">
        <h1 className="text-4xl font-bold mb-4">
          Application de Gestion de la mosquée Omar
        </h1>
        <p className="text-xl text-muted-foreground">
          Système de gestion complet pour votre établissement
        </p>

        <div className="flex gap-4 justify-center mt-8">
          <Link href="/login">
            <Button size="lg">
              Se connecter
            </Button>
          </Link>
          <Link href="/inscription">
            <Button size="lg" variant="outline">
              Nouvelle inscription
            </Button>
          </Link>
        </div>
      </div>
    </main>
  );
}
