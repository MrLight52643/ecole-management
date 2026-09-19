import { getUserProfile } from '@/lib/actions/profile'
import { getMesEnfants } from '@/lib/actions/parent'
import { redirect } from 'next/navigation'
import { ParentParametresTabs } from './parametres-tabs'
import { getEtatMaintenance } from '@/lib/actions/maintenance'
import { MaintenancePanel } from '@/components/maintenance-panel'

export default async function ParentParametresPage() {
  const result = await getUserProfile()

  if (!result.success) {
    redirect('/login')
  }

  const { email, parent } = result.data!

  if (!parent) {
    redirect('/login')
  }

  const enfantsResult = await getMesEnfants()
  const enfants = (enfantsResult.success ? enfantsResult.data || [] : []).map((e) => ({
    id: e.id,
    prenom: e.prenom,
    nom: e.nom,
    classe_nom: e.classe?.nom ?? null,
  }))

  const maintenance = await getEtatMaintenance()

  return (
    <>
      {maintenance.estResponsable && <MaintenancePanel etat={maintenance} />}
      <ParentParametresTabs email={email} parent={parent} enfants={enfants} />
    </>
  )
}
