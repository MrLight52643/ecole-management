import { Suspense } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { History, Settings, TrendingUp } from 'lucide-react';
import HistoriqueSection from './historique-section';
import MotifsSection from './motifs-section';
import AjusterPointsSection from './ajuster-points-section';

export const metadata = {
  title: 'Gestion Comportement | Mosquée Omar',
  description: 'Historique des déductions et gestion des motifs',
};

export default function ComportementsAdminPage() {
  return (
    <div className="flex-1 space-y-8 p-8 pt-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Gestion du Comportement</h2>
        <p className="text-muted-foreground">
          Historique complet des déductions et gestion des motifs prédéfinis
        </p>
      </div>

      <Tabs defaultValue="historique" className="space-y-4">
        <TabsList>
          <TabsTrigger value="historique" className="flex items-center gap-2">
            <History className="h-4 w-4" />
            Historique des déductions
          </TabsTrigger>
          <TabsTrigger value="motifs" className="flex items-center gap-2">
            <Settings className="h-4 w-4" />
            Gestion des motifs
          </TabsTrigger>
          <TabsTrigger value="ajuster" className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            Modifier Points
          </TabsTrigger>
        </TabsList>

        <TabsContent value="historique">
          <Suspense
            fallback={
              <Card>
                <CardContent className="p-6">
                  <div className="space-y-4">
                    {[...Array(5)].map((_, i) => (
                      <div key={i} className="h-16 bg-muted animate-pulse rounded" />
                    ))}
                  </div>
                </CardContent>
              </Card>
            }
          >
            <HistoriqueSection />
          </Suspense>
        </TabsContent>

        <TabsContent value="motifs">
          <Suspense
            fallback={
              <Card>
                <CardContent className="p-6">
                  <div className="space-y-4">
                    {[...Array(3)].map((_, i) => (
                      <div key={i} className="h-20 bg-muted animate-pulse rounded" />
                    ))}
                  </div>
                </CardContent>
              </Card>
            }
          >
            <MotifsSection />
          </Suspense>
        </TabsContent>

        <TabsContent value="ajuster">
          <Suspense
            fallback={
              <Card>
                <CardContent className="p-6">
                  <div className="space-y-4">
                    {[...Array(3)].map((_, i) => (
                      <div key={i} className="h-20 bg-muted animate-pulse rounded" />
                    ))}
                  </div>
                </CardContent>
              </Card>
            }
          >
            <AjusterPointsSection />
          </Suspense>
        </TabsContent>
      </Tabs>
    </div>
  );
}
