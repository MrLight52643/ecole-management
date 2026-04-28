import { getUserProfile } from '@/lib/actions/profile'
import { redirect } from 'next/navigation'
import { ParentParametresTabs } from './parametres-tabs'

export default async function ParentParametresPage() {
  const result = await getUserProfile()

  if (!result.success) {
    redirect('/login')
  }

  const { email, parent } = result.data!

  if (!parent) {
    redirect('/login')
  }

  return <ParentParametresTabs email={email} parent={parent} />
}
