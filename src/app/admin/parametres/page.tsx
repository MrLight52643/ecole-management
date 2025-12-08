import { getAllParametres } from '@/lib/actions/parametres-systeme';
import { getAllAccounts } from '@/lib/actions/admin-system';
import { InscriptionsToggle } from './inscriptions-toggle';
import { ChangePasswordForm } from '@/components/auth/change-password-form';
import { Settings, Users, Shield } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default async function ParametresPage() {
  const parametresResult = await getAllParametres();
  const parametres = parametresResult.success ? parametresResult.data || [] : [];

  const periodeInscriptionParam = parametres.find((p) => p.cle === 'periode_inscription_active');
  const inscriptionsActives = periodeInscriptionParam?.valeur === 'true';

  // Récupérer les comptes pour les stats
  const accountsResult = await getAllAccounts();
  const accounts = accountsResult.success ? accountsResult.data || [] : [];

  const stats = {
    total: accounts.length,
    actifs: accounts.filter(a => a.actif).length,
    inactifs: accounts.filter(a => !a.actif).length,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Paramètres système</h1>
          <p className="mt-2 text-sm text-gray-600">
            Gérez les paramètres globaux de l'application
          </p>
        </div>
      </div>

      {/* Section Inscriptions */}
      <div className="rounded-lg border bg-white p-6">
        <div className="flex items-start gap-4">
          <div className="rounded-full bg-blue-100 p-3">
            <Settings className="h-6 w-6 text-blue-600" />
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-semibold text-gray-900">
              Période d'inscription
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              Contrôlez l'ouverture et la fermeture des inscriptions pour l'année scolaire.
              Lorsque les inscriptions sont activées, le bouton "Nouvelle inscription" apparaît
              sur la page d'accueil publique.
            </p>

            <div className="mt-6">
              <InscriptionsToggle initialValue={inscriptionsActives} />
            </div>

            {/* État actuel */}
            <div className="mt-4 rounded-lg bg-gray-50 p-4">
              <div className="flex items-center gap-2">
                <div
                  className={`h-3 w-3 rounded-full ${
                    inscriptionsActives ? 'bg-green-500' : 'bg-red-500'
                  }`}
                />
                <p className="text-sm font-medium text-gray-900">
                  État actuel : {inscriptionsActives ? 'Inscriptions ouvertes' : 'Inscriptions fermées'}
                </p>
              </div>
              <p className="mt-1 text-xs text-gray-600">
                {inscriptionsActives
                  ? 'Les utilisateurs peuvent créer de nouvelles inscriptions depuis la page d\'accueil.'
                  : 'Le bouton "Nouvelle inscription" est masqué sur la page d\'accueil.'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Section Gestion des Comptes */}
      <div className="rounded-lg border bg-white p-6">
        <div className="flex items-start gap-4">
          <div className="rounded-full bg-purple-100 p-3">
            <Users className="h-6 w-6 text-purple-600" />
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold text-gray-900">
                  Gestion des comptes
                </h2>
                <p className="mt-1 text-sm text-gray-600">
                  Créez, modifiez et gérez les comptes utilisateurs de votre organisation
                </p>
              </div>
              <Link href="/admin/parametres/comptes">
                <Button>
                  <Users className="mr-2 h-4 w-4" />
                  Gérer les comptes
                </Button>
              </Link>
            </div>

            {/* Stats rapides */}
            <div className="mt-6 grid grid-cols-3 gap-4">
              <div className="rounded-lg bg-gray-50 p-4">
                <p className="text-sm text-gray-600">Total</p>
                <p className="mt-1 text-2xl font-bold text-gray-900">{stats.total}</p>
              </div>
              <div className="rounded-lg bg-green-50 p-4">
                <p className="text-sm text-green-700">Actifs</p>
                <p className="mt-1 text-2xl font-bold text-green-600">{stats.actifs}</p>
              </div>
              <div className="rounded-lg bg-red-50 p-4">
                <p className="text-sm text-red-700">Inactifs</p>
                <p className="mt-1 text-2xl font-bold text-red-600">{stats.inactifs}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Section Gestion des Permissions */}
      <div className="rounded-lg border bg-white p-6">
        <div className="flex items-start gap-4">
          <div className="rounded-full bg-orange-100 p-3">
            <Shield className="h-6 w-6 text-orange-600" />
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold text-gray-900">
                  Gestion des permissions
                </h2>
                <p className="mt-1 text-sm text-gray-600">
                  Modifiez les rôles et les permissions des utilisateurs
                </p>
              </div>
              <Link href="/admin/parametres/permissions">
                <Button variant="outline">
                  <Shield className="mr-2 h-4 w-4" />
                  Gérer les permissions
                </Button>
              </Link>
            </div>

            <div className="mt-4 rounded-lg bg-gray-50 p-4">
              <p className="text-sm text-gray-600">
                Vous pouvez assigner plusieurs rôles à un même compte (Admin, Professeur, Parent).
                Le système multi-rôles permet une gestion flexible des permissions.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Section Changement de mot de passe */}
      <ChangePasswordForm />
    </div>
  );
}
