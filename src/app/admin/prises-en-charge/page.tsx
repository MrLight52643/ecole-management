import { getAllPrisesEnCharge, getParentsDisponibles, getElevesNecessitantPriseEnCharge } from '@/lib/actions/prises-en-charge';
import { PrisesEnChargeTable } from './prises-en-charge-table';
import { ElevesNecessitantPriseEnChargeTable } from './eleves-necessitant-prise-en-charge-table';
import { ParentsVolontairesTable } from './parents-volontaires-table';
import { Users, UserCheck, Clock, AlertCircle, Heart } from 'lucide-react';

export default async function PrisesEnChargePage() {
  const [prisesEnChargeResult, parentsResult, elevesResult] = await Promise.all([
    getAllPrisesEnCharge(),
    getParentsDisponibles(),
    getElevesNecessitantPriseEnCharge(),
  ]);

  const prisesEnCharge = prisesEnChargeResult.success ? prisesEnChargeResult.data || [] : [];
  const parentsDisponibles = parentsResult.success ? parentsResult.data || [] : [];
  const elevesNecessitantPriseEnCharge = elevesResult.success ? elevesResult.data || [] : [];

  // Statistiques
  const stats = {
    elevesNecessitant: elevesNecessitantPriseEnCharge.filter(e => !e.a_prise_en_charge_active).length,
    accepte: prisesEnCharge.filter((p) => p.statut === 'accepte').length,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Prises en charge d&apos;élèves</h1>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            Assignez des élèves nécessitant une prise en charge à des parents volontaires
          </p>
        </div>
      </div>

      {/* Info importante */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950 p-4">
          <div className="flex items-center gap-3">
            <Users className="h-6 w-6 text-blue-600 dark:text-blue-400" />
            <div>
              <p className="text-sm font-medium text-blue-900 dark:text-blue-100">
                {parentsDisponibles.length} parent{parentsDisponibles.length > 1 ? 's' : ''} volontaire{parentsDisponibles.length > 1 ? 's' : ''}
              </p>
              <p className="text-xs text-blue-700 dark:text-blue-300">
                Acceptant de prendre en charge des élèves
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950 p-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-6 w-6 text-red-600 dark:text-red-400" />
            <div>
              <p className="text-sm font-medium text-red-900 dark:text-red-100">
                {stats.elevesNecessitant} élève{stats.elevesNecessitant > 1 ? 's' : ''} à assigner
              </p>
              <p className="text-xs text-red-700 dark:text-red-300">
                Marqué{stats.elevesNecessitant > 1 ? 's' : ''} comme nécessitant une prise en charge
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Statistiques */}
      <div className="grid grid-cols-1 gap-4">
        <div className="rounded-lg border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950 p-4">
          <div className="flex items-center justify-between">
            <UserCheck className="h-8 w-8 text-green-600 dark:text-green-400" />
            <div className="text-right">
              <p className="text-2xl font-bold text-green-900 dark:text-green-100">{stats.accepte}</p>
              <p className="text-xs text-green-700 dark:text-green-300">Prises en charge actives</p>
            </div>
          </div>
        </div>
      </div>

      {/* Table des parents volontaires */}
      {parentsDisponibles.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Heart className="h-5 w-5 text-purple-600 dark:text-purple-400" />
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
              Parents volontaires ({parentsDisponibles.length})
            </h2>
          </div>
          <ParentsVolontairesTable
            parentsDisponibles={parentsDisponibles}
            prisesEnChargeActives={prisesEnCharge.map((pc) => ({
              parent_eleve_id: pc.parent_eleve_id,
              eleve_nom: pc.eleve.nom,
              eleve_prenom: pc.eleve.prenom,
              statut: pc.statut,
            }))}
          />
        </div>
      )}

      {/* Table des élèves nécessitant une prise en charge */}
      {elevesNecessitantPriseEnCharge.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
            Élèves à assigner à un parent volontaire
          </h2>
          <ElevesNecessitantPriseEnChargeTable
            eleves={elevesNecessitantPriseEnCharge}
            parentsDisponibles={parentsDisponibles}
          />
        </div>
      )}

      {/* Table des prises en charge existantes */}
      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
          Prises en charge en cours
        </h2>
        <PrisesEnChargeTable prisesEnCharge={prisesEnCharge} />
      </div>
    </div>
  );
}
