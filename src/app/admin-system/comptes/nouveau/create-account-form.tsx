'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { createAccount, CreateAccountData } from '@/lib/actions/admin-system'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'

export default function CreateAccountForm() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState<CreateAccountData>({
    email: '',
    password: '',
    role: 'parent',
    prenom: '',
    nom: '',
    telephone: '',
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    // Validation
    if (!formData.email || !formData.password || !formData.role) {
      toast.error('Veuillez remplir tous les champs obligatoires')
      setLoading(false)
      return
    }

    if (formData.role === 'professeur' && (!formData.prenom || !formData.nom)) {
      toast.error('Le prénom et le nom sont obligatoires pour un professeur')
      setLoading(false)
      return
    }

    const result = await createAccount(formData)

    if (result.success) {
      toast.success('Compte créé avec succès')
      router.push('/admin-system/comptes')
    } else {
      toast.error(result.error || 'Erreur lors de la création du compte')
    }

    setLoading(false)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Informations du Compte</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Email */}
          <div className="space-y-2">
            <Label htmlFor="email">
              Email <span className="text-red-600">*</span>
            </Label>
            <Input
              id="email"
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="utilisateur@example.com"
              required
            />
          </div>

          {/* Mot de passe */}
          <div className="space-y-2">
            <Label htmlFor="password">
              Mot de passe <span className="text-red-600">*</span>
            </Label>
            <Input
              id="password"
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder="Minimum 6 caractères"
              minLength={6}
              required
            />
            <p className="text-sm text-gray-500">Le mot de passe doit contenir au moins 6 caractères</p>
          </div>

          {/* Rôle */}
          <div className="space-y-2">
            <Label htmlFor="role">
              Rôle <span className="text-red-600">*</span>
            </Label>
            <Select
              value={formData.role}
              onValueChange={(value: any) => setFormData({ ...formData, role: value })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="parent">Parent</SelectItem>
                <SelectItem value="professeur">Professeur</SelectItem>
                <SelectItem value="admin">Administrateur</SelectItem>
                <SelectItem value="admin_system">Super Administrateur</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Champs conditionnels pour professeur */}
          {formData.role === 'professeur' && (
            <>
              <div className="space-y-2">
                <Label htmlFor="prenom">
                  Prénom <span className="text-red-600">*</span>
                </Label>
                <Input
                  id="prenom"
                  type="text"
                  value={formData.prenom}
                  onChange={(e) => setFormData({ ...formData, prenom: e.target.value })}
                  placeholder="Prénom du professeur"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="nom">
                  Nom <span className="text-red-600">*</span>
                </Label>
                <Input
                  id="nom"
                  type="text"
                  value={formData.nom}
                  onChange={(e) => setFormData({ ...formData, nom: e.target.value })}
                  placeholder="Nom du professeur"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="telephone">Téléphone</Label>
                <Input
                  id="telephone"
                  type="tel"
                  value={formData.telephone}
                  onChange={(e) => setFormData({ ...formData, telephone: e.target.value })}
                  placeholder="06 12 34 56 78"
                />
              </div>
            </>
          )}

          {/* Boutons */}
          <div className="flex gap-4 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
              disabled={loading}
            >
              Annuler
            </Button>
            <Button type="submit" disabled={loading} className="bg-red-600 hover:bg-red-700">
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Création...
                </>
              ) : (
                'Créer le Compte'
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
