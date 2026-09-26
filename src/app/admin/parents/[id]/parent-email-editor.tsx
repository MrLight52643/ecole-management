'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { updateParentEmail, mergeParentAccounts } from '@/lib/actions/parents-admin'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import { Mail, Loader2, AlertTriangle } from 'lucide-react'

interface ParentEmailEditorProps {
  parentId: string
  currentEmail: string
  baseUrlApresFusion?: string
}

interface Conflit {
  parentAccountId: string
  email: string
  nombreEnfants: number
}

export function ParentEmailEditor({
  parentId,
  currentEmail,
  baseUrlApresFusion = '/admin/parents',
}: ParentEmailEditorProps) {
  const router = useRouter()
  const [newEmail, setNewEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [conflit, setConflit] = useState<Conflit | null>(null)
  const [fusionEnCours, setFusionEnCours] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!newEmail || newEmail === currentEmail) {
      toast.error('Veuillez saisir un nouvel email différent')
      return
    }

    // Validation email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(newEmail)) {
      toast.error('Email invalide')
      return
    }

    setLoading(true)
    setConflit(null)

    const result = await updateParentEmail(parentId, newEmail)

    if (result.success) {
      toast.success('Email mis à jour avec succès')
      setNewEmail('')
      router.refresh()
    } else {
      if (result.conflict) {
        setConflit(result.conflict)
      }
      toast.error(result.error || 'Erreur lors de la mise à jour')
    }

    setLoading(false)
  }

  const handleFusion = async () => {
    if (!conflit) return

    setFusionEnCours(true)

    const result = await mergeParentAccounts(parentId, conflit.parentAccountId)

    if (result.success) {
      toast.success(
        `Comptes fusionnés : ${result.enfantsTransferes ?? 0} enfant(s) transféré(s) vers ${conflit.email}`
      )
      router.push(`${baseUrlApresFusion}/${conflit.parentAccountId}`)
    } else {
      toast.error(result.error || 'Erreur lors de la fusion')
      setFusionEnCours(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label>Email actuel</Label>
        <div className="flex items-center gap-2 text-sm text-muted-foreground break-all">
          <Mail className="h-4 w-4 shrink-0" />
          {currentEmail}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="newEmail">Nouvel email</Label>
        <Input
          id="newEmail"
          type="email"
          placeholder="nouveau.email@exemple.com"
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
          disabled={loading}
          required
        />
      </div>

      <Button type="submit" disabled={loading || !newEmail}>
        {loading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Mise à jour...
          </>
        ) : (
          'Mettre à jour l\'email'
        )}
      </Button>

      {conflit && (
        <div className="space-y-3 rounded-md border border-orange-300 bg-orange-50 p-4">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-orange-600" />
            <div className="text-sm text-orange-900">
              <p className="font-medium">
                {conflit.email} appartient déjà à un autre compte parent
              </p>
              <p>
                Ce compte a {conflit.nombreEnfants} enfant(s). Vous pouvez regrouper les deux
                comptes en un seul.
              </p>
            </div>
          </div>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button type="button" variant="destructive" disabled={fusionEnCours}>
                {fusionEnCours ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Fusion...
                  </>
                ) : (
                  'Fusionner les deux comptes'
                )}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Confirmer la fusion</AlertDialogTitle>
                <AlertDialogDescription>
                  Les enfants et l&apos;historique du compte {currentEmail} seront transférés vers{' '}
                  {conflit.email}, puis le compte {currentEmail} sera supprimé définitivement. Le
                  parent se connectera avec {conflit.email} et son mot de passe actuel. Cette
                  action est irréversible.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Annuler</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleFusion}
                  className="bg-red-600 hover:bg-red-700"
                >
                  Fusionner
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}
    </form>
  )
}
