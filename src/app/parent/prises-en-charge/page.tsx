import { getMesPrisesEnCharge, getEnfantsPrisEnCharge } from '@/lib/actions/prises-en-charge';
import { getCurrentAccount } from '@/lib/auth/actions';
import { PrisesEnChargeList } from './prises-en-charge-list';
import { EnfantsPrisEnChargeList } from './enfants-pris-en-charge-list';
import { ParametresPriseEnCharge } from './parametres-prise-en-charge';
import { Users, UserCheck, AlertCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

export default async function ParentPrisesEnChargePage() {
  const account = await getCurrentAccount();

  const [prisesEnChargeResult, enfantsPrisEnChargeResult] = await Promise.all([
    getMesPrisesEnCharge(),
    getEnfantsPrisEnCharge(),
  ]);

  const prisesEnCharge = prisesEnChargeResult.success ? prisesEnChargeResult.data || [] : [];
  const enfantsPrisEnCharge = enfantsPrisEnChargeResult.success ? enfantsPrisEnChargeResult.data || [] : [];

  const acceptePriseEnCharge = account?.accepte_prise_en_charge || false;

  // Statistiques
  const stats = {
    enAttente: prisesEnCharge.filter((p) => p.statut === 'en_attente').length,
    accepte: prisesEnCharge.filter((p) => p.statut === 'accepte').length,
    mesEnfantsPrisEnCharge: enfantsPrisEnCharge.length,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Prises en charge</h1>
        <p className="mt-2 text-sm text-gray-600">
          Gérez vos prises en charge d&apos;élèves et consultez le statut de vos enfants
        </p>
      </div>

      {/* Paramètres */}
      <ParametresPriseEnCharge acceptePriseEnCharge={acceptePriseEnCharge} />

      {/* Info si pas activé */}
      {!acceptePriseEnCharge && (
        <Alert className="border-blue-200 bg-blue-50">
          <AlertCircle className="h-4 w-4 text-blue-600" />
          <AlertDescription className="text-blue-800">
            Vous n&apos;acceptez pas actuellement de prendre en charge des élèves.
            Activez cette option ci-dessus pour recevoir des demandes de l&apos;administration.
          </AlertDescription>
        </Alert>
      )}

      {/* Statistiques */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-lg border border-orange-200 bg-orange-50 p-4">
          <div className="flex items-center justify-between">
            <Users className="h-8 w-8 text-orange-600" />
            <div className="text-right">
              <p className="text-2xl font-bold text-orange-900">{stats.enAttente}</p>
              <p className="text-xs text-orange-700">Demande{stats.enAttente > 1 ? 's' : ''} en attente</p>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-green-200 bg-green-50 p-4">
          <div className="flex items-center justify-between">
            <UserCheck className="h-8 w-8 text-green-600" />
            <div className="text-right">
              <p className="text-2xl font-bold text-green-900">{stats.accepte}</p>
              <p className="text-xs text-green-700">Prise{stats.accepte > 1 ? 's' : ''} en charge active{stats.accepte > 1 ? 's' : ''}</p>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
          <div className="flex items-center justify-between">
            <Users className="h-8 w-8 text-blue-600" />
            <div className="text-right">
              <p className="text-2xl font-bold text-blue-900">{stats.mesEnfantsPrisEnCharge}</p>
              <p className="text-xs text-blue-700">Mes enfants pris en charge</p>
            </div>
          </div>
        </div>
      </div>

      {/* Section: Élèves que je prends en charge */}
      {acceptePriseEnCharge && (
        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Élèves que je prends en charge</h2>
            <p className="text-sm text-gray-600">
              Demandes de prise en charge assignées par l&apos;administration
            </p>
          </div>
          <PrisesEnChargeList prisesEnCharge={prisesEnCharge} />
        </div>
      )}

      {/* Section: Mes enfants pris en charge par d'autres */}
      {enfantsPrisEnCharge.length > 0 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Mes enfants pris en charge</h2>
            <p className="text-sm text-gray-600">
              Vos enfants actuellement pris en charge par d&apos;autres parents
            </p>
          </div>
          <EnfantsPrisEnChargeList enfants={enfantsPrisEnCharge} />
        </div>
      )}

      {/* Message si rien à afficher */}
      {!acceptePriseEnCharge && enfantsPrisEnCharge.length === 0 && (
        <div className="rounded-lg border border-gray-200 bg-gray-50 p-8 text-center">
          <Users className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-4 text-lg font-medium text-gray-900">Aucune prise en charge</h3>
          <p className="mt-2 text-sm text-gray-600">
            Activez l&apos;option ci-dessus pour recevoir des demandes de prise en charge
          </p>
        </div>
      )}
    </div>
  );
}
