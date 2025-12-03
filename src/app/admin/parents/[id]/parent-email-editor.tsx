'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { updateParentEmail } from '@/lib/actions/parents-admin'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import { Mail, Loader2 } from 'lucide-react'

interface ParentEmailEditorProps {
  parentId: string
  currentEmail: string
}

export function ParentEmailEditor({ parentId, currentEmail }: ParentEmailEditorProps) {
  const router = useRouter()
  const [newEmail, setNewEmail] = useState('')
  const [loading, setLoading] = useState(false)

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

    const result = await updateParentEmail(parentId, newEmail)

    if (result.success) {
      toast.success('Email mis à jour avec succès')
      setNewEmail('')
      router.refresh()
    } else {
      toast.error(result.error || 'Erreur lors de la mise à jour')
    }

    setLoading(false)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label>Email actuel</Label>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Mail className="h-4 w-4" />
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
    </form>
  )
}
