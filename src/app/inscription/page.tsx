import Image from 'next/image';
import { InscriptionWizard } from './inscription-wizard';

export default function InscriptionPage() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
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
            Inscription
          </h1>
          <p className="text-lg text-gray-600">
            Remplissez le formulaire ci-dessous pour inscrire votre enfant
          </p>
          <p className="text-sm text-gray-500 mt-2">
            Tous les champs marqués d&apos;un astérisque (*) sont obligatoires
          </p>
        </div>

        {/* Wizard */}
        <InscriptionWizard />
      </div>
    </main>
  );
}
