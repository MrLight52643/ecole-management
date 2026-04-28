import { getUserProfile } from '@/lib/actions/profile'
import { redirect } from 'next/navigation'
import { ProfParametresTabs } from './parametres-tabs'

export default async function ProfParametresPage() {
  const result = await getUserProfile()

  if (!result.success) {
    redirect('/login')
  }

  const { professeur } = result.data!

  if (!professeur) {
    redirect('/login')
  }

  return <ProfParametresTabs professeur={professeur} />
}
