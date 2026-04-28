import dynamicImport from 'next/dynamic';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getDashboardStats, getPresencesEvolution, getAbsencesParClasse, getRepartitionFormules, getAlertes, getClassesForFilter } from '@/lib/actions/dashboard';
import { AlertesSection } from './alertes-section';
import { CircularProgress } from './circular-progress';
import { DashboardClient } from './dashboard-client';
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
  const [statsResult, evolutionResult, absencesResult, formulesResult, alertesResult, classesResult] = await Promise.all([
    getDashboardStats(),
    getPresencesEvolution(),
    getAbsencesParClasse(),
    getRepartitionFormules(),
    getAlertes(),
    getClassesForFilter(),
  ]);
  logger.log(`⏱️  [DASHBOARD PAGE] Promise.all took ${Date.now() - promiseStart}ms`);

  const stats = statsResult.data;
  const evolution = evolutionResult.data || [];
  const absences = absencesResult.data || [];
  const formules = formulesResult.data || [];
  const alertes = alertesResult.data || [];
  const classes = classesResult.data || [];

  logger.log(`✅ [DASHBOARD PAGE] DONE in ${Date.now() - pageStart}ms`);

  return (
    <div className="space-y-6">
      {/* Alertes Urgentes */}
      {alertes.length > 0 && (
        <AlertesSection alertes={alertes} />
      )}

      {/* Statistiques Principales */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {/* Élèves */}
        <Card className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm">
          <CardContent className="p-5 flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-green-50 dark:bg-green-900/20 flex items-center justify-center flex-shrink-0">
              <Users className="h-5 w-5 text-green-500" weight="duotone" />
            </div>
            <div>
              <div className="text-2xl font-bold text-gray-900 dark:text-white leading-none">{stats?.totalEleves || 0}</div>
              <div className="text-sm text-gray-500 dark:text-gray-400 mt-1">Élèves inscrits</div>
              <div className="text-xs text-green-500 font-medium mt-1">Total actifs</div>
            </div>
          </CardContent>
        </Card>

        {/* Classes */}
        <Card className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm">
          <CardContent className="p-5 flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center flex-shrink-0">
              <Books className="h-5 w-5 text-blue-500" weight="duotone" />
            </div>
            <div>
              <div className="text-2xl font-bold text-gray-900 dark:text-white leading-none">{stats?.totalClasses || 0}</div>
              <div className="text-sm text-gray-500 dark:text-gray-400 mt-1">Classes</div>
              <div className="text-xs text-blue-500 font-medium mt-1">Groupes actifs</div>
            </div>
          </CardContent>
        </Card>

        {/* Professeurs */}
        <Card className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm">
          <CardContent className="p-5 flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-purple-50 dark:bg-purple-900/20 flex items-center justify-center flex-shrink-0">
              <Student className="h-5 w-5 text-purple-500" weight="duotone" />
            </div>
            <div>
              <div className="text-2xl font-bold text-gray-900 dark:text-white leading-none">{stats?.totalProfesseurs || 0}</div>
              <div className="text-sm text-gray-500 dark:text-gray-400 mt-1">Professeurs</div>
              <div className="text-xs text-purple-500 font-medium mt-1">Enseignants actifs</div>
            </div>
          </CardContent>
        </Card>

        {/* Inscriptions en Attente */}
        <Card className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm">
          <CardContent className="p-5 flex items-start gap-4">
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${stats?.inscriptionsEnAttente && stats.inscriptionsEnAttente > 0 ? 'bg-orange-50 dark:bg-orange-900/20' : 'bg-gray-50 dark:bg-gray-800'}`}>
              <FileText className={`h-5 w-5 ${stats?.inscriptionsEnAttente && stats.inscriptionsEnAttente > 0 ? 'text-orange-500' : 'text-gray-400'}`} weight="duotone" />
            </div>
            <div>
              <div className="text-2xl font-bold text-gray-900 dark:text-white leading-none">{stats?.inscriptionsEnAttente || 0}</div>
              <div className="text-sm text-gray-500 dark:text-gray-400 mt-1">Inscriptions en attente</div>
              <div className={`text-xs font-medium mt-1 ${stats?.inscriptionsEnAttente && stats.inscriptionsEnAttente > 0 ? 'text-orange-500' : 'text-gray-400'}`}>Demandes à traiter</div>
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

      {/* Section interactive avec filtres, graphiques et drill-down */}
      <DashboardClient
        initialEvolution={evolution}
        initialAbsences={absences}
        classes={classes}
      />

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
