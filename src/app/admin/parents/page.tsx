import { requireRole } from '@/lib/auth/actions'
import { getAllParents } from '@/lib/actions/parents-admin'
import { ParentsTable } from './parents-table'
import { Button } from '@/components/ui/button'
import { Plus } from 'lucide-react'
import Link from 'next/link'

export default async function ParentsPage() {
  await requireRole(['admin'])

  const { parents } = await getAllParents()

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Gestion des Parents</h1>
          <p className="text-muted-foreground">
            Gérer les comptes parents, identifiants et affectations d'élèves
          </p>
        </div>
      </div>

      <ParentsTable parents={parents || []} />
    </div>
  )
}
