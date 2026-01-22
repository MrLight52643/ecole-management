import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getEleves, getStatistiquesEleves } from '@/lib/actions/eleves';
import { ElevesTable } from './eleves-table';
import { CreateEleveButton } from './create-eleve-button';
import { DesactiverTousElevesButton } from './desactiver-tous-eleves-button';
import { Users, UserCheck, UserX, GraduationCap, AlertCircle } from 'lucide-react';

// ISR: Revalidate toutes les 30 secondes
export const revalidate = 30;

export default async function ElevesPage() {
  const [result, statsResult] = await Promise.all([
    getEleves(),
    getStatistiquesEleves(),
  ]);

  if (!result.success || !result.data) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Élèves</h2>
            <p className="text-muted-foreground">
              Gestion des élèves inscrits
            </p>
          </div>
        </div>

        <Card>
          <CardContent className="pt-6">
            <p className="text-red-600">Erreur: {result.error}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const eleves = result.data;
  const totalElevesActifs = eleves.filter(eleve => eleve.actif).length;
  const stats = statsResult.success ? statsResult.data : null;

  // Couleurs pour les formules
  const formuleColors: Record<string, string> = {
    'Coran Homme': 'bg-blue-500',
    'Coran Femme': 'bg-purple-500',
    'Coran Enfant': 'bg-green-500',
    'Arabe': 'bg-orange-500',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Élèves</h2>
          <p className="text-muted-foreground">
            {eleves.length} élève{eleves.length > 1 ? 's' : ''} inscrit{eleves.length > 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <DesactiverTousElevesButton totalElevesActifs={totalElevesActifs} />
          <CreateEleveButton />
        </div>
      </div>

      {/* KPIs Statistiques */}
      {stats && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.actifs}</div>
              <p className="text-xs text-muted-foreground">Élèves actifs</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Genre</CardTitle>
              <UserCheck className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                <span className="text-blue-600">{stats.garcons}</span>
                <span className="text-muted-foreground mx-1">/</span>
                <span className="text-purple-600">{stats.filles}</span>
              </div>
              <p className="text-xs text-muted-foreground">Garçons / Filles</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Âge moyen</CardTitle>
              <GraduationCap className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.avgAge} ans</div>
              <p className="text-xs text-muted-foreground">Moyenne des élèves</p>
            </CardContent>
          </Card>

          <Card className={stats.nonAffectes > 0 ? 'border-orange-200 bg-orange-50' : ''}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Non affectés</CardTitle>
              <AlertCircle className={`h-4 w-4 ${stats.nonAffectes > 0 ? 'text-orange-600' : 'text-muted-foreground'}`} />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${stats.nonAffectes > 0 ? 'text-orange-600' : ''}`}>
                {stats.nonAffectes}
              </div>
              <p className="text-xs text-muted-foreground">Sans classe</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Archivés</CardTitle>
              <UserX className="h-4 w-4 text-gray-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-gray-500">{stats.inactifs}</div>
              <p className="text-xs text-muted-foreground">Élèves inactifs</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Répartition par formule */}
      {stats && stats.parFormule.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Répartition par formule</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3">
              {stats.parFormule.map(({ formule, count }) => (
                <div key={formule} className="flex items-center gap-2">
                  <Badge className={formuleColors[formule] || 'bg-gray-500'}>
                    {formule}
                  </Badge>
                  <span className="text-sm font-medium">{count}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Liste des Élèves</CardTitle>
          <CardDescription>
            Consultez et gérez les élèves inscrits dans la Mosquée
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ElevesTable eleves={eleves} />
        </CardContent>
      </Card>
    </div>
  );
}
