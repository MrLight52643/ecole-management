import { getAllPrisesEnCharge, getParentsDisponibles } from '@/lib/actions/prises-en-charge';
import { PrisesEnChargeTable } from './prises-en-charge-table';
import { AssignerPriseEnChargeModal } from './assigner-prise-en-charge-modal';
import { Users, UserCheck, UserX, Clock } from 'lucide-react';

export default async function PrisesEnChargePage() {
  const [prisesEnChargeResult, parentsResult] = await Promise.all([
    getAllPrisesEnCharge(),
    getParentsDisponibles(),
  ]);

  const prisesEnCharge = prisesEnChargeResult.success ? prisesEnChargeResult.data || [] : [];
  const parentsDisponibles = parentsResult.success ? parentsResult.data || [] : [];

  // Statistiques par statut
  const stats = {
    enAttente: prisesEnCharge.filter((p) => p.statut === 'en_attente').length,
    accepte: prisesEnCharge.filter((p) => p.statut === 'accepte').length,
    refuse: prisesEnCharge.filter((p) => p.statut === 'refuse').length,
    termine: prisesEnCharge.filter((p) => p.statut === 'termine').length,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Prises en charge d&apos;élèves</h1>
          <p className="mt-2 text-sm text-gray-600">
            Assignez des élèves à des parents volontaires pour prise en charge
          </p>
        </div>
        <AssignerPriseEnChargeModal parentsDisponibles={parentsDisponibles} />
      </div>

      {/* Info parents disponibles */}
      <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
        <div className="flex items-center gap-3">
          <Users className="h-6 w-6 text-blue-600" />
          <div>
            <p className="text-sm font-medium text-blue-900">
              {parentsDisponibles.length} parent{parentsDisponibles.length > 1 ? 's' : ''} disponible{parentsDisponibles.length > 1 ? 's' : ''}
            </p>
            <p className="text-xs text-blue-700">
              Parent{parentsDisponibles.length > 1 ? 's' : ''} ayant accepté de prendre en charge des élèves
            </p>
          </div>
        </div>
      </div>

      {/* Statistiques */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-lg border border-orange-200 bg-orange-50 p-4">
          <div className="flex items-center justify-between">
            <Clock className="h-8 w-8 text-orange-600" />
            <div className="text-right">
              <p className="text-2xl font-bold text-orange-900">{stats.enAttente}</p>
              <p className="text-xs text-orange-700">En attente</p>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-green-200 bg-green-50 p-4">
          <div className="flex items-center justify-between">
            <UserCheck className="h-8 w-8 text-green-600" />
            <div className="text-right">
              <p className="text-2xl font-bold text-green-900">{stats.accepte}</p>
              <p className="text-xs text-green-700">Acceptée</p>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-red-200 bg-red-50 p-4">
          <div className="flex items-center justify-between">
            <UserX className="h-8 w-8 text-red-600" />
            <div className="text-right">
              <p className="text-2xl font-bold text-red-900">{stats.refuse}</p>
              <p className="text-xs text-red-700">Refusée</p>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
          <div className="flex items-center justify-between">
            <Users className="h-8 w-8 text-gray-600" />
            <div className="text-right">
              <p className="text-2xl font-bold text-gray-900">{stats.termine}</p>
              <p className="text-xs text-gray-700">Terminée</p>
            </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <PrisesEnChargeTable prisesEnCharge={prisesEnCharge} />
    </div>
  );
}
