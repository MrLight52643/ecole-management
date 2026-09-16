'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { togglePeriodeInscription } from '@/lib/actions/cycle-scolaire'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import { Power, Loader2, Info } from 'lucide-react'
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@/components/ui/alert'

interface ControleManuelPanelProps {
  periodeInscriptionActive: boolean
}

export function ControleManuelPanel({ periodeInscriptionActive }: ControleManuelPanelProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [isActive, setIsActive] = useState(periodeInscriptionActive)

  useEffect(() => setIsActive(periodeInscriptionActive), [periodeInscriptionActive])

  // Deux admins peuvent piloter la periode en meme temps : on relit l'etat
  // serveur au retour sur l'onglet plutot que de faire confiance a la copie locale.
  useEffect(() => {
    const resynchroniser = () => {
      if (document.visibilityState === 'visible') router.refresh()
    }
    document.addEventListener('visibilitychange', resynchroniser)
    window.addEventListener('focus', resynchroniser)
    return () => {
      document.removeEventListener('visibilitychange', resynchroniser)
      window.removeEventListener('focus', resynchroniser)
    }
  }, [router])

  const handleTogglePeriode = async () => {
    setLoading(true)

    const result = await togglePeriodeInscription()

    if (result.success) {
      setIsActive(result.data || false)
      toast.success(
        result.data
          ? 'Période d\'inscription activée'
          : 'Période d\'inscription désactivée'
      )
      router.refresh()
    } else {
      toast.error(result.error || 'Erreur lors de la modification')
    }

    setLoading(false)
  }

  return (
    <Card className="border-purple-200 bg-purple-50">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Power className="h-5 w-5 text-purple-600" />
              Contrôle Manuel Admin
            </CardTitle>
            <CardDescription>
              Contrôlez manuellement les périodes d'inscription sans dépendre des dates automatiques
            </CardDescription>
          </div>
          <Badge
            variant={isActive ? 'default' : 'secondary'}
            className={isActive ? 'bg-green-600' : ''}
          >
            {isActive ? 'ACTIVÉE' : 'DÉSACTIVÉE'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert>
          <Info className="h-4 w-4" />
          <AlertTitle>Mode de contrôle</AlertTitle>
          <AlertDescription>
            Lorsque vous activez manuellement la période d'inscription, elle restera active
            jusqu'à ce que vous la désactiviez, indépendamment des dates (mars-août).
          </AlertDescription>
        </Alert>

        <div className="flex items-center justify-between rounded-lg border border-border p-4 bg-card">
          <div className="space-y-0.5">
            <Label htmlFor="periode-toggle" className="text-base font-medium">
              Période de réinscription
            </Label>
            <div className="text-sm text-muted-foreground">
              {isActive
                ? 'Les élèves peuvent être marqués comme réinscrits'
                : 'Les réinscriptions sont fermées'}
            </div>
          </div>
          <div className="flex items-center gap-3">
            {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
            <Switch
              id="periode-toggle"
              checked={isActive}
              onCheckedChange={handleTogglePeriode}
              disabled={loading}
              className="data-[state=checked]:bg-green-600"
            />
          </div>
        </div>

        <div className="text-sm text-muted-foreground rounded-lg bg-card p-3 border border-border">
          <p className="font-medium mb-1">Actions disponibles quand activé:</p>
          <ul className="list-disc list-inside space-y-1 ml-2">
            <li>Marquer/démarquer manuellement la réinscription d'un élève</li>
            <li>Archiver/réactiver des élèves individuellement</li>
            <li>Gérer le cycle scolaire selon vos besoins</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  )
}
