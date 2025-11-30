import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getToutesSessions } from '@/lib/actions/sessions-cours';
import { getProfesseurs } from '@/lib/actions/professeurs-admin';
import { SessionsTable } from './sessions-table';
import { StatsProfesseurs } from './stats-professeurs';
import { Clock, TrendingUp, AlertTriangle, CheckCircle } from 'lucide-react';

export default async function HeuresProfesseursPage() {
  // Récupérer les 30 derniers jours
  const dateDebut = new Date();
  dateDebut.setDate(dateDebut.getDate() - 30);
  const dateFin = new Date();

  const [sessionsResult, professeursResult] = await Promise.all([
    getToutesSessions(dateDebut.toISOString().split('T')[0], dateFin.toISOString().split('T')[0]),
    getProfesseurs(),
  ]);

  if (!sessionsResult.success) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Heures Professeurs</h2>
          <p className="text-muted-foreground">
            Suivi des horaires et statistiques
          </p>
        </div>
        <Card>
          <CardContent className="pt-6">
            <p className="text-red-600">Erreur: {sessionsResult.error}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const sessions = sessionsResult.data || [];
  const professeurs = professeursResult.success ? (professeursResult.data || []) : [];

  // Calculer les statistiques globales
  const totalSessions = sessions.length;
  const sessionsTerminees = sessions.filter(s => s.statut === 'termine').length;
  const retardTotal = sessions.reduce((acc, s) => acc + (s.retard_minutes || 0), 0);
  const sessionsEnRetard = sessions.filter(s => (s.retard_minutes || 0) > 0).length;
  const tauxPonctualite = totalSessions > 0
    ? Math.round((totalSessions - sessionsEnRetard) / totalSessions * 100)
    : 0;

  const moyenneRetard = sessionsEnRetard > 0
    ? Math.round(retardTotal / sessionsEnRetard)
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Heures Professeurs</h2>
        <p className="text-muted-foreground">
          Suivi des horaires et statistiques des 30 derniers jours
        </p>
      </div>

      {/* Statistiques globales */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Sessions</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalSessions}</div>
            <p className="text-xs text-muted-foreground">
              {sessionsTerminees} terminées
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Taux Ponctualité</CardTitle>
            <CheckCircle className={`h-4 w-4 ${tauxPonctualite >= 90 ? 'text-green-600' : 'text-orange-600'}`} />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{tauxPonctualite}%</div>
            <p className="text-xs text-muted-foreground">
              {totalSessions - sessionsEnRetard} cours à l'heure
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Sessions en Retard</CardTitle>
            <AlertTriangle className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{sessionsEnRetard}</div>
            <p className="text-xs text-muted-foreground">
              {totalSessions > 0 ? Math.round(sessionsEnRetard / totalSessions * 100) : 0}% du total
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Retard Moyen</CardTitle>
            <TrendingUp className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{moyenneRetard} min</div>
            <p className="text-xs text-muted-foreground">
              Quand il y a retard
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Statistiques par professeur */}
      <Card>
        <CardHeader>
          <CardTitle>Statistiques par Professeur</CardTitle>
          <CardDescription>
            Performance individuelle sur les 30 derniers jours
          </CardDescription>
        </CardHeader>
        <CardContent>
          <StatsProfesseurs
            professeurs={professeurs}
            dateDebut={dateDebut.toISOString().split('T')[0]}
            dateFin={dateFin.toISOString().split('T')[0]}
          />
        </CardContent>
      </Card>

      {/* Tableau des sessions */}
      <Card>
        <CardHeader>
          <CardTitle>Historique des Sessions</CardTitle>
          <CardDescription>
            Toutes les sessions des 30 derniers jours
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SessionsTable sessions={sessions} />
        </CardContent>
      </Card>
    </div>
  );
}
