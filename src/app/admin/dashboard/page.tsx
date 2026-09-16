import dynamicImport from 'next/dynamic';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getDashboardStats, getPresencesEvolution, getAbsencesParClasse, getRepartitionFormules, getAlertes, getClassesForFilter, getFileDattente } from '@/lib/actions/dashboard';
import { AlertesSection } from './alertes-section';
import { CircularProgress } from './circular-progress';
import { DashboardClient } from './dashboard-client';
import { SectionRepliable } from './section-repliable';
import {
  Users,
  Student,
  Books,
  FileText,
  CheckCircle,
  XCircle,
  Clock,
  ChatCircleText,
  CalendarX,
  UserMinus,
  ClipboardText,
  CaretRight,
} from '@phosphor-icons/react/dist/ssr';
import { logger } from '@/lib/utils/logger';

// Dynamic imports pour les charts (recharts est lourd ~100KB)
const RepartitionFormulesChart = dynamicImport(() => import('./repartition-formules-chart').then(mod => ({ default: mod.RepartitionFormulesChart })), {
  loading: () => <div className="h-80 flex items-center justify-center text-muted-foreground">Chargement du graphique...</div>,
});

// Force dynamic rendering (utilise cookies pour auth)
export const dynamic = 'force-dynamic';

const TUILES = [
  { cle: 'inscriptions', label: 'Inscriptions à traiter', href: '/admin/inscriptions', icon: FileText, couleur: 'text-orange-500', fond: 'bg-orange-50 dark:bg-orange-900/20' },
  { cle: 'justificatifs', label: 'Justificatifs à valider', href: '/admin/justifications', icon: ChatCircleText, couleur: 'text-blue-500', fond: 'bg-blue-50 dark:bg-blue-900/20' },
  { cle: 'absencesPrevenues', label: 'Absences prévenues', href: '/admin/absences-prevues', icon: CalendarX, couleur: 'text-purple-500', fond: 'bg-purple-50 dark:bg-purple-900/20' },
  { cle: 'elevesSansClasse', label: 'Élèves sans classe', href: '/admin/eleves', icon: UserMinus, couleur: 'text-red-500', fond: 'bg-red-50 dark:bg-red-900/20' },
] as const;

export default async function DashboardPage() {
  const pageStart = Date.now();
  logger.log('📄 [DASHBOARD PAGE] START');

  // Récupérer toutes les données en parallèle
  logger.log('🔄 [DASHBOARD PAGE] Fetching all data in parallel...');
  const promiseStart = Date.now();
  const [statsResult, evolutionResult, absencesResult, formulesResult, alertesResult, classesResult, fileResult] = await Promise.all([
    getDashboardStats(),
    getPresencesEvolution(),
    getAbsencesParClasse(),
    getRepartitionFormules(),
    getAlertes(),
    getClassesForFilter(),
    getFileDattente(),
  ]);
  logger.log(`⏱️  [DASHBOARD PAGE] Promise.all took ${Date.now() - promiseStart}ms`);

  const stats = statsResult.data;
  const evolution = evolutionResult.data || [];
  const absences = absencesResult.data || [];
  const formules = formulesResult.data || [];
  const alertes = alertesResult.data || [];
  const classes = classesResult.data || [];
  const file = fileResult.data;
  const classesSansAppel = file?.classesSansAppel || [];

  logger.log(`✅ [DASHBOARD PAGE] DONE in ${Date.now() - pageStart}ms`);

  return (
    <div className="space-y-6">
      {/* Alertes Urgentes */}
      {alertes.length > 0 && (
        <AlertesSection alertes={alertes} />
      )}

      {/* À traiter : chaque tuile mène à la page qui permet d'agir */}
      <div>
        <h2 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">
          À traiter
        </h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {TUILES.map((tuile) => {
            const valeur = file?.[tuile.cle] ?? 0;
            const Icon = tuile.icon;
            const vide = valeur === 0;

            return (
              <Link
                key={tuile.cle}
                href={tuile.href}
                className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm p-5 flex items-start gap-4 hover:border-gray-300 dark:hover:border-gray-700 hover:shadow-md transition-all"
              >
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${vide ? 'bg-gray-50 dark:bg-gray-800' : tuile.fond}`}>
                  <Icon className={`h-5 w-5 ${vide ? 'text-gray-400' : tuile.couleur}`} weight="duotone" />
                </div>
                <div className="min-w-0">
                  <div className={`text-2xl font-bold leading-none ${vide ? 'text-gray-400' : 'text-gray-900 dark:text-white'}`}>
                    {valeur}
                  </div>
                  <div className="text-sm text-gray-500 dark:text-gray-400 mt-1">{tuile.label}</div>
                  <div className={`text-xs font-medium mt-1 ${vide ? 'text-gray-400' : tuile.couleur}`}>
                    {vide ? 'Rien à faire' : 'À ouvrir'}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Classes dont l'appel n'a pas été fait aujourd'hui */}
      {classesSansAppel.length > 0 && (
        <Card className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-900/10 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-2">
              <ClipboardText className="h-5 w-5" weight="duotone" />
              Appel non fait aujourd'hui ({classesSansAppel.length})
            </CardTitle>
            <CardDescription className="text-amber-800/80 dark:text-amber-300/80">
              Ces classes ont cours aujourd'hui et aucune présence n'a encore été enregistrée
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {classesSansAppel.map((classe) => (
                <Link
                  key={classe.id}
                  href="/admin/presences"
                  className="flex items-center gap-3 rounded-lg bg-white dark:bg-gray-900 border border-amber-100 dark:border-amber-900/40 px-3 py-2.5 hover:border-amber-300 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-gray-900 dark:text-white">{classe.nom}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      {classe.professeurs || 'Aucun professeur affecté'}
                    </div>
                  </div>
                  <CaretRight className="h-4 w-4 text-gray-400 flex-shrink-0" weight="bold" />
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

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

      {/* Analyse : replié par défaut, ce n'est pas le geste quotidien */}
      <SectionRepliable
        titre="Analyse"
        description="Évolution des présences, absences par classe et répartition des formules"
      >
        <DashboardClient
          initialEvolution={evolution}
          initialAbsences={absences}
          classes={classes}
        />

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
      </SectionRepliable>

      {/* Chiffres de structure : du contexte, consulté rarement */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-gray-500 dark:text-gray-400 pt-2">
        <span className="flex items-center gap-2">
          <Users className="h-4 w-4" weight="duotone" />
          <strong className="font-semibold text-gray-700 dark:text-gray-300">{stats?.totalEleves || 0}</strong> élèves
        </span>
        <span className="flex items-center gap-2">
          <Books className="h-4 w-4" weight="duotone" />
          <strong className="font-semibold text-gray-700 dark:text-gray-300">{stats?.totalClasses || 0}</strong> classes
        </span>
        <span className="flex items-center gap-2">
          <Student className="h-4 w-4" weight="duotone" />
          <strong className="font-semibold text-gray-700 dark:text-gray-300">{stats?.totalProfesseurs || 0}</strong> professeurs
        </span>
      </div>
    </div>
  );
}
