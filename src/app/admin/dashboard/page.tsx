import dynamicImport from 'next/dynamic';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getDashboardStats, getPresencesEvolution, getAbsencesParClasse, getRepartitionFormules, getAlertes } from '@/lib/actions/dashboard';
import { AlertesSection } from './alertes-section';
import { CircularProgress } from './circular-progress';
import {
  Users,
  Student,
  Books,
  FileText,
  CheckCircle,
  XCircle,
  Clock,
  ChartPie,
} from '@phosphor-icons/react/dist/ssr';
import { logger } from '@/lib/utils/logger';

// Dynamic imports pour les charts (recharts est lourd ~100KB)
const PresencesEvolutionChart = dynamicImport(() => import('./presences-evolution-chart').then(mod => ({ default: mod.PresencesEvolutionChart })), {
  loading: () => <div className="h-80 flex items-center justify-center text-muted-foreground">Chargement du graphique...</div>,
});

const AbsencesParClasseChart = dynamicImport(() => import('./absences-par-classe-chart').then(mod => ({ default: mod.AbsencesParClasseChart })), {
  loading: () => <div className="h-80 flex items-center justify-center text-muted-foreground">Chargement du graphique...</div>,
});

const RepartitionFormulesChart = dynamicImport(() => import('./repartition-formules-chart').then(mod => ({ default: mod.RepartitionFormulesChart })), {
  loading: () => <div className="h-80 flex items-center justify-center text-muted-foreground">Chargement du graphique...</div>,
});

// ISR: Revalidate toutes les 20 secondes (dashboard temps réel)
export const revalidate = 20;

// Force dynamic rendering (utilise cookies pour auth)
export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const pageStart = Date.now();
  logger.log('📄 [DASHBOARD PAGE] START');

  // Récupérer toutes les données en parallèle
  logger.log('🔄 [DASHBOARD PAGE] Fetching all data in parallel...');
  const promiseStart = Date.now();
  const [statsResult, evolutionResult, absencesResult, formulesResult, alertesResult] = await Promise.all([
    getDashboardStats(),
    getPresencesEvolution(),
    getAbsencesParClasse(),
    getRepartitionFormules(),
    getAlertes(),
  ]);
  logger.log(`⏱️  [DASHBOARD PAGE] Promise.all took ${Date.now() - promiseStart}ms`);

  const stats = statsResult.data;
  const evolution = evolutionResult.data || [];
  const absences = absencesResult.data || [];
  const formules = formulesResult.data || [];
  const alertes = alertesResult.data || [];

  logger.log(`✅ [DASHBOARD PAGE] DONE in ${Date.now() - pageStart}ms`);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white">Tableau de Bord</h2>
        <p className="text-gray-600 dark:text-gray-400">
          Vue d'ensemble de l'école en temps réel
        </p>
      </div>

      {/* Alertes Urgentes */}
      {alertes.length > 0 && (
        <AlertesSection alertes={alertes} />
      )}

      {/* Statistiques Principales */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {/* Élèves */}
        <Card className="relative overflow-hidden rounded-xl border-0 bg-gradient-to-br from-blue-500 to-blue-600 text-white shadow-lg shadow-blue-500/20">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-blue-100">Élèves Inscrits</p>
                <p className="text-3xl font-bold mt-1">{stats?.totalEleves || 0}</p>
                <p className="text-xs text-blue-100 mt-1">Total des élèves actifs</p>
              </div>
              <div className="rounded-full bg-white/20 p-3">
                <Users className="h-7 w-7" weight="duotone" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Classes */}
        <Card className="relative overflow-hidden rounded-xl border-0 bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-lg shadow-emerald-500/20">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-emerald-100">Classes</p>
                <p className="text-3xl font-bold mt-1">{stats?.totalClasses || 0}</p>
                <p className="text-xs text-emerald-100 mt-1">Groupes d'enseignement</p>
              </div>
              <div className="rounded-full bg-white/20 p-3">
                <Books className="h-7 w-7" weight="duotone" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Professeurs */}
        <Card className="relative overflow-hidden rounded-xl border-0 bg-gradient-to-br from-purple-500 to-purple-600 text-white shadow-lg shadow-purple-500/20">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-purple-100">Professeurs</p>
                <p className="text-3xl font-bold mt-1">{stats?.totalProfesseurs || 0}</p>
                <p className="text-xs text-purple-100 mt-1">Enseignants actifs</p>
              </div>
              <div className="rounded-full bg-white/20 p-3">
                <Student className="h-7 w-7" weight="duotone" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Inscriptions en Attente */}
        <Card className={`relative overflow-hidden rounded-xl border-0 text-white shadow-lg ${
          stats?.inscriptionsEnAttente && stats.inscriptionsEnAttente > 0
            ? 'bg-gradient-to-br from-orange-500 to-orange-600 shadow-orange-500/20'
            : 'bg-gradient-to-br from-gray-500 to-gray-600 shadow-gray-500/20'
        }`}>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className={`text-sm font-medium ${stats?.inscriptionsEnAttente && stats.inscriptionsEnAttente > 0 ? 'text-orange-100' : 'text-gray-100'}`}>
                  Inscriptions en Attente
                </p>
                <p className="text-3xl font-bold mt-1">{stats?.inscriptionsEnAttente || 0}</p>
                <p className={`text-xs mt-1 ${stats?.inscriptionsEnAttente && stats.inscriptionsEnAttente > 0 ? 'text-orange-100' : 'text-gray-100'}`}>
                  Demandes à traiter
                </p>
              </div>
              <div className="rounded-full bg-white/20 p-3">
                <FileText className="h-7 w-7" weight="duotone" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Présences Aujourd'hui */}
      <Card className="rounded-xl shadow-md border border-gray-100 dark:border-gray-800">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg font-semibold text-gray-900 dark:text-white">Présences Aujourd'hui</CardTitle>
          <CardDescription>Statistiques du jour en cours</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 md:grid-cols-4">
            {/* Taux de Présence - Circular Progress */}
            <div className="flex flex-col items-center justify-center md:col-span-1">
              <CircularProgress
                value={stats?.presencesAujourdhui.tauxPresence || 0}
                size={120}
                strokeWidth={10}
              />
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400 mt-2">Taux de Présence</p>
            </div>

            {/* Détails */}
            <div className="md:col-span-3 grid gap-4 sm:grid-cols-3">
              {/* Présents */}
              <div className="flex items-center gap-4 p-4 rounded-xl bg-green-50 dark:bg-green-900/20">
                <div className="rounded-full bg-green-100 dark:bg-green-800/40 p-3">
                  <CheckCircle className="h-6 w-6 text-green-600 dark:text-green-400" weight="duotone" />
                </div>
                <div>
                  <p className="text-sm font-medium text-green-700 dark:text-green-400">Présents</p>
                  <p className="text-2xl font-bold text-green-800 dark:text-green-300">{stats?.presencesAujourdhui.presents || 0}</p>
                </div>
              </div>

              {/* Absents */}
              <div className="flex items-center gap-4 p-4 rounded-xl bg-red-50 dark:bg-red-900/20">
                <div className="rounded-full bg-red-100 dark:bg-red-800/40 p-3">
                  <XCircle className="h-6 w-6 text-red-600 dark:text-red-400" weight="duotone" />
                </div>
                <div>
                  <p className="text-sm font-medium text-red-700 dark:text-red-400">Absents</p>
                  <p className="text-2xl font-bold text-red-800 dark:text-red-300">{stats?.presencesAujourdhui.absents || 0}</p>
                </div>
              </div>

              {/* Retards */}
              <div className="flex items-center gap-4 p-4 rounded-xl bg-orange-50 dark:bg-orange-900/20">
                <div className="rounded-full bg-orange-100 dark:bg-orange-800/40 p-3">
                  <Clock className="h-6 w-6 text-orange-600 dark:text-orange-400" weight="duotone" />
                </div>
                <div>
                  <p className="text-sm font-medium text-orange-700 dark:text-orange-400">Retards</p>
                  <p className="text-2xl font-bold text-orange-800 dark:text-orange-300">{stats?.presencesAujourdhui.retards || 0}</p>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Graphiques */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Évolution sur 30 jours */}
        <Card className="rounded-xl shadow-md border border-gray-100 dark:border-gray-800">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-gray-900 dark:text-white">Évolution des Présences</CardTitle>
            <CardDescription>Tendance sur les 30 derniers jours</CardDescription>
          </CardHeader>
          <CardContent>
            {evolution.length > 0 ? (
              <PresencesEvolutionChart data={evolution} />
            ) : (
              <div className="h-[300px] flex items-center justify-center text-gray-500 dark:text-gray-400">
                Aucune donnée disponible
              </div>
            )}
          </CardContent>
        </Card>

        {/* Absences par classe */}
        <Card className="rounded-xl shadow-md border border-gray-100 dark:border-gray-800">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-gray-900 dark:text-white">Absences par Classe</CardTitle>
            <CardDescription>Comparatif du mois en cours</CardDescription>
          </CardHeader>
          <CardContent>
            {absences.length > 0 ? (
              <AbsencesParClasseChart data={absences} />
            ) : (
              <div className="h-[300px] flex items-center justify-center text-gray-500 dark:text-gray-400">
                Aucune donnée disponible
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Répartition Formules */}
      <Card className="rounded-xl shadow-md border border-gray-100 dark:border-gray-800">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-gray-900 dark:text-white">Répartition des Élèves par Formule</CardTitle>
          <CardDescription>Distribution des inscriptions</CardDescription>
        </CardHeader>
        <CardContent>
          {formules.length > 0 ? (
            <RepartitionFormulesChart data={formules} />
          ) : (
            <div className="h-[300px] flex items-center justify-center text-gray-500 dark:text-gray-400">
              Aucune donnée disponible
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
