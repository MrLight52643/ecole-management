import { Suspense } from 'react';
import { BookOpen } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import NoterRecitationButton from './noter-recitation-button';
import RecitationsListe from './recitations-liste';
import RecitationsStats from './recitations-stats';

export default function RecitationsPage() {
  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <BookOpen className="h-8 w-8" />
            Récitations du Coran
          </h1>
          <p className="text-gray-600 mt-2">
            Notez les récitations de vos élèves et suivez leur progression
          </p>
        </div>
        <NoterRecitationButton />
      </div>

      {/* Statistiques rapides */}
      <Suspense fallback={
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">
                Récitations du jour
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">...</div>
              <p className="text-xs text-gray-500">Chargement...</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">
                Cette semaine
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">...</div>
              <p className="text-xs text-gray-500">Chargement...</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">
                Ce mois
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">...</div>
              <p className="text-xs text-gray-500">Chargement...</p>
            </CardContent>
          </Card>
        </div>
      }>
        <RecitationsStats />
      </Suspense>

      {/* Liste des récitations */}
      <Card>
        <CardHeader>
          <CardTitle>Récitations récentes</CardTitle>
          <CardDescription>
            Historique des récitations de vos classes
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<div>Chargement...</div>}>
            <RecitationsListe />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}
