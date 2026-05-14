import { requireRole } from '@/lib/auth/actions'
import { getParentDetails } from '@/lib/actions/parents-admin'
import { notFound } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { ParentEmailEditor } from './parent-email-editor'
import { ParentPasswordEditor } from './parent-password-editor'
import { ParentEnfantsManager } from './parent-enfants-manager'

interface ParentDetailPageProps {
  params: Promise<{
    id: string
  }>
}

export default async function ParentDetailPage({ params }: ParentDetailPageProps) {
  await requireRole(['admin'])

  const { id } = await params
  const { parent, error } = await getParentDetails(id)

  if (error || !parent) {
    notFound()
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/admin/parents">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold">Détails du Compte Parent</h1>
          <p className="text-muted-foreground">{parent.email}</p>
        </div>
        <Badge variant={parent.actif ? 'default' : 'secondary'} className="ml-auto">
          {parent.actif ? 'Actif' : 'Inactif'}
        </Badge>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Informations générales */}
        <Card>
          <CardHeader>
            <CardTitle>Informations générales</CardTitle>
            <CardDescription>Informations du compte parent</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="text-sm font-medium text-muted-foreground">Parent</div>
              <div>{parent.nom_complet || 'Nom non renseigné'}</div>
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground">ID Compte</div>
              <div className="font-mono text-sm">{parent.id}</div>
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground">User ID (Auth)</div>
              <div className="font-mono text-sm">{parent.user_id}</div>
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground">Rôle(s)</div>
              <div className="flex gap-2 flex-wrap mt-1">
                {parent.roles && parent.roles.length > 0 ? (
                  parent.roles.map((role: string) => (
                    <Badge key={role} variant="outline">
                      {role}
                    </Badge>
                  ))
                ) : (
                  <Badge variant="outline">{parent.role}</Badge>
                )}
              </div>
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground">Date création</div>
              <div>{new Date(parent.created_at).toLocaleString('fr-FR')}</div>
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground">
                Accepte prise en charge
              </div>
              <div>
                {parent.accepte_prise_en_charge ? (
                  <Badge variant="outline" className="bg-green-50 text-green-700">
                    Oui
                  </Badge>
                ) : (
                  <Badge variant="outline">Non</Badge>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Modifier Email */}
        <Card>
          <CardHeader>
            <CardTitle>Modifier l'email</CardTitle>
            <CardDescription>
              Changer l'adresse email de connexion du parent
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ParentEmailEditor parentId={parent.id} currentEmail={parent.email} />
          </CardContent>
        </Card>

        {/* Réinitialiser mot de passe */}
        <Card>
          <CardHeader>
            <CardTitle>Réinitialiser le mot de passe</CardTitle>
            <CardDescription>
              Définir un nouveau mot de passe pour ce compte
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ParentPasswordEditor parentId={parent.id} />
          </CardContent>
        </Card>
      </div>

      {/* Gestion des enfants */}
      <Card>
        <CardHeader>
          <CardTitle>Enfants affectés</CardTitle>
          <CardDescription>
            Gérer les élèves liés à ce compte parent
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ParentEnfantsManager parentId={parent.id} enfants={parent.enfants || []} />
        </CardContent>
      </Card>
    </div>
  )
}
