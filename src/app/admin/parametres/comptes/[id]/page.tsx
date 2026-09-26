import { getAccountById } from '@/lib/actions/admin-system'
import { notFound } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { BackButton } from '@/components/ui/back-button'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { ResetPasswordSection } from './reset-password-section'
import { EditEmailSection } from './edit-email-section'
import { ParentEmailEditor } from '@/app/admin/parents/[id]/parent-email-editor'
import { ParentEnfantsManager } from '@/app/admin/parents/[id]/parent-enfants-manager'
import { getParentDetails, getFamilleParent } from '@/lib/actions/parents-admin'
import { ParentFamilleManager } from './parent-famille-manager'

export default async function CompteDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { data: account, error } = await getAccountById(id)

  if (error || !account) {
    notFound()
  }

  const estParent = account.roles?.includes('parent')
  const [detailsParent, famille] = estParent
    ? await Promise.all([getParentDetails(id), getFamilleParent(id)])
    : [null, null]
  const enfantsLies = (detailsParent?.parent?.enfants || []) as any[]
  const enfantsActifs = enfantsLies
    .filter((e) => e.actif)
    .map((e) => ({ id: e.eleve_id, nom: e.eleve.nom, prenom: e.eleve.prenom }))

  const getRoleBadge = (role: string) => {
    const colors: Record<string, string> = {
      admin: 'bg-blue-100 text-blue-700',
      professeur: 'bg-green-100 text-green-700',
      parent: 'bg-orange-100 text-orange-700',
    }

    const labels: Record<string, string> = {
      admin: 'Admin',
      professeur: 'Professeur',
      parent: 'Parent',
    }

    return (
      <Badge className={colors[role] || 'bg-gray-100 text-gray-700'}>
        {labels[role] || role}
      </Badge>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <BackButton fallbackHref="/admin/parametres/comptes" variant="ghost" size="sm">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Retour
        </BackButton>
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900">Détails du Compte</h1>
          <p className="text-gray-600 mt-2">
            Informations complètes du compte utilisateur
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {/* Informations générales */}
        <Card>
          <CardHeader>
            <CardTitle>Informations Générales</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-500">ID du compte</p>
                <p className="font-mono text-sm break-all">{account.id}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Rôle</p>
                <div className="mt-1">{getRoleBadge(account.role)}</div>
              </div>
              <div>
                <p className="text-sm text-gray-500">Email de connexion</p>
                <p className="text-sm break-all">{account.auth_email || 'Non renseigné'}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Statut</p>
                <div className="mt-1">
                  {account.actif ? (
                    <Badge className="bg-green-100 text-green-700">Actif</Badge>
                  ) : (
                    <Badge className="bg-red-100 text-red-700">Inactif</Badge>
                  )}
                </div>
              </div>
              <div>
                <p className="text-sm text-gray-500">Date de création</p>
                <p className="text-sm">
                  {new Date(account.created_at || '').toLocaleDateString('fr-FR')}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Informations professeur */}
        {account.professeur && (
          <Card>
            <CardHeader>
              <CardTitle>Informations Professeur</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-500">Nom complet</p>
                  <p className="font-medium">
                    {account.professeur.prenom} {account.professeur.nom}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Email</p>
                  <p className="text-sm">{account.professeur.email}</p>
                </div>
                {account.professeur.telephone && (
                  <div>
                    <p className="text-sm text-gray-500">Téléphone</p>
                    <p className="text-sm">{account.professeur.telephone}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {estParent && (
          <>
            <Card>
              <CardHeader>
                <CardTitle>Enfants</CardTitle>
              </CardHeader>
              <CardContent>
                <ParentEnfantsManager parentId={account.id} enfants={enfantsLies} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Famille</CardTitle>
              </CardHeader>
              <CardContent>
                <ParentFamilleManager
                  key={JSON.stringify([famille, enfantsActifs])}
                  parentId={account.id}
                  enfants={enfantsActifs}
                  parentsLies={famille?.parentsLies || []}
                  tuteur={famille?.tuteur || null}
                />
              </CardContent>
            </Card>
          </>
        )}

        {/* Actions */}
        <Card>
          <CardHeader>
            <CardTitle>Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-4">
              <Link href="/admin/parametres/permissions">
                <Button variant="outline">Gérer les permissions</Button>
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Modification email : un compte parent passe par l'editeur parent, qui propose la fusion en cas de conflit */}
        {account.roles?.includes('parent') ? (
          <Card>
            <CardHeader>
              <CardTitle>Modifier l&apos;email de connexion</CardTitle>
            </CardHeader>
            <CardContent>
              <ParentEmailEditor
                parentId={account.id}
                currentEmail={account.auth_email || ''}
                baseUrlApresFusion="/admin/parametres/comptes"
              />
            </CardContent>
          </Card>
        ) : (
          <EditEmailSection
            userId={account.user_id}
            currentEmail={account.auth_email || undefined}
            userName={account.professeur ? `${account.professeur.prenom} ${account.professeur.nom}` : undefined}
          />
        )}

        {/* Réinitialisation mot de passe */}
        <ResetPasswordSection
          userId={account.user_id}
          userEmail={account.auth_email || account.professeur?.email}
          userName={account.professeur ? `${account.professeur.prenom} ${account.professeur.nom}` : undefined}
        />
      </div>
    </div>
  )
}
