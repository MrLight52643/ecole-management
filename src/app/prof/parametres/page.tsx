import { getUserProfile } from '@/lib/actions/profile'
import { redirect } from 'next/navigation'
import { ProfParametresTabs } from './parametres-tabs'
import { getEtatMaintenance } from '@/lib/actions/maintenance'
import { MaintenancePanel } from '@/components/maintenance-panel'

export default async function ProfParametresPage() {
  const result = await getUserProfile()

  if (!result.success) {
    redirect('/login')
  }

  const { professeur } = result.data!

  if (!professeur) {
    redirect('/login')
  }

  const maintenance = await getEtatMaintenance()

  return (
    <>
      {maintenance.estResponsable && <MaintenancePanel etat={maintenance} />}
      <ProfParametresTabs professeur={professeur} />
    </>
  )
}
