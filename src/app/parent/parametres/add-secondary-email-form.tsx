'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { UserPlus, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { addSecondaryParentAccount } from '@/lib/actions/parent'

export default function AddSecondaryEmailForm() {
  const [secondaryEmail, setSecondaryEmail] = useState('')
  const [secondaryPassword, setSecondaryPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!secondaryEmail || !secondaryEmail.includes('@')) {
      toast.error('Veuillez entrer une adresse email valide')
      return
    }

    if (!secondaryPassword || secondaryPassword.length < 6) {
      toast.error('Le mot de passe doit contenir au moins 6 caractères')
      return
    }

    try {
      setIsLoading(true)

      const result = await addSecondaryParentAccount(secondaryEmail, secondaryPassword)

      if (result.success) {
        toast.success(result.data?.message || 'Compte secondaire créé avec succès')
        setSecondaryEmail('')
        setSecondaryPassword('')
      } else {
        toast.error(result.error || 'Erreur lors de la création du compte')
      }
    } catch (error) {
      console.error('Erreur ajout compte secondaire:', error)
      toast.error('Une erreur est survenue')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
        <p className="text-sm text-blue-900 font-medium mb-2">
          💡 Partager l&apos;accès aux enfants
        </p>
        <p className="text-xs text-blue-800">
          Ajoutez un email secondaire (ex: email du conjoint) pour créer un compte qui aura accès 
          aux <strong>mêmes enfants</strong> que vous. Les deux comptes pourront se connecter 
          indépendamment et voir les informations des enfants.
        </p>
      </div>

      <div>
        <Label htmlFor="secondary-email">Email secondaire</Label>
        <Input
          id="secondary-email"
          type="email"
          placeholder="conjoint@email.com"
          value={secondaryEmail}
          onChange={(e) => setSecondaryEmail(e.target.value)}
          disabled={isLoading}
          required
        />
      </div>

      <div>
        <Label htmlFor="secondary-password">Mot de passe pour ce compte</Label>
        <Input
          id="secondary-password"
          type="password"
          placeholder="Minimum 6 caractères"
          value={secondaryPassword}
          onChange={(e) => setSecondaryPassword(e.target.value)}
          disabled={isLoading}
          required
          minLength={6}
        />
        <p className="text-xs text-muted-foreground mt-1">
          Ce mot de passe sera utilisé pour se connecter avec l&apos;email secondaire
        </p>
      </div>

      <Button
        type="submit"
        disabled={isLoading}
        className="w-full"
      >
        {isLoading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Création en cours...
          </>
        ) : (
          <>
            <UserPlus className="mr-2 h-4 w-4" />
            Ajouter un compte secondaire
          </>
        )}
      </Button>

      <p className="text-xs text-muted-foreground">
        ⚠️ Un nouveau compte sera créé avec cet email. Ce compte aura accès à tous vos enfants.
      </p>
    </form>
  )
}
