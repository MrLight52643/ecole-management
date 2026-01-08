import dynamicImport from 'next/dynamic';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getDashboardStats, getPresencesEvolution, getAbsencesParClasse, getRepartitionFormules, getAlertes } from '@/lib/actions/dashboard';
import { AlertesSection } from './alertes-section';
import { Users, GraduationCap, BookOpen, FileText, TrendingUp, TrendingDown, Clock } from 'lucide-react';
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
        <h2 className="text-3xl font-bold tracking-tight">Tableau de Bord</h2>
        <p className="text-muted-foreground">
          Vue d'ensemble de l'école en temps réel
        </p>
      </div>

      {/* Alertes Urgentes */}
      {alertes.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold mb-3">🚨 Alertes</h3>
          <AlertesSection alertes={alertes} />
        </div>
      )}

      {/* Statistiques Principales */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Élèves Inscrits</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalEleves || 0}</div>
            <p className="text-xs text-muted-foreground">Total des élèves actifs</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Classes</CardTitle>
            <BookOpen className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalClasses || 0}</div>
            <p className="text-xs text-muted-foreground">Groupes d'enseignement</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Professeurs</CardTitle>
            <GraduationCap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalProfesseurs || 0}</div>
            <p className="text-xs text-muted-foreground">Enseignants actifs</p>
          </CardContent>
        </Card>

        <Card className={stats?.inscriptionsEnAttente && stats.inscriptionsEnAttente > 0 ? 'border-orange-500' : ''}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Inscriptions en Attente</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.inscriptionsEnAttente || 0}</div>
            <p className="text-xs text-muted-foreground">Demandes à traiter</p>
          </CardContent>
        </Card>
      </div>

      {/* Présences Aujourd'hui */}
      <Card>
        <CardHeader>
          <CardTitle>Présences Aujourd'hui</CardTitle>
          <CardDescription>Statistiques du jour en cours</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-4">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-green-100 p-2">
                <TrendingUp className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Présents</p>
                <p className="text-2xl font-bold">{stats?.presencesAujourdhui.presents || 0}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="rounded-full bg-red-100 p-2">
                <TrendingDown className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Absents</p>
                <p className="text-2xl font-bold">{stats?.presencesAujourdhui.absents || 0}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="rounded-full bg-orange-100 p-2">
                <Clock className="h-5 w-5 text-orange-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Retards</p>
                <p className="text-2xl font-bold">{stats?.presencesAujourdhui.retards || 0}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="rounded-full bg-blue-100 p-2">
                <Users className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Taux de Présence</p>
                <p className="text-2xl font-bold">{stats?.presencesAujourdhui.tauxPresence || 0}%</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Graphiques */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Évolution sur 30 jours */}
        <Card>
          <CardHeader>
            <CardTitle>Évolution des Présences</CardTitle>
            <CardDescription>Tendance sur les 30 derniers jours</CardDescription>
          </CardHeader>
          <CardContent>
            {evolution.length > 0 ? (
              <PresencesEvolutionChart data={evolution} />
            ) : (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                Aucune donnée disponible
              </div>
            )}
          </CardContent>
        </Card>

        {/* Absences par classe */}
        <Card>
          <CardHeader>
            <CardTitle>Absences par Classe</CardTitle>
            <CardDescription>Comparatif du mois en cours</CardDescription>
          </CardHeader>
          <CardContent>
            {absences.length > 0 ? (
              <AbsencesParClasseChart data={absences} />
            ) : (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                Aucune donnée disponible
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Répartition Formules */}
      <Card>
        <CardHeader>
          <CardTitle>Répartition des Élèves par Formule</CardTitle>
          <CardDescription>Distribution des inscriptions</CardDescription>
        </CardHeader>
        <CardContent>
          {formules.length > 0 ? (
            <RepartitionFormulesChart data={formules} />
          ) : (
            <div className="h-[300px] flex items-center justify-center text-muted-foreground">
              Aucune donnée disponible
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
