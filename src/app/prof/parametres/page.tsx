import { getUserProfile } from '@/lib/actions/profile'
import { redirect } from 'next/navigation'
import PasswordForm from './password-form'
import ProfileForm from './profile-form'

export default async function ProfParametresPage() {
  const result = await getUserProfile()

  if (!result.success) {
    redirect('/login')
  }

  const { email, professeur } = result.data!

  if (!professeur) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Paramètres</h1>
          <p className="mt-2 text-sm text-red-600">
            Erreur : Profil professeur introuvable
          </p>
        </div>
      </div>
    )
  }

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
            <p className="mt-1 text-sm text-gray-900">Professeur</p>
          </div>
        </div>
      </div>

      {/* Modifier les informations */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Informations personnelles</h2>
        <ProfileForm professeur={professeur} />
      </div>

      {/* Modifier le mot de passe */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Modifier le mot de passe</h2>
        <PasswordForm />
      </div>
    </div>
  )
}
