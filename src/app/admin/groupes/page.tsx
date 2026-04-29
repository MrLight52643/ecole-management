import { Suspense } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getTousLesGroupes, getStatsGroupes } from '@/lib/actions/groupes';
import { GroupesGrid } from './groupes-grid';
import { CreerGroupeModal } from './creer-groupe-modal';
import { Users, BookOpen, TrendingUp, Target, Archive } from 'lucide-react';
import { AdminStatCard } from '../admin-ui';

export const metadata = {
  title: 'Groupes | Mosquée Omar',
  description: 'Gestion des groupes d\'élèves',
};

async function StatsGroupes() {
  const { data: stats } = await getStatsGroupes();

  if (!stats) {
    return null;
  }

  return (
    <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
      <AdminStatCard label="Groupes actifs"   value={stats.groupes_actifs}   icon={BookOpen}    iconColor="text-green-500"  iconBg="bg-green-50"  sub={`${stats.total_groupes - stats.groupes_actifs} archivés`} subColor="text-gray-500" />
      <AdminStatCard label="Total élèves"     value={stats.total_eleves}     icon={Users}       iconColor="text-blue-500"   iconBg="bg-blue-50"   sub="Répartis dans les groupes" subColor="text-blue-500" />
      <AdminStatCard label="Capacité totale"  value={stats.capacite_totale}  icon={Target}      iconColor="text-purple-500" iconBg="bg-purple-50" sub="Places disponibles" subColor="text-purple-500" />
      <AdminStatCard label="Taux remplissage" value={`${stats.taux_remplissage}%`} icon={TrendingUp} iconColor="text-orange-500" iconBg="bg-orange-50" sub={`${stats.total_eleves} / ${stats.capacite_totale}`} subColor="text-orange-500" />
    </div>
  );
}

async function ListeGroupesActifs() {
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
          <p className="text-muted-foreground text-center">Aucun groupe actif</p>
        </CardContent>
      </Card>
    );
  }

  return <GroupesGrid groupes={groupes} isArchive={false} />;
}

async function ListeGroupesArchives() {
  const { data: groupes, error } = await getTousLesGroupes({ actif: false });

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
          <p className="text-muted-foreground text-center">Aucun groupe archivé</p>
        </CardContent>
      </Card>
    );
  }

  return <GroupesGrid groupes={groupes} isArchive={true} />;
}

export default function GroupesPage() {
  return (
    <div className="space-y-6">
      <div className="flex justify-end">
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

      <Tabs defaultValue="actifs" className="space-y-4">
        <TabsList>
          <TabsTrigger value="actifs" className="flex items-center gap-2">
            <BookOpen className="h-4 w-4" />
            Groupes Actifs
          </TabsTrigger>
          <TabsTrigger value="archives" className="flex items-center gap-2">
            <Archive className="h-4 w-4" />
            Archives
          </TabsTrigger>
        </TabsList>

        <TabsContent value="actifs">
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
            <ListeGroupesActifs />
          </Suspense>
        </TabsContent>

        <TabsContent value="archives">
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
            <ListeGroupesArchives />
          </Suspense>
        </TabsContent>
      </Tabs>
    </div>
  );
}
