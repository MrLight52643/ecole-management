import Image from 'next/image';
import Link from 'next/link';
import { isInscriptionsActives } from '@/lib/actions/parametres-systeme';
import { Button } from '@/components/ui/button';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { ChoixFormule } from './choix-formule';

// ISR: Revalidate toutes les 60 secondes (page publique)
export const revalidate = 60;

// Force dynamic rendering (utilise cookies pour vérifier inscriptions ouvertes)
export const dynamic = 'force-dynamic';

export default async function InscriptionPage() {
  const inscriptionsActives = await isInscriptionsActives();

  if (!inscriptionsActives) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 py-12 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl">
          <div className="rounded-lg border border-orange-200 bg-white p-8 shadow-lg">
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="rounded-full bg-orange-100 p-4">
                <AlertCircle className="h-12 w-12 text-orange-600" />
              </div>
              <h1 className="text-3xl font-bold text-gray-900">
                Inscriptions fermées
              </h1>
              <p className="text-lg text-gray-600">
                Les inscriptions ne sont pas ouvertes pour le moment.
              </p>
              <p className="text-sm text-gray-500">
                Veuillez revenir ultérieurement ou contacter l'administration pour plus d'informations.
              </p>
              <div className="mt-6">
                <Link href="/">
                  <Button size="lg">
                    Retour à l'accueil
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        {/* Bouton Retour */}
        <div className="mb-8">
          <Link href="/">
            <Button variant="ghost" size="sm" className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              Retour
            </Button>
          </Link>
        </div>

        {/* Header */}
        <div className="text-center mb-12">
          <div className="flex justify-center mb-6">
            <Image
              src="/logo.png"
              alt="Logo"
              width={150}
              height={150}
              priority
              sizes="150px"
              className="object-contain"
            />
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            Inscription
          </h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Choisissez le type d'inscription qui vous correspond
          </p>
        </div>

        {/* Choix du type d'inscription */}
        <ChoixFormule />

        {/* Note importante */}
        <div className="mt-12 text-center">
          <p className="text-sm text-gray-500">
            Tous les champs marqués d'un astérisque (*) sont obligatoires
          </p>
        </div>
      </div>
    </main>
  );
}
