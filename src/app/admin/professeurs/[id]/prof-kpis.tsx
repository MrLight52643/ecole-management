'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getStatistiquesProfesseur } from '@/lib/actions/professeurs-admin';
import { Users, TrendingUp, Loader2 } from 'lucide-react';

interface ProfKpisProps {
  professeurId: string;
}

type Stats = {
  totalPresences: number;
  totalEleves: number;
  tauxPresence: number;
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
      <div className="grid gap-4 md:grid-cols-2">
        {[1, 2].map((i) => (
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
    <div className="grid gap-4 md:grid-cols-2">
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
    </div>
  );
}
