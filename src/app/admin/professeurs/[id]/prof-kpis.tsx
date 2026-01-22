'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getStatistiquesProfesseur } from '@/lib/actions/professeurs-admin';
import { BookOpen, Users, TrendingUp, Calendar, Loader2 } from 'lucide-react';

interface ProfKpisProps {
  professeurId: string;
}

type Stats = {
  totalSessions: number;
  sessionsLast30Days: number;
  totalPresences: number;
  totalEleves: number;
  tauxPresence: number;
  sessionsParMois: { mois: string; count: number }[];
};

export function ProfKpis({ professeurId }: ProfKpisProps) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchStats() {
      const result = await getStatistiquesProfesseur(professeurId);
      if (result.success && result.data) {
        setStats(result.data);
      }
      setLoading(false);
    }
    fetchStats();
  }, [professeurId]);

  if (loading) {
    return (
      <div className="grid gap-4 md:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <CardContent className="flex items-center justify-center h-24">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (!stats) return null;

  const getTauxColor = (taux: number) => {
    if (taux >= 80) return 'text-green-600';
    if (taux >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  return (
    <div className="grid gap-4 md:grid-cols-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Sessions totales</CardTitle>
          <BookOpen className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.totalSessions}</div>
          <p className="text-xs text-muted-foreground">
            dont {stats.sessionsLast30Days} ces 30 jours
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Élèves actuels</CardTitle>
          <Users className="h-4 w-4 text-blue-600" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.totalEleves}</div>
          <p className="text-xs text-muted-foreground">dans ses classes</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Taux de présence</CardTitle>
          <TrendingUp className={`h-4 w-4 ${getTauxColor(stats.tauxPresence)}`} />
        </CardHeader>
        <CardContent>
          <div className={`text-2xl font-bold ${getTauxColor(stats.tauxPresence)}`}>
            {stats.tauxPresence}%
          </div>
          <p className="text-xs text-muted-foreground">
            {stats.totalPresences} enregistrements
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Activité récente</CardTitle>
          <Calendar className="h-4 w-4 text-green-600" />
        </CardHeader>
        <CardContent>
          <div className="flex items-end gap-1 h-10">
            {stats.sessionsParMois.map((m, i) => (
              <div
                key={i}
                className="flex-1 bg-green-500 rounded-t min-h-[4px]"
                style={{ height: `${Math.max(10, (m.count / Math.max(...stats.sessionsParMois.map(x => x.count), 1)) * 100)}%` }}
                title={`${m.mois}: ${m.count} sessions`}
              />
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-1">6 derniers mois</p>
        </CardContent>
      </Card>
    </div>
  );
}
