'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { updateProfesseurProfile } from '@/lib/actions/profile'
import { CheckCircle2 } from 'lucide-react'

interface ProfileFormProps {
  professeur: {
    nom: string
    prenom: string
    telephone: string | null
  }
}

export default function ProfileForm({ professeur }: ProfileFormProps) {
  const [isPending, startTransition] = useTransition()
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const [formData, setFormData] = useState({
    nom: professeur.nom,
    prenom: professeur.prenom,
    telephone: professeur.telephone || '',
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setMessage(null)

    // Validation
    if (!formData.nom.trim() || !formData.prenom.trim()) {
      setMessage({ type: 'error', text: 'Le nom et le prénom sont obligatoires' })
      return
    }

    startTransition(async () => {
      const result = await updateProfesseurProfile({
        nom: formData.nom.trim(),
        prenom: formData.prenom.trim(),
        telephone: formData.telephone.trim(),
      })

      if (result.success) {
        setMessage({ type: 'success', text: 'Informations modifiées avec succès' })
      } else {
        setMessage({ type: 'error', text: result.error || 'Erreur lors de la modification' })
      }
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-md">
      <div>
        <Label htmlFor="nom">Nom</Label>
        <Input
          id="nom"
          value={formData.nom}
          onChange={(e) => setFormData({ ...formData, nom: e.target.value })}
          required
          disabled={isPending}
        />
      </div>

      <div>
        <Label htmlFor="prenom">Prénom</Label>
        <Input
          id="prenom"
          value={formData.prenom}
          onChange={(e) => setFormData({ ...formData, prenom: e.target.value })}
          required
          disabled={isPending}
        />
      </div>

      <div>
        <Label htmlFor="telephone">Téléphone</Label>
        <Input
          id="telephone"
          type="tel"
          value={formData.telephone}
          onChange={(e) => setFormData({ ...formData, telephone: e.target.value })}
          disabled={isPending}
          placeholder="Optionnel"
        />
      </div>

      {message && (
        <div
          className={'flex items-center gap-2 p-3 rounded-lg text-sm ' + (
            message.type === 'success'
              ? 'bg-green-50 text-green-700 border border-green-200'
              : 'bg-red-50 text-red-700 border border-red-200'
          )}
        >
          {message.type === 'success' && <CheckCircle2 className="h-4 w-4" />}
          <span>{message.text}</span>
        </div>
      )}

      <Button type="submit" disabled={isPending} className="w-full">
        {isPending ? 'Modification en cours...' : 'Enregistrer les modifications'}
      </Button>
    </form>
  )
}
