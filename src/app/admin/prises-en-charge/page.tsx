import { getAllPrisesEnCharge, getParentsDisponibles, getElevesNecessitantPriseEnCharge } from '@/lib/actions/prises-en-charge';
import { PrisesEnChargeTable } from './prises-en-charge-table';
import { ElevesNecessitantPriseEnChargeTable } from './eleves-necessitant-prise-en-charge-table';
import { ParentsVolontairesTable } from './parents-volontaires-table';
import { Users, UserCheck, AlertCircle, Heart } from 'lucide-react';
import { AdminStatCard } from '../admin-ui';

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

      {/* Statistiques */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <AdminStatCard label="Parents volontaires"     value={parentsDisponibles.length} icon={Users}       iconColor="text-blue-500"  iconBg="bg-blue-50"  sub="Acceptant de prendre en charge des élèves" subColor="text-blue-500" />
        <AdminStatCard label="Élèves à assigner"       value={stats.elevesNecessitant}  icon={AlertCircle} iconColor="text-red-500"   iconBg="bg-red-50"   sub="Nécessitant une prise en charge" subColor="text-red-500" />
        <AdminStatCard label="Prises en charge actives" value={stats.accepte}           icon={UserCheck}   iconColor="text-green-500" iconBg="bg-green-50" />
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
