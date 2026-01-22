'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getHistoriqueSessions } from '@/lib/actions/professeurs-admin';
import { BookOpen, CheckCircle, XCircle, Clock, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

interface HistoriqueSessionsProps {
  professeurId: string;
}

type SessionData = {
  id: string;
  date: string;
  classe: { id: string; nom: string };
  presents: number;
  absents: number;
  retards: number;
  total: number;
};

export function HistoriqueSessions({ professeurId }: HistoriqueSessionsProps) {
  const [sessions, setSessions] = useState<SessionData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      const result = await getHistoriqueSessions(professeurId, 15);
      if (result.success && result.data) {
        setSessions(result.data);
      }
      setLoading(false);
    }
    fetchData();
  }, [professeurId]);

  const formatDate = (dateStr: string) => {
    return format(new Date(dateStr), 'EEEE d MMMM', { locale: fr });
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center h-[300px]">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BookOpen className="h-5 w-5" />
          Historique des sessions
        </CardTitle>
        <CardDescription>15 dernières sessions de cours</CardDescription>
      </CardHeader>
      <CardContent>
        {sessions.length === 0 ? (
          <p className="text-center text-muted-foreground py-8">
            Aucune session enregistrée
          </p>
        ) : (
          <div className="space-y-2 max-h-[400px] overflow-y-auto">
            {sessions.map((session) => {
              const tauxPresence = session.total > 0
                ? Math.round(((session.presents + session.retards) / session.total) * 100)
                : 0;

              return (
                <div
                  key={session.id}
                  className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">{session.classe.nom}</Badge>
                      <span className="text-sm text-muted-foreground capitalize">
                        {formatDate(session.date)}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-sm">
                    <div className="flex items-center gap-1 text-green-600" title="Présents">
                      <CheckCircle className="h-4 w-4" />
                      <span className="font-medium">{session.presents}</span>
                    </div>
                    <div className="flex items-center gap-1 text-red-600" title="Absents">
                      <XCircle className="h-4 w-4" />
                      <span className="font-medium">{session.absents}</span>
                    </div>
                    <div className="flex items-center gap-1 text-orange-600" title="Retards">
                      <Clock className="h-4 w-4" />
                      <span className="font-medium">{session.retards}</span>
                    </div>
                    <div className={`min-w-[50px] text-right font-medium ${
                      tauxPresence >= 80 ? 'text-green-600' :
                      tauxPresence >= 60 ? 'text-yellow-600' : 'text-red-600'
                    }`}>
                      {tauxPresence}%
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
