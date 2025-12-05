import CreateAccountForm from './create-account-form'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

export default function NouveauComptePage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/admin/parametres/comptes">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Retour
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Créer un Nouveau Compte</h1>
          <p className="text-gray-600 mt-2">
            Remplissez les informations pour créer un nouveau compte utilisateur
          </p>
        </div>
      </div>

      <CreateAccountForm />
    </div>
  )
}
