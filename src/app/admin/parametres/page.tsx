import { getAllParametres } from '@/lib/actions/parametres-systeme';
import { getAllAccounts } from '@/lib/actions/admin-system';
import { getCodesActivation } from '@/lib/actions/codes-activation';
import { getElevesSansCompteParent, getComptesRattachables } from '@/lib/actions/parents-admin';
import { AdminParametresTabs } from './parametres-tabs';
import { getEtatMaintenance } from '@/lib/actions/maintenance';
import { MaintenancePanel } from '@/components/maintenance-panel';

export default async function ParametresPage() {
  const parametresResult = await getAllParametres();
  const parametres = parametresResult.success ? parametresResult.data || [] : [];

  const periodeInscriptionParam = parametres.find((p) => p.cle === 'periode_inscription_active');
  const inscriptionsActives = periodeInscriptionParam?.valeur === 'true';

  const accountsResult = await getAllAccounts();
  const accounts = accountsResult.success ? accountsResult.data || [] : [];

  const stats = {
    total: accounts.length,
    actifs: accounts.filter(a => a.actif).length,
    inactifs: accounts.filter(a => !a.actif).length,
  };

  const codesResult = await getCodesActivation();
  const codesActivation = codesResult.success ? codesResult.data || [] : [];

  const orphelinsResult = await getElevesSansCompteParent();
  const elevesOrphelins = orphelinsResult.success ? orphelinsResult.eleves || [] : [];

  const comptesResult = await getComptesRattachables();
  const comptes = comptesResult.success ? comptesResult.comptes || [] : [];

  const maintenance = await getEtatMaintenance();

  return (
    <>
      {maintenance.estResponsable && <MaintenancePanel etat={maintenance} />}
      <AdminParametresTabs
        inscriptionsActives={inscriptionsActives}
        stats={stats}
        codesActivation={codesActivation}
        elevesOrphelins={elevesOrphelins}
        comptes={comptes}
      />
    </>
  );
}
