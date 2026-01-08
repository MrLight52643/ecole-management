'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Mail, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { updateUserEmail } from '@/lib/actions/admin-system'
import { logger } from '@/lib/utils/logger';

interface EditEmailSectionProps {
  userId: string
  currentEmail?: string
  userName?: string
}

export function EditEmailSection({ userId, currentEmail, userName }: EditEmailSectionProps) {
  const [newEmail, setNewEmail] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const handleUpdateEmail = async () => {
    if (!newEmail || !newEmail.includes('@')) {
      toast.error('Veuillez entrer une adresse email valide')
      return
    }

    if (newEmail === currentEmail) {
      toast.error('Le nouvel email est identique à l\'ancien')
      return
    }

    try {
      setIsLoading(true)

      const result = await updateUserEmail(userId, newEmail)

      if (result.success) {
        toast.success('Email modifié avec succès')
        setNewEmail('')
      } else {
        toast.error(result.error || 'Erreur lors de la modification de l\'email')
      }
    } catch (error) {
      logger.error('Erreur modification email:', error)
      toast.error('Une erreur est survenue')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Modifier l&apos;email de connexion</CardTitle>
        <CardDescription>
          {userName ? `Modifier l'email de connexion pour ${userName}` : 'Modifier l\'email de connexion de ce compte'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label htmlFor="current-email">Email actuel</Label>
          <Input
            id="current-email"
            type="email"
            value={currentEmail || 'Non renseigné'}
            disabled
            className="bg-gray-50"
          />
        </div>

        <div>
          <Label htmlFor="new-email">Nouvel email</Label>
          <Input
            id="new-email"
            type="email"
            placeholder="nouveau@email.com"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            disabled={isLoading}
          />
        </div>

        <Button
          onClick={handleUpdateEmail}
          disabled={isLoading || !newEmail}
          className="w-full"
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Modification en cours...
            </>
          ) : (
            <>
              <Mail className="mr-2 h-4 w-4" />
              Modifier l&apos;email
            </>
          )}
        </Button>

        <p className="text-xs text-muted-foreground">
          ⚠️ Cette action modifiera l'email de connexion dans Supabase Auth. L'utilisateur devra se connecter avec le nouvel email.
        </p>
      </CardContent>
    </Card>
  )
}
