import { getInscriptions } from '@/lib/actions/inscriptions';
import { getTousLesGroupes } from '@/lib/actions/groupes';
import { getCurrentUserOrganisationType } from '@/lib/helpers/organisation';
import { InscriptionsTable } from './inscriptions-table';
import { CreerInscriptionModal } from './creer-inscription-modal';
import { SupprimerToutButton } from './supprimer-tout-button';
import { FileText } from 'lucide-react';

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
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Gestion des Inscriptions</h1>
          <p className="mt-2 text-sm text-gray-600">
            Gérez les demandes d&apos;inscription et validez les nouveaux élèves
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <SupprimerToutButton totalInscriptions={inscriptionsTerminees} />
          <CreerInscriptionModal classes={classes} organisationType={organisationType} />
        </div>
      </div>

      {/* Statistiques */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        <div className="rounded-lg border border-orange-200 bg-orange-50 p-4">
          <div className="flex items-center justify-between">
            <FileText className="h-8 w-8 text-orange-600" />
            <div className="text-right">
              <p className="text-2xl font-bold text-orange-900">{stats.enAttente}</p>
              <p className="text-xs text-orange-700">En attente</p>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
          <div className="flex items-center justify-between">
            <FileText className="h-8 w-8 text-blue-600" />
            <div className="text-right">
              <p className="text-2xl font-bold text-blue-900">{stats.contacte}</p>
              <p className="text-xs text-blue-700">Contactée</p>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-purple-200 bg-purple-50 p-4">
          <div className="flex items-center justify-between">
            <FileText className="h-8 w-8 text-purple-600" />
            <div className="text-right">
              <p className="text-2xl font-bold text-purple-900">{stats.rdvFixe}</p>
              <p className="text-xs text-purple-700">RDV fixé</p>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-green-200 bg-green-50 p-4">
          <div className="flex items-center justify-between">
            <FileText className="h-8 w-8 text-green-600" />
            <div className="text-right">
              <p className="text-2xl font-bold text-green-900">{stats.valide}</p>
              <p className="text-xs text-green-700">Validée</p>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-red-200 bg-red-50 p-4">
          <div className="flex items-center justify-between">
            <FileText className="h-8 w-8 text-red-600" />
            <div className="text-right">
              <p className="text-2xl font-bold text-red-900">{stats.refuse}</p>
              <p className="text-xs text-red-700">Refusée</p>
            </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <InscriptionsTable inscriptions={inscriptions} />
    </div>
  );
}
