import { getUserProfile } from '@/lib/actions/profile'
import { redirect } from 'next/navigation'
import PasswordForm from './password-form'
import ParentProfileForm from './parent-profile-form'
import AddSecondaryEmailForm from './add-secondary-email-form'

export default async function ParentParametresPage() {
  const result = await getUserProfile()

  if (!result.success) {
    redirect('/login')
  }

  const { email, parent } = result.data!

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Paramètres</h1>
        <p className="mt-2 text-sm text-gray-600">
          Gérez vos informations personnelles et votre sécurité
        </p>
      </div>

      {/* Informations du compte */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Informations du compte</h2>
        <div className="space-y-3">
          <div>
            <label className="text-sm font-medium text-gray-700">Email de connexion</label>
            <p className="mt-1 text-sm text-gray-900">{email}</p>
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700">Rôle</label>
            <p className="mt-1 text-sm text-gray-900">Parent</p>
          </div>
        </div>
      </div>

      {/* Modifier les informations personnelles */}
      {parent && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Informations personnelles</h2>
          <ParentProfileForm parent={parent} />
        </div>
      )}

      {/* Ajouter un compte secondaire */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Ajouter un compte secondaire</h2>
        <p className="text-sm text-gray-600 mb-4">
          Créez un compte pour votre conjoint(e) avec accès aux mêmes enfants
        </p>
        <AddSecondaryEmailForm />
      </div>

      {/* Modifier le mot de passe */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Modifier le mot de passe</h2>
        <PasswordForm />
      </div>
    </div>
  )
}
