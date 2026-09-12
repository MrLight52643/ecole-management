'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  toggleReinscriptionEleve,
  archiverEleveManuel,
  reactiverAncienEleve,
} from '@/lib/actions/cycle-scolaire'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import { CheckCircle, XCircle, Archive, RotateCcw, Loader2, Settings } from 'lucide-react'

interface EleveActionsManuellesProps {
  eleveId: string
  statutEleve: 'actif' | 'ancien_eleve'
  reinscrit: boolean
  nom: string
  prenom: string
}

export function EleveActionsManuellesClient({
  eleveId,
  statutEleve,
  reinscrit,
  nom,
  prenom,
}: EleveActionsManuellesProps) {
  const router = useRouter()
  const [loading, setLoading] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [dialogOpen, setDialogOpen] = useState<string | null>(null)

  const nomComplet = `${prenom} ${nom}`

  const handleToggleReinscription = async (newValue: boolean) => {
    setLoading('reinscription')

    const result = await toggleReinscriptionEleve(eleveId, newValue, note || undefined)

    if (result.success) {
      toast.success(
        newValue
          ? `${nomComplet} marqué comme réinscrit`
          : `Réinscription annulée pour ${nomComplet}`
      )
      setNote('')
      setDialogOpen(null)
      router.refresh()
    } else {
      toast.error(result.error || 'Erreur lors de la modification')
    }

    setLoading(null)
  }

  const handleArchiver = async () => {
    setLoading('archiver')

    const result = await archiverEleveManuel(eleveId, note || undefined)

    if (result.success) {
      toast.success(`${nomComplet} archivé en tant qu'ancien élève`)
      setNote('')
      setDialogOpen(null)
      router.refresh()
    } else {
      toast.error(result.error || 'Erreur lors de l\'archivage')
    }

    setLoading(null)
  }

  const handleReactiver = async () => {
    setLoading('reactiver')

    const result = await reactiverAncienEleve(eleveId, note || undefined)

    if (result.success) {
      toast.success(`${nomComplet} réactivé avec succès`)
      setNote('')
      setDialogOpen(null)
      router.refresh()
    } else {
      toast.error(result.error || 'Erreur lors de la réactivation')
    }

    setLoading(null)
  }

  return (
    <Card className="border-purple-200 bg-purple-50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Settings className="h-5 w-5 text-purple-600" />
          Actions Manuelles Admin
        </CardTitle>
        <CardDescription>
          Contrôle manuel du statut de réinscription et d'archivage de l'élève
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {statutEleve === 'actif' ? (
          <>
            {/* Toggle Réinscription */}
            <div className="flex items-center justify-between rounded-lg border border-border bg-card p-4">
              <div className="space-y-1">
                <div className="font-medium">Statut de réinscription</div>
                <div className="text-sm text-muted-foreground">
                  <Badge variant={reinscrit ? 'default' : 'secondary'}>
                    {reinscrit ? 'Réinscrit' : 'Non réinscrit'}
                  </Badge>
                </div>
              </div>
              <div className="flex gap-2">
                {!reinscrit ? (
                  <Dialog open={dialogOpen === 'marquer'} onOpenChange={(open) => setDialogOpen(open ? 'marquer' : null)}>
                    <DialogTrigger asChild>
                      <Button size="sm" variant="outline" className="bg-green-50 text-green-700 border-green-300">
                        <CheckCircle className="h-4 w-4 mr-1" />
                        Marquer réinscrit
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Marquer comme réinscrit</DialogTitle>
                        <DialogDescription>
                          Marquer {nomComplet} comme réinscrit pour l'année suivante
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-2">
                        <Label htmlFor="note-reinscrit">Note (optionnel)</Label>
                        <Textarea
                          id="note-reinscrit"
                          placeholder="Raison ou remarque..."
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                        />
                      </div>
                      <DialogFooter>
                        <Button
                          variant="outline"
                          onClick={() => {
                            setDialogOpen(null)
                            setNote('')
                          }}
                        >
                          Annuler
                        </Button>
                        <Button
                          onClick={() => handleToggleReinscription(true)}
                          disabled={loading === 'reinscription'}
                        >
                          {loading === 'reinscription' ? (
                            <>
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              Enregistrement...
                            </>
                          ) : (
                            'Confirmer'
                          )}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                ) : (
                  <Dialog open={dialogOpen === 'annuler'} onOpenChange={(open) => setDialogOpen(open ? 'annuler' : null)}>
                    <DialogTrigger asChild>
                      <Button size="sm" variant="outline" className="bg-orange-50 text-orange-700 border-orange-300">
                        <XCircle className="h-4 w-4 mr-1" />
                        Annuler réinscription
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Annuler la réinscription</DialogTitle>
                        <DialogDescription>
                          Annuler la réinscription de {nomComplet}
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-2">
                        <Label htmlFor="note-annuler">Note (optionnel)</Label>
                        <Textarea
                          id="note-annuler"
                          placeholder="Raison de l'annulation..."
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                        />
                      </div>
                      <DialogFooter>
                        <Button
                          variant="outline"
                          onClick={() => {
                            setDialogOpen(null)
                            setNote('')
                          }}
                        >
                          Annuler
                        </Button>
                        <Button
                          variant="destructive"
                          onClick={() => handleToggleReinscription(false)}
                          disabled={loading === 'reinscription'}
                        >
                          {loading === 'reinscription' ? (
                            <>
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              Annulation...
                            </>
                          ) : (
                            'Confirmer l\'annulation'
                          )}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                )}
              </div>
            </div>

            {/* Archiver élève */}
            <div className="flex items-center justify-between rounded-lg border border-border bg-card p-4">
              <div className="space-y-1">
                <div className="font-medium">Archivage manuel</div>
                <div className="text-sm text-muted-foreground">
                  Passer l'élève en ancien élève
                </div>
              </div>
              <Dialog open={dialogOpen === 'archiver'} onOpenChange={(open) => setDialogOpen(open ? 'archiver' : null)}>
                <DialogTrigger asChild>
                  <Button size="sm" variant="outline" className="bg-red-50 text-red-700 border-red-300">
                    <Archive className="h-4 w-4 mr-1" />
                    Archiver l'élève
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Archiver l'élève</DialogTitle>
                    <DialogDescription>
                      Passer {nomComplet} en ancien élève. L'élève sera désactivé.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-2">
                    <Label htmlFor="note-archiver">Note (optionnel)</Label>
                    <Textarea
                      id="note-archiver"
                      placeholder="Raison de l'archivage..."
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                    />
                  </div>
                  <DialogFooter>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setDialogOpen(null)
                        setNote('')
                      }}
                    >
                      Annuler
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={handleArchiver}
                      disabled={loading === 'archiver'}
                    >
                      {loading === 'archiver' ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Archivage...
                        </>
                      ) : (
                        'Confirmer l\'archivage'
                      )}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </>
        ) : (
          // Élève ancien - Bouton réactiver
          <div className="flex items-center justify-between rounded-lg border border-border bg-card p-4">
            <div className="space-y-1">
              <div className="font-medium">Réactivation</div>
              <div className="text-sm text-muted-foreground">
                Remettre l'élève en statut actif
              </div>
            </div>
            <Dialog open={dialogOpen === 'reactiver'} onOpenChange={(open) => setDialogOpen(open ? 'reactiver' : null)}>
              <DialogTrigger asChild>
                <Button size="sm" variant="outline" className="bg-green-50 text-green-700 border-green-300">
                  <RotateCcw className="h-4 w-4 mr-1" />
                  Réactiver l'élève
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Réactiver l'élève</DialogTitle>
                  <DialogDescription>
                    Remettre {nomComplet} en statut actif
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-2">
                  <Label htmlFor="note-reactiver">Note (optionnel)</Label>
                  <Textarea
                    id="note-reactiver"
                    placeholder="Raison de la réactivation..."
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </div>
                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setDialogOpen(null)
                      setNote('')
                    }}
                  >
                    Annuler
                  </Button>
                  <Button
                    onClick={handleReactiver}
                    disabled={loading === 'reactiver'}
                  >
                    {loading === 'reactiver' ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Réactivation...
                      </>
                    ) : (
                      'Confirmer la réactivation'
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
