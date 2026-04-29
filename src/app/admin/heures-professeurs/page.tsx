import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getToutesSessions } from '@/lib/actions/sessions-cours';
import { getProfesseurs } from '@/lib/actions/professeurs-admin';
import { SessionsTable } from './sessions-table';
import { StatsProfesseurs } from './stats-professeurs';
import { Clock, TrendingUp, AlertTriangle, CheckCircle } from 'lucide-react';
import { AdminStatCard } from '../admin-ui';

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
      {/* Statistiques globales */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
        <AdminStatCard label="Total sessions"     value={totalSessions}        icon={Clock}          iconColor="text-green-500"  iconBg="bg-green-50"  sub={`${sessionsTerminees} terminées`} subColor="text-gray-500" />
        <AdminStatCard label="Taux ponctualité"   value={`${tauxPonctualite}%`} icon={CheckCircle}   iconColor="text-blue-500"   iconBg="bg-blue-50"   sub={`${totalSessions - sessionsEnRetard} cours à l'heure`} subColor="text-blue-500" />
        <AdminStatCard label="Sessions en retard" value={sessionsEnRetard}      icon={AlertTriangle}  iconColor="text-orange-500" iconBg="bg-orange-50" sub={`${totalSessions > 0 ? Math.round(sessionsEnRetard / totalSessions * 100) : 0}% du total`} subColor="text-orange-500" />
        <AdminStatCard label="Retard moyen"       value={`${moyenneRetard} min`} icon={TrendingUp}   iconColor="text-red-500"    iconBg="bg-red-50"    sub="Quand il y a retard" subColor="text-red-500" />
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
