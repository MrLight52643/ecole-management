import { requireRole } from '@/lib/auth/actions';
import { getEtatMaintenance } from '@/lib/actions/maintenance';
import { MaintenanceScreen } from '@/components/maintenance-screen';

// Force dynamic rendering (utilise cookies pour auth)
export const dynamic = 'force-dynamic';

/**
 * Appel vidéo en plein écran, hors de la navigation de l'application (ouvert dans un onglet dédié)
 */
export default async function VisioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireRole(['professeur', 'parent']);

  const maintenance = await getEtatMaintenance();
  if (maintenance.enCours && !maintenance.estResponsable) {
    return <MaintenanceScreen fin={maintenance.fin} message={maintenance.message} />;
  }

  return <div className="h-dvh overflow-hidden bg-[#111] text-white">{children}</div>;
}
