import { Suspense } from 'react';
import { BookOpen, FileText } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import NoterRecitationButton from './noter-recitation-button';
import NoterEvaluationButton from './noter-evaluation-button';
import RecitationsListe from './recitations-liste';
import EvaluationsListe from './evaluations-liste';
import RecitationsStats from './recitations-stats';
import { getCurrentUserOrganisationType } from '@/lib/helpers/organisation';
import { getClassesProfesseurAvecEleves } from '@/lib/actions/professeurs';
import { getCurrentProfesseurId } from '@/lib/helpers/auth-professeur';
import { logger } from '@/lib/utils/logger';

// Revalidation automatique toutes les 10 secondes (données fréquemment modifiées)
export const revalidate = 10;

export default async function RecitationsPage() {
  try {
    // Détection du type d'organisation
    const orgType = await getCurrentUserOrganisationType();
    const isArabe = orgType === 'arabe';

    // Récupérer les classes et le professeur ID pour le bouton de notation
    const professeurId = await getCurrentProfesseurId();
    const classesResult = await getClassesProfesseurAvecEleves();
    const classes = classesResult.success ? classesResult.data || [] : [];

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            {isArabe ? <FileText className="h-8 w-8" /> : <BookOpen className="h-8 w-8" />}
            {isArabe ? 'Évaluations & Récitations' : 'Récitations du Coran'}
          </h1>
          <p className="text-gray-600 mt-2">
            {isArabe
              ? 'Notez les évaluations et récitations de vos élèves'
              : 'Notez les récitations de vos élèves et suivez leur progression'}
          </p>
        </div>
        <div className="flex gap-2">
          {isArabe && professeurId && (
            <NoterEvaluationButton classes={classes} professeurId={professeurId} />
          )}
          {/* Récitations disponibles pour TOUS (Arabe + Qoran) */}
          <NoterRecitationButton />
        </div>
      </div>

      {/* Statistiques rapides - Uniquement pour Coran */}
      {!isArabe && (
        <Suspense
          fallback={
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
            <RecitationsListe />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
  } catch (error) {
    logger.error('❌ [RecitationsPage] Erreur:', error);
    return (
      <div className="container mx-auto p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <h2 className="text-red-900 font-semibold text-lg mb-2">Erreur de chargement</h2>
          <p className="text-red-700">
            {error instanceof Error ? error.message : 'Une erreur est survenue'}
          </p>
        </div>
      </div>
    );
  }
}
