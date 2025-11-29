import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { getGroupeAvecEleves } from '@/lib/actions/groupes';
import { Users, UserCheck, Calendar, Clock, ArrowLeft, User } from 'lucide-react';
import Link from 'next/link';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps) {
  const { id } = await params;
  return {
    title: `Groupe ${id} | École Management`,
    description: 'Détails du groupe',
  };
}

async function GroupeDetails({ id }: { id: string }) {
  const { data: groupe, error } = await getGroupeAvecEleves(id);

  if (error || !groupe) {
    notFound();
  }

  const calculateAge = (dateNaissance: string | null) => {
    if (!dateNaissance) return null;
    const today = new Date();
    const birthDate = new Date(dateNaissance);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold">{groupe.nom}</h1>
            <Badge variant={groupe.actif ? 'default' : 'destructive'}>
              {groupe.actif ? 'Actif' : 'Inactif'}
            </Badge>
            {groupe.niveau && <Badge variant="secondary">{groupe.niveau}</Badge>}
          </div>
          {groupe.description && (
            <p className="text-muted-foreground mt-2">{groupe.description}</p>
          )}
        </div>
        <Link href="/admin/groupes">
          <Button variant="outline">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Retour
          </Button>
        </Link>
      </div>

      {/* Informations générales */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Élèves</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{groupe.total_eleves}</div>
            <p className="text-xs text-muted-foreground">
              {groupe.eleves_actifs} actifs
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Capacité Max</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {groupe.capacite_max || 'Non défini'}
            </div>
            {groupe.capacite_max && (
              <p className="text-xs text-muted-foreground">
                {Math.round((groupe.total_eleves / groupe.capacite_max) * 100)}% rempli
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Horaires</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-sm font-medium">
              {groupe.horaire_debut || '?'} - {groupe.horaire_fin || '?'}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Professeur</CardTitle>
            <UserCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {groupe.professeur ? (
              <div className="text-sm font-medium">
                {groupe.professeur.prenom} {groupe.professeur.nom}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground italic">Non affecté</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Jours de la semaine */}
      {groupe.jours_semaine && groupe.jours_semaine.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Jours de cours
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {groupe.jours_semaine.map((jour) => (
                <Badge key={jour} variant="outline">
                  {jour}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Liste des élèves */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Liste des élèves ({groupe.eleves.length})
          </CardTitle>
          <CardDescription>
            Tous les élèves inscrits dans ce groupe
          </CardDescription>
        </CardHeader>
        <CardContent>
          {groupe.eleves.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">
              Aucun élève inscrit dans ce groupe
            </p>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nom</TableHead>
                    <TableHead>Prénom</TableHead>
                    <TableHead>Âge</TableHead>
                    <TableHead>Sexe</TableHead>
                    <TableHead>Formule</TableHead>
                    <TableHead>Statut</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {groupe.eleves.map((eleve) => (
                    <TableRow key={eleve.id}>
                      <TableCell className="font-medium">{eleve.nom}</TableCell>
                      <TableCell>{eleve.prenom}</TableCell>
                      <TableCell>
                        {eleve.date_naissance
                          ? `${calculateAge(eleve.date_naissance)} ans`
                          : '-'}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize">
                          {eleve.sexe || '-'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">
                          {eleve.formule_inscription || '-'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={eleve.actif ? 'default' : 'destructive'}>
                          {eleve.actif ? 'Actif' : 'Inactif'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default async function GroupeDetailPage({ params }: PageProps) {
  const { id } = await params;

  return (
    <div className="flex-1 space-y-6 p-8 pt-6">
      <Suspense
        fallback={
          <div className="space-y-6">
            <div className="h-10 w-64 bg-muted animate-pulse rounded" />
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {[...Array(4)].map((_, i) => (
                <Card key={i}>
                  <CardHeader className="space-y-2">
                    <div className="h-4 w-20 bg-muted animate-pulse rounded" />
                  </CardHeader>
                  <CardContent>
                    <div className="h-8 w-16 bg-muted animate-pulse rounded" />
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        }
      >
        <GroupeDetails id={id} />
      </Suspense>
    </div>
  );
}
