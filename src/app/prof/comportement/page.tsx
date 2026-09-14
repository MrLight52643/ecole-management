import { Suspense } from 'react';
import { Shield, TrendingDown, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import DeduirePointsButton from './deduire-points-button';
import SoldesClasseListe from './soldes-classe-liste';
import ComportementStats from './comportement-stats';
import PunitionsListe from './punitions-liste';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function ComportementPage() {
  return (
    <div className="container mx-auto p-4 md:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex-1">
          <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-2">
            <Shield className="h-6 w-6 md:h-8 md:w-8" />
            Comportement & Discipline
          </h1>
          <p className="text-sm md:text-base text-gray-600 dark:text-gray-400 mt-2">
            Gérez les points de comportement et les punitions de vos élèves
          </p>
        </div>
        <div className="w-full md:w-auto">
          <DeduirePointsButton />
        </div>
      </div>

      {/* Statistiques rapides */}
      <Suspense fallback={
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">
                Élèves en alerte
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-600">...</div>
              <p className="text-xs text-gray-500">Chargement...</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">
                Punitions en attente
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">...</div>
              <p className="text-xs text-gray-500">Chargement...</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">
                Déductions cette semaine
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">...</div>
              <p className="text-xs text-gray-500">Chargement...</p>
            </CardContent>
          </Card>
        </div>
      }>
        <ComportementStats />
      </Suspense>

      {/* Soldes et punitions */}
      <Tabs defaultValue="soldes" className="space-y-4">
        <TabsList>
          <TabsTrigger value="soldes" className="flex items-center gap-2">
            <TrendingDown className="h-4 w-4" />
            Soldes des élèves
          </TabsTrigger>
          <TabsTrigger value="punitions" className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            Punitions
          </TabsTrigger>
        </TabsList>

        <TabsContent value="soldes">
          <Card>
            <CardHeader>
              <CardTitle>Soldes points comportement</CardTitle>
              <CardDescription>
                Vue d&apos;ensemble des points de vos élèves (démarre à 100 points)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Suspense fallback={<div>Chargement...</div>}>
                <SoldesClasseListe />
              </Suspense>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="punitions">
          <Card>
            <CardHeader>
              <CardTitle>Punitions</CardTitle>
              <CardDescription>
                Punitions de vos élèves : modifiez-les, supprimez-les ou validez-les une fois effectuées
              </CardDescription>
            </CardHeader>
            <CardContent>
              <PunitionsListe />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Info système */}
      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="pt-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
            <div>
              <h3 className="font-semibold text-blue-900 mb-2">
                Système de points automatisé
              </h3>
              <ul className="text-sm text-blue-800 space-y-1">
                <li>• Chaque élève démarre avec <strong>100 points</strong></li>
                <li>• Les parents sont <strong>notifiés automatiquement</strong> sur leur dashboard</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
