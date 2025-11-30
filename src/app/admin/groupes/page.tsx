import { Suspense } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getTousLesGroupes, getStatsGroupes } from '@/lib/actions/groupes';
import { GroupesGrid } from './groupes-grid';
import { CreerGroupeModal } from './creer-groupe-modal';
import { Users, BookOpen, TrendingUp, Target } from 'lucide-react';

export const metadata = {
  title: 'Groupes | École Management',
  description: 'Gestion des groupes d\'élèves',
};

async function StatsGroupes() {
  const { data: stats } = await getStatsGroupes();

  if (!stats) {
    return null;
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Groupes</CardTitle>
          <BookOpen className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.total_groupes}</div>
          <p className="text-xs text-muted-foreground">
            {stats.groupes_actifs} actifs
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Élèves</CardTitle>
          <Users className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.total_eleves}</div>
          <p className="text-xs text-muted-foreground">
            Répartis dans les groupes
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Capacité Totale</CardTitle>
          <Target className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.capacite_totale}</div>
          <p className="text-xs text-muted-foreground">
            Places disponibles
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Taux Remplissage</CardTitle>
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.taux_remplissage}%</div>
          <p className="text-xs text-muted-foreground">
            {stats.total_eleves} / {stats.capacite_totale}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

async function ListeGroupes() {
  const { data: groupes, error } = await getTousLesGroupes({ actif: true });

  if (error) {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-destructive">Erreur : {error}</p>
        </CardContent>
      </Card>
    );
  }

  if (!groupes || groupes.length === 0) {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-muted-foreground text-center">Aucun groupe trouvé</p>
        </CardContent>
      </Card>
    );
  }

  return <GroupesGrid groupes={groupes} />;
}

export default function GroupesPage() {
  return (
    <div className="flex-1 space-y-8 p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Groupes</h2>
          <p className="text-muted-foreground">
            Visualisez et gérez tous les groupes d'élèves
          </p>
        </div>
        <CreerGroupeModal />
      </div>

      <Suspense
        fallback={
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
        }
      >
        <StatsGroupes />
      </Suspense>

      <Suspense
        fallback={
          <Card>
            <CardContent className="p-6">
              <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-24 bg-muted animate-pulse rounded" />
                ))}
              </div>
            </CardContent>
          </Card>
        }
      >
        <ListeGroupes />
      </Suspense>
    </div>
  );
}
