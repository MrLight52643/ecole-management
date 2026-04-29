import { getInscriptions } from '@/lib/actions/inscriptions';
import { getTousLesGroupes } from '@/lib/actions/groupes';
import { getCurrentUserOrganisationType } from '@/lib/helpers/organisation';
import { InscriptionsTable } from './inscriptions-table';
import { CreerInscriptionModal } from './creer-inscription-modal';
import { SupprimerToutButton } from './supprimer-tout-button';
import { Clock, Phone, Calendar, CheckCircle, XCircle } from 'lucide-react';
import { AdminStatCard } from '../admin-ui';

// ISR: Revalidate toutes les 30 secondes
export const revalidate = 30;

export default async function InscriptionsPage() {
  const [result, classesResult, organisationType] = await Promise.all([
    getInscriptions(),
    getTousLesGroupes({ actif: true }),
    getCurrentUserOrganisationType(),
  ]);

  const inscriptions = result.success ? result.data || [] : [];
  const classes = classesResult.success && classesResult.data ? classesResult.data : [];

  // Statistiques par statut
  const stats = {
    enAttente: inscriptions.filter((i) => i.statut === 'en_attente').length,
    contacte: inscriptions.filter((i) => i.statut === 'contacte').length,
    rdvFixe: inscriptions.filter((i) => i.statut === 'rdv_fixe').length,
    valide: inscriptions.filter((i) => i.statut === 'valide').length,
    refuse: inscriptions.filter((i) => i.statut === 'refuse').length,
  };

  // Compteur des inscriptions terminées (validées ou refusées) pour la suppression
  const inscriptionsTerminees = inscriptions.filter(
    (i) => i.statut === 'valide' || i.statut === 'refuse'
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap justify-end gap-2">
        <SupprimerToutButton totalInscriptions={inscriptionsTerminees} />
        <CreerInscriptionModal classes={classes} organisationType={organisationType} />
      </div>

      {/* Statistiques */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <AdminStatCard label="En attente" value={stats.enAttente} icon={Clock}        iconColor="text-orange-500" iconBg="bg-orange-50"  />
        <AdminStatCard label="Contactée"  value={stats.contacte}  icon={Phone}        iconColor="text-blue-500"   iconBg="bg-blue-50"   />
        <AdminStatCard label="RDV fixé"   value={stats.rdvFixe}   icon={Calendar}     iconColor="text-purple-500" iconBg="bg-purple-50" />
        <AdminStatCard label="Validée"    value={stats.valide}    icon={CheckCircle}  iconColor="text-green-500"  iconBg="bg-green-50"  />
        <AdminStatCard label="Refusée"    value={stats.refuse}    icon={XCircle}      iconColor="text-red-500"    iconBg="bg-red-50"    />
      </div>

      {/* Table */}
      <InscriptionsTable inscriptions={inscriptions} />
    </div>
  );
}
