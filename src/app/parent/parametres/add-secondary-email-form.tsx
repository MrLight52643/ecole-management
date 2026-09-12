'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { UserPlus, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { addSecondaryParentAccount } from '@/lib/actions/parent'
import { logger } from '@/lib/utils/logger';

export type EnfantLiable = {
  id: string
  prenom: string
  nom: string
  classe_nom: string | null
}

export default function AddSecondaryEmailForm({ enfants }: { enfants: EnfantLiable[] }) {
  const [nom, setNom] = useState('')
  const [prenom, setPrenom] = useState('')
  const [secondaryEmail, setSecondaryEmail] = useState('')
  const [secondaryPassword, setSecondaryPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [successInfo, setSuccessInfo] = useState<{ message: string; emailEnvoye: boolean } | null>(null)
  const [enfantsChoisis, setEnfantsChoisis] = useState<string[]>(() => enfants.map(e => e.id))

  const basculerEnfant = (id: string) => {
    setEnfantsChoisis(actuels =>
      actuels.includes(id) ? actuels.filter(x => x !== id) : [...actuels, id]
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSuccessInfo(null) // Réinitialiser le message

    if (!secondaryEmail || !secondaryEmail.includes('@')) {
      toast.error('Veuillez entrer une adresse email valide')
      return
    }

    if (nom.trim() && nom.trim().length < 2) {
      toast.error('Le nom doit contenir au moins 2 caractères')
      return
    }

    if (prenom.trim() && prenom.trim().length < 2) {
      toast.error('Le prénom doit contenir au moins 2 caractères')
      return
    }

    if (secondaryPassword && secondaryPassword.length < 6) {
      toast.error('Le mot de passe doit contenir au moins 6 caractères')
      return
    }

    if (enfantsChoisis.length === 0) {
      toast.error('Sélectionnez au moins un enfant')
      return
    }

    try {
      setIsLoading(true)

      const result = await addSecondaryParentAccount({
        nom: nom.trim() || undefined,
        prenom: prenom.trim() || undefined,
        email: secondaryEmail,
        password: secondaryPassword.trim() || undefined,
        eleveIds: enfantsChoisis,
      })

      if (result.success) {
        const message = result.data?.message || 'Compte secondaire créé avec succès'
        toast.success(message)
        setSuccessInfo({ message, emailEnvoye: result.data?.emailEnvoye ?? false })
        setNom('')
        setPrenom('')
        setSecondaryEmail('')
        setSecondaryPassword('')
        setEnfantsChoisis(enfants.map(en => en.id))
      } else {
        toast.error(result.error || 'Erreur lors de la création du compte')
      }
    } catch (error) {
      logger.error('Erreur ajout compte secondaire:', error)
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
          aux <strong>enfants que vous choisissez</strong>. Seul l&apos;email est obligatoire : les
          identifiants sont envoyés automatiquement à cette adresse. Les deux comptes pourront se
          connecter indépendamment et voir les informations de ces enfants.
        </p>
      </div>

      {successInfo && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 animate-in fade-in slide-in-from-top-2">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0">
              <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-green-900">
                Compte créé avec succès !
              </p>
              <p className="text-xs text-green-800 mt-1">
                {successInfo.message}
              </p>
              <p className="text-xs text-green-700 mt-2">
                {successInfo.emailEnvoye
                  ? 'Les identifiants de connexion ont été envoyés par email à cette adresse.'
                  : 'Le compte peut maintenant se connecter avec cet email.'}
              </p>
            </div>
          </div>
        </div>
      )}

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <Label>Enfants à lier</Label>
          <div className="flex gap-3 text-xs">
            <button
              type="button"
              onClick={() => setEnfantsChoisis(enfants.map(en => en.id))}
              disabled={isLoading}
              className="text-[#2dc5b2] hover:underline"
            >
              Tout
            </button>
            <button
              type="button"
              onClick={() => setEnfantsChoisis([])}
              disabled={isLoading}
              className="text-gray-500 hover:underline"
            >
              Aucun
            </button>
          </div>
        </div>

        {enfants.length === 0 ? (
          <p className="text-sm text-gray-500 rounded-lg border border-gray-200 px-3 py-3">
            Aucun enfant lié à votre compte.
          </p>
        ) : (
          <div className="rounded-lg border border-gray-200 divide-y divide-gray-100">
            {enfants.map(enfant => {
              const coche = enfantsChoisis.includes(enfant.id)
              return (
                <label
                  key={enfant.id}
                  className="flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-gray-50"
                >
                  <input
                    type="checkbox"
                    checked={coche}
                    onChange={() => basculerEnfant(enfant.id)}
                    disabled={isLoading}
                    className="h-4 w-4 rounded border-gray-300 accent-[#2dc5b2]"
                  />
                  <span className="text-sm text-gray-900">
                    {enfant.prenom} {enfant.nom}
                    <span className="text-xs text-gray-500">
                      {' '}
                      — {enfant.classe_nom || 'sans classe'}
                    </span>
                  </span>
                </label>
              )
            })}
          </div>
        )}

        <p className="text-xs text-muted-foreground mt-1">
          {enfantsChoisis.length} enfant(s) sélectionné(s) sur {enfants.length}
        </p>
      </div>

      <div>
        <Label htmlFor="nom">Nom (facultatif)</Label>
        <Input
          id="nom"
          type="text"
          placeholder="Ben Mahmoud"
          value={nom}
          onChange={(e) => setNom(e.target.value)}
          disabled={isLoading}
        />
      </div>

      <div>
        <Label htmlFor="prenom">Prénom (facultatif)</Label>
        <Input
          id="prenom"
          type="text"
          placeholder="Assia"
          value={prenom}
          onChange={(e) => setPrenom(e.target.value)}
          disabled={isLoading}
        />
        <p className="text-xs text-muted-foreground mt-1">
          Nom et prénom servent uniquement à personnaliser l&apos;email d&apos;invitation. Le nouveau
          parent les renseignera lui-même dans ses paramètres.
        </p>
      </div>

      <div>
        <Label htmlFor="secondary-email">Email</Label>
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
        <Label htmlFor="secondary-password">Mot de passe (facultatif)</Label>
        <Input
          id="secondary-password"
          type="password"
          placeholder="Laisser vide pour un mot de passe généré"
          value={secondaryPassword}
          onChange={(e) => setSecondaryPassword(e.target.value)}
          disabled={isLoading}
          minLength={6}
        />
        <p className="text-xs text-muted-foreground mt-1">
          Laissez vide : un mot de passe sera généré et envoyé par email. Si un compte existe déjà
          avec cet email, il conserve son mot de passe et ses informations actuelles.
        </p>
      </div>

      <Button
        type="submit"
        disabled={isLoading || enfantsChoisis.length === 0}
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
        ⚠️ Un compte sera créé avec cet email, ou le compte existant sera lié sans que ses
        informations soient modifiées. Dans les deux cas, ce compte aura accès aux enfants cochés
        ci-dessus.
      </p>
    </form>
  )
}
