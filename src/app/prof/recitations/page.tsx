import { Suspense } from 'react';
import { BookOpen, FileText } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import NoterRecitationButton from './noter-recitation-button';
import NoterEvaluationButton from './noter-evaluation-button';
import RecitationsListe from './recitations-liste';
import EvaluationsListe from './evaluations-liste';
import RecitationsStats from './recitations-stats';
import DevoirsRecitationListe from './devoirs-recitation-liste';
import DevoirClasseButton from './devoir-classe-button';
import { getCurrentUserOrganisationType } from '@/lib/helpers/organisation';
import { getClassesProfesseurAvecEleves } from '@/lib/actions/professeurs';
import { getCurrentProfesseurId } from '@/lib/helpers/auth-professeur';
import { logger } from '@/lib/utils/logger';

// Revalidation automatique toutes les 10 secondes (données fréquemment modifiées)
export const revalidate = 10;

export default async function RecitationsPage({
  searchParams,
}: {
  searchParams: Promise<{ classe?: string }>;
}) {
  try {
    const { classe } = await searchParams;
    // Détection du type d'organisation
    const orgType = await getCurrentUserOrganisationType();
    const isArabe = orgType === 'arabe';

    // Récupérer les classes et le professeur ID pour le bouton de notation
    const professeurId = await getCurrentProfesseurId();
    const classesResult = await getClassesProfesseurAvecEleves();
    const classes = classesResult.success ? classesResult.data || [] : [];

  return (
    <div className="container mx-auto p-4 md:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex-1">
          <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-2">
            {isArabe ? <FileText className="h-6 w-6 md:h-8 md:w-8" /> : <BookOpen className="h-6 w-6 md:h-8 md:w-8" />}
            {isArabe ? 'Évaluations & Récitations' : 'Récitations du Coran'}
          </h1>
          <p className="text-sm md:text-base text-gray-600 dark:text-gray-400 mt-2">
            {isArabe
              ? 'Notez les évaluations et récitations de vos élèves'
              : 'Notez les récitations de vos élèves et suivez leur progression'}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
          {isArabe && professeurId && (
            <NoterEvaluationButton classes={classes} professeurId={professeurId} />
          )}
          {/* Récitations disponibles pour TOUS (Arabe + Qoran) */}
          <NoterRecitationButton />
          {/* Devoir groupé : uniquement Coran, comme la carte "Devoirs de récitation" */}
          {!isArabe && <DevoirClasseButton />}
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

      {/* Devoirs de récitation donnés à l'avance (pour TOUS : Arabe + Qoran) */}
      {!isArabe && (
        <Card>
          <CardHeader>
            <CardTitle>Devoirs de récitation</CardTitle>
            <CardDescription>
              Ce que chaque élève doit réciter à la prochaine séance — préremplit automatiquement le formulaire le jour venu
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Suspense fallback={<div>Chargement...</div>}>
              <DevoirsRecitationListe classeId={classe} />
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
