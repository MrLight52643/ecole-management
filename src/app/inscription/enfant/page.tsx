import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { InscriptionWizardEnfant } from './inscription-wizard-enfant';
import { isInscriptionsActives } from '@/lib/actions/parametres-systeme';
import { Button } from '@/components/ui/button';
import { AlertCircle, ArrowLeft } from 'lucide-react';

// Force dynamic rendering (utilise cookies pour vérifier inscriptions ouvertes)
export const dynamic = 'force-dynamic';

export default async function InscriptionEnfantPage() {
  const inscriptionsActives = await isInscriptionsActives();

  if (!inscriptionsActives) {
    redirect('/inscription');
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        {/* Bouton retour */}
        <div className="mb-6">
          <Link href="/inscription">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Retour au choix
            </Button>
          </Link>
        </div>

        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex justify-center mb-6">
            <Image
              src="/logo.png"
              alt="Logo"
              width={150}
              height={150}
              priority
              className="object-contain"
            />
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            Inscription Enfant
          </h1>
          <p className="text-lg text-gray-600">
            Remplissez le formulaire ci-dessous pour inscrire votre enfant
          </p>
          <p className="text-sm text-gray-500 mt-2">
            Tous les champs marqués d&apos;un astérisque (*) sont obligatoires
          </p>
        </div>

        {/* Wizard */}
        <InscriptionWizardEnfant />
      </div>
    </main>
  );
}
