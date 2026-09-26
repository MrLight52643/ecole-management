'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Plus, Loader2, Unlink, ExternalLink } from 'lucide-react'
import {
  detacherParent,
  rattacherFratrie,
  updateParentEleveRelation,
  updateTuteurEnfants,
} from '@/lib/actions/parents-admin'

interface ParentLie {
  id: string
  parent_account_id: string
  email: string | null
  eleve_id: string
  eleve_nom: string
  eleve_prenom: string
  relation: string | null
  contact_principal: boolean | null
}

interface Tuteur {
  nom_tuteur: string | null
  prenom_tuteur: string | null
  telephone_tuteur: string | null
  telephone_tuteur_2: string | null
  email_tuteur: string | null
}

interface ParentFamilleManagerProps {
  parentId: string
  enfants: { id: string; nom: string; prenom: string }[]
  parentsLies: ParentLie[]
  tuteur: Tuteur | null
}

const RELATIONS = [
  { value: 'parent', label: 'Parent' },
  { value: 'pere', label: 'Père' },
  { value: 'mere', label: 'Mère' },
  { value: 'tuteur', label: 'Tuteur légal' },
  { value: 'grand_parent', label: 'Grand-parent' },
  { value: 'autre', label: 'Autre' },
]

function RelationSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-full sm:w-[150px]">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {RELATIONS.map((r) => (
          <SelectItem key={r.value} value={r.value}>
            {r.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export function ParentFamilleManager({ parentId, enfants, parentsLies, tuteur }: ParentFamilleManagerProps) {
  const router = useRouter()
  const [loading, setLoading] = useState<string | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [ajout, setAjout] = useState({
    emails: '',
    relation: 'parent',
    nom: '',
    prenom: '',
    eleveIds: enfants.map((e) => e.id),
  })
  const [infos, setInfos] = useState({
    nom_tuteur: tuteur?.nom_tuteur ?? '',
    prenom_tuteur: tuteur?.prenom_tuteur ?? '',
    telephone_tuteur: tuteur?.telephone_tuteur ?? '',
    telephone_tuteur_2: tuteur?.telephone_tuteur_2 ?? '',
    email_tuteur: tuteur?.email_tuteur ?? '',
  })
  const [infosEleveIds, setInfosEleveIds] = useState<string[]>(enfants.map((e) => e.id))

  const parParent = new Map<string, ParentLie[]>()
  for (const lien of parentsLies) {
    parParent.set(lien.parent_account_id, [...(parParent.get(lien.parent_account_id) ?? []), lien])
  }

  const toggleId = (ids: string[], id: string) =>
    ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]

  const handleUpdateLien = async (
    liens: ParentLie[],
    field: 'relation' | 'contact_principal',
    value: string | boolean
  ) => {
    for (const lien of liens) {
      const result = await updateParentEleveRelation(lien.id, { [field]: value })
      if (!result.success) {
        toast.error(result.error || 'Erreur lors de la mise à jour')
        return
      }
    }
    toast.success('Lien mis à jour')
    router.refresh()
  }

  const handleDetacher = async (autreParentId: string, email: string | null) => {
    if (!confirm(`Détacher ${email || 'ce parent'} des enfants de ce compte ?`)) return

    setLoading(autreParentId)
    const result = await detacherParent(parentId, autreParentId)
    if (result.success) {
      toast.success('Parent détaché')
      router.refresh()
    } else {
      toast.error(result.error || 'Erreur lors du détachement')
    }
    setLoading(null)
  }

  const handleAjouter = async () => {
    setLoading('ajout')
    const result = await rattacherFratrie({
      eleveIds: ajout.eleveIds,
      comptesIds: [],
      emails: ajout.emails.split(/[\s,;]+/),
      relation: ajout.relation,
      nomTuteur: ajout.nom,
      prenomTuteur: ajout.prenom,
    })
    if (result.success) {
      toast.success(result.message || 'Parent(s) ajouté(s)')
      setDialogOpen(false)
      setAjout({ ...ajout, emails: '', nom: '', prenom: '' })
      router.refresh()
    } else {
      toast.error(result.error || 'Erreur lors de l\'ajout')
    }
    setLoading(null)
  }

  const handleSaveInfos = async () => {
    setLoading('infos')
    const result = await updateTuteurEnfants(infosEleveIds, infos)
    if (result.success) {
      toast.success('Infos tuteur enregistrées')
      router.refresh()
    } else {
      toast.error(result.error || 'Erreur lors de l\'enregistrement')
    }
    setLoading(null)
  }

  const EnfantsCheckboxes = ({ ids, onChange }: { ids: string[]; onChange: (ids: string[]) => void }) => (
    <div className="flex flex-wrap gap-4">
      {enfants.map((e) => (
        <label key={e.id} className="flex items-center gap-2 text-sm">
          <Checkbox checked={ids.includes(e.id)} onCheckedChange={() => onChange(toggleId(ids, e.id))} />
          {e.prenom} {e.nom}
        </label>
      ))}
    </div>
  )

  if (enfants.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Rattachez d&apos;abord un enfant à ce compte pour gérer les autres parents et les infos tuteur.
      </p>
    )
  }

  return (
    <div className="space-y-8">
      {/* Autres parents */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h3 className="font-semibold">Autres parents liés</h3>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="mr-2 h-4 w-4" />
                Ajouter des parents
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Ajouter des parents</DialogTitle>
                <DialogDescription>
                  Un email par ligne. Un compte existant est lié, sinon il est créé et ses identifiants sont envoyés par email.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Emails</Label>
                  <Textarea
                    rows={3}
                    placeholder={'maman@exemple.fr\npapa@exemple.fr'}
                    value={ajout.emails}
                    onChange={(e) => setAjout({ ...ajout, emails: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Prénom</Label>
                    <Input value={ajout.prenom} onChange={(e) => setAjout({ ...ajout, prenom: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label>Nom</Label>
                    <Input value={ajout.nom} onChange={(e) => setAjout({ ...ajout, nom: e.target.value })} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Relation</Label>
                  <RelationSelect value={ajout.relation} onChange={(relation) => setAjout({ ...ajout, relation })} />
                </div>
                <div className="space-y-2">
                  <Label>Enfants concernés</Label>
                  <EnfantsCheckboxes ids={ajout.eleveIds} onChange={(eleveIds) => setAjout({ ...ajout, eleveIds })} />
                </div>
                <Button
                  onClick={handleAjouter}
                  disabled={loading === 'ajout' || !ajout.emails.trim() || ajout.eleveIds.length === 0}
                  className="w-full"
                >
                  {loading === 'ajout' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Ajouter
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {parParent.size === 0 ? (
          <p className="text-sm text-muted-foreground">Aucun autre parent lié à ces enfants.</p>
        ) : (
          <div className="divide-y rounded-lg border">
            {[...parParent.entries()].map(([autreId, liens]) => (
              <div key={autreId} className="flex flex-wrap items-center gap-3 p-4">
                <div className="w-full min-w-0 sm:w-auto sm:flex-1">
                  <div className="font-medium break-all">{liens[0].email || 'Email non renseigné'}</div>
                  <div className="text-sm text-muted-foreground">
                    {liens.map((l) => `${l.eleve_prenom} ${l.eleve_nom}`).join(', ')}
                  </div>
                </div>
                <RelationSelect
                  value={liens[0].relation || 'parent'}
                  onChange={(value) => handleUpdateLien(liens, 'relation', value)}
                />
                <label className="flex items-center gap-2 text-sm">
                  <Switch
                    checked={liens.every((l) => l.contact_principal)}
                    onCheckedChange={(checked) => handleUpdateLien(liens, 'contact_principal', checked)}
                  />
                  Contact principal
                </label>
                <Link href={`/admin/parametres/comptes/${autreId}`}>
                  <Button variant="ghost" size="sm" title="Ouvrir le compte">
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDetacher(autreId, liens[0].email)}
                  disabled={loading === autreId}
                  title="Détacher ce parent"
                >
                  <Unlink className="h-4 w-4 text-red-600" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Infos tuteur */}
      <div className="space-y-4">
        <h3 className="font-semibold">Infos tuteur (fiche élève)</h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label>Prénom</Label>
            <Input value={infos.prenom_tuteur} onChange={(e) => setInfos({ ...infos, prenom_tuteur: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label>Nom</Label>
            <Input value={infos.nom_tuteur} onChange={(e) => setInfos({ ...infos, nom_tuteur: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label>Téléphone</Label>
            <Input value={infos.telephone_tuteur} onChange={(e) => setInfos({ ...infos, telephone_tuteur: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label>Téléphone 2</Label>
            <Input value={infos.telephone_tuteur_2} onChange={(e) => setInfos({ ...infos, telephone_tuteur_2: e.target.value })} />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label>Email tuteur</Label>
            <Input type="email" value={infos.email_tuteur} onChange={(e) => setInfos({ ...infos, email_tuteur: e.target.value })} />
          </div>
        </div>
        <div className="space-y-2">
          <Label>Appliquer aux enfants</Label>
          <EnfantsCheckboxes ids={infosEleveIds} onChange={setInfosEleveIds} />
        </div>
        <Button onClick={handleSaveInfos} disabled={loading === 'infos' || infosEleveIds.length === 0}>
          {loading === 'infos' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          Enregistrer les infos tuteur
        </Button>
      </div>
    </div>
  )
}
