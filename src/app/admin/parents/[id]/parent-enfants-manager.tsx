'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import {
  addEnfantToParent,
  removeEnfantFromParent,
  updateParentEleveRelation,
} from '@/lib/actions/parents-admin'
import { searchEleves } from '@/lib/actions/eleves'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import { Plus, Trash2, Loader2, User } from 'lucide-react'

interface Enfant {
  id: string
  eleve_id: string
  relation: string | null
  contact_principal: boolean | null
  actif: boolean
  created_at: string
  eleve: {
    id: string
    nom: string
    prenom: string
    date_naissance: string
    actif: boolean
    classe: {
      id: string
      nom: string
    } | null
  }
}

interface ParentEnfantsManagerProps {
  parentId: string
  enfants: Enfant[]
}

export function ParentEnfantsManager({ parentId, enfants }: ParentEnfantsManagerProps) {
  const router = useRouter()
  const [loading, setLoading] = useState<string | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [searchEleve, setSearchEleve] = useState('')
  const [resultats, setResultats] = useState<{ id: string; nom: string; prenom: string }[]>([])
  const [newEnfant, setNewEnfant] = useState({
    eleveId: '',
    relation: 'parent',
    contactPrincipal: false,
  })

  const handleSearchEleve = async (value: string) => {
    setSearchEleve(value)
    setNewEnfant((prev) => ({ ...prev, eleveId: '' }))
    if (value.trim().length < 2) {
      setResultats([])
      return
    }
    const result = await searchEleves(value.trim())
    setResultats(result.success && result.data ? result.data.slice(0, 20) : [])
  }

  const handleRemoveEnfant = async (relationId: string, eleveName: string) => {
    if (!confirm(`Êtes-vous sûr de vouloir retirer ${eleveName} de ce compte parent ?`)) {
      return
    }

    setLoading(relationId)

    const result = await removeEnfantFromParent(relationId)

    if (result.success) {
      toast.success('Élève retiré avec succès')
      router.refresh()
    } else {
      toast.error(result.error || 'Erreur lors du retrait')
    }

    setLoading(null)
  }

  const handleAddEnfant = async () => {
    if (!newEnfant.eleveId) {
      toast.error('Veuillez sélectionner un élève')
      return
    }

    setLoading('add')

    const result = await addEnfantToParent(
      parentId,
      newEnfant.eleveId,
      newEnfant.relation,
      newEnfant.contactPrincipal
    )

    if (result.success) {
      toast.success('Élève ajouté avec succès')
      setDialogOpen(false)
      setNewEnfant({ eleveId: '', relation: 'parent', contactPrincipal: false })
      setSearchEleve('')
      setResultats([])
      router.refresh()
    } else {
      toast.error(result.error || 'Erreur lors de l\'ajout')
    }

    setLoading(null)
  }

  const handleUpdateRelation = async (
    relationId: string,
    field: 'relation' | 'contact_principal',
    value: string | boolean
  ) => {
    const result = await updateParentEleveRelation(relationId, { [field]: value })

    if (result.success) {
      toast.success('Relation mise à jour')
      router.refresh()
    } else {
      toast.error(result.error || 'Erreur lors de la mise à jour')
    }
  }

  const enfantsActifs = enfants.filter((e) => e.actif)

  return (
    <div className="space-y-4">
      {/* Bouton Ajouter */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogTrigger asChild>
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Ajouter un enfant
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajouter un enfant</DialogTitle>
            <DialogDescription>
              Affecter un élève à ce compte parent
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Rechercher un élève</Label>
              <Input
                placeholder="Nom ou prénom de l'élève..."
                value={searchEleve}
                onChange={(e) => handleSearchEleve(e.target.value)}
              />
              {resultats.length > 0 && (
                <div className="max-h-48 overflow-y-auto rounded-md border">
                  {resultats.map((eleve) => (
                    <button
                      key={eleve.id}
                      type="button"
                      onClick={() => setNewEnfant({ ...newEnfant, eleveId: eleve.id })}
                      className={`block w-full px-3 py-2 text-left text-sm hover:bg-muted ${
                        newEnfant.eleveId === eleve.id ? 'bg-muted font-medium' : ''
                      }`}
                    >
                      {eleve.prenom} {eleve.nom}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="relation">Type de relation</Label>
              <Select
                value={newEnfant.relation}
                onValueChange={(value) =>
                  setNewEnfant({ ...newEnfant, relation: value })
                }
              >
                <SelectTrigger id="relation">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="parent">Parent</SelectItem>
                  <SelectItem value="tuteur">Tuteur légal</SelectItem>
                  <SelectItem value="grand_parent">Grand-parent</SelectItem>
                  <SelectItem value="autre">Autre</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center space-x-2">
              <Switch
                id="contactPrincipal"
                checked={newEnfant.contactPrincipal}
                onCheckedChange={(checked) =>
                  setNewEnfant({ ...newEnfant, contactPrincipal: checked })
                }
              />
              <Label htmlFor="contactPrincipal">Contact principal</Label>
            </div>

            <Button
              onClick={handleAddEnfant}
              disabled={loading === 'add' || !newEnfant.eleveId}
              className="w-full"
            >
              {loading === 'add' ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Ajout en cours...
                </>
              ) : (
                'Ajouter l\'enfant'
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Tableau des enfants */}
      {enfantsActifs.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <User className="mx-auto h-12 w-12 text-muted-foreground" />
          <p className="mt-4 text-sm text-muted-foreground">
            Aucun enfant affecté à ce compte
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-border overflow-x-auto bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Élève</TableHead>
                <TableHead className="hidden md:table-cell">Classe</TableHead>
                <TableHead>Relation</TableHead>
                <TableHead>Principal</TableHead>
                <TableHead className="hidden md:table-cell">Date affectation</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {enfantsActifs.map((enfant) => (
                <TableRow key={enfant.id}>
                  <TableCell>
                    <div>
                      <div className="font-medium">
                        {enfant.eleve.prenom} {enfant.eleve.nom}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {new Date(enfant.eleve.date_naissance).toLocaleDateString('fr-FR')}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {enfant.eleve.classe ? (
                      <Badge variant="outline">{enfant.eleve.classe.nom}</Badge>
                    ) : (
                      <span className="text-muted-foreground">Non affecté</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Select
                      value={enfant.relation || 'parent'}
                      onValueChange={(value) =>
                        handleUpdateRelation(enfant.id, 'relation', value)
                      }
                    >
                      <SelectTrigger className="w-32 md:w-40">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="parent">Parent</SelectItem>
                        <SelectItem value="tuteur">Tuteur légal</SelectItem>
                        <SelectItem value="grand_parent">Grand-parent</SelectItem>
                        <SelectItem value="autre">Autre</SelectItem>
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={enfant.contact_principal || false}
                      onCheckedChange={(checked) =>
                        handleUpdateRelation(enfant.id, 'contact_principal', checked)
                      }
                    />
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {new Date(enfant.created_at).toLocaleDateString('fr-FR')}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        handleRemoveEnfant(
                          enfant.id,
                          `${enfant.eleve.prenom} ${enfant.eleve.nom}`
                        )
                      }
                      disabled={loading === enfant.id}
                    >
                      {loading === enfant.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <>
                          <Trash2 className="h-4 w-4 md:mr-1 text-red-600" />
                          <span className="hidden md:inline">Retirer</span>
                        </>
                      )}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
