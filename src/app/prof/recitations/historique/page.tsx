import { Suspense } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import RecitationsListe from '../recitations-liste';
import EvaluationsListe from '../evaluations-liste';
import RecitationsStats from '../recitations-stats';
import { getCurrentUserOrganisationType } from '@/lib/helpers/organisation';

// Revalidation automatique toutes les 10 secondes (données fréquemment modifiées)
export const revalidate = 10;

export default async function RecitationsHistoriquePage({
  searchParams,
}: {
  searchParams: Promise<{ classe?: string }>;
}) {
  const { classe } = await searchParams;
  const orgType = await getCurrentUserOrganisationType();
  const isArabe = orgType === 'arabe';

  return (
    <div className="space-y-6">
      {/* Statistiques rapides - Uniquement pour Coran */}
      {!isArabe && (
        <Suspense
          fallback={
            <div className="grid gap-4 md:grid-cols-3">
              {['Récitations du jour', 'Cette semaine', 'Ce mois'].map((titre) => (
                <Card key={titre}>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium text-gray-600">{titre}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">...</div>
                    <p className="text-xs text-gray-500">Chargement...</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          }
        >
          <RecitationsStats />
        </Suspense>
      )}

      {/* Liste des évaluations (uniquement pour Arabe) */}
      {isArabe && (
        <Card>
          <CardHeader>
            <CardTitle>Évaluations récentes</CardTitle>
            <CardDescription>
              Historique des évaluations manuelles de vos classes
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Suspense fallback={<div>Chargement...</div>}>
              <EvaluationsListe />
            </Suspense>
          </CardContent>
        </Card>
      )}

      {/* Liste des récitations (pour TOUS : Arabe + Qoran) */}
      <Card>
        <CardHeader>
          <CardTitle>Récitations récentes</CardTitle>
          <CardDescription>
            Historique des récitations du Coran de vos classes
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<div>Chargement...</div>}>
            <RecitationsListe classeId={classe} />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}
