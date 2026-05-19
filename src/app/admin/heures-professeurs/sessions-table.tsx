'use client';

import { useUrlFilter } from '@/hooks/use-url-filter';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Clock, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import type { SessionCours } from '@/lib/actions/sessions-cours';

interface SessionsTableProps {
  sessions: any[];
}

export function SessionsTable({ sessions }: SessionsTableProps) {
  const [searchQuery, setSearchQuery] = useUrlFilter('q', '');

  const filteredSessions = sessions.filter((session) => {
    const query = searchQuery.toLowerCase();
    return (
      session.professeur?.nom.toLowerCase().includes(query) ||
      session.professeur?.prenom.toLowerCase().includes(query) ||
      session.classe?.nom.toLowerCase().includes(query)
    );
  });

  const formatDuree = (minutes: number | null) => {
    if (!minutes) return '-';
    const h = Math.floor(minutes / 60);
    const m = Math.floor(minutes % 60);
    return h > 0 ? `${h}h${m > 0 ? ` ${m}min` : ''}` : `${m}min`;
  };

  const getRetardBadge = (retard: number | null) => {
    if (!retard || retard === 0) {
      return <Badge variant="outline" className="text-green-600">À l'heure</Badge>;
    }
    if (retard > 0) {
      return <Badge variant="destructive">+{Math.floor(retard)}min</Badge>;
    }
    return <Badge className="bg-green-600">-{Math.floor(Math.abs(retard))}min</Badge>;
  };

  const getDepartBadge = (depart: number | null, heureDepart: string | null) => {
    if (!heureDepart) {
      return <Badge variant="secondary">En cours</Badge>;
    }
    if (!depart || depart === 0) {
      return <Badge variant="outline" className="text-green-600">À l'heure</Badge>;
    }
    if (depart > 0) {
      return <Badge variant="destructive">-{Math.floor(depart)}min</Badge>;
    }
    return <Badge className="bg-blue-600">+{Math.floor(Math.abs(depart))}min</Badge>;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <Input
          placeholder="Rechercher par professeur ou classe..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="max-w-sm"
        />
        <div className="text-sm text-muted-foreground">
          {filteredSessions.length} résultat{filteredSessions.length > 1 ? 's' : ''}
        </div>
      </div>

      <div className="rounded-xl border border-[#e5e7eb] overflow-hidden bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Professeur</TableHead>
              <TableHead>Classe</TableHead>
              <TableHead>Horaire Prévu</TableHead>
              <TableHead>Arrivée</TableHead>
              <TableHead>Départ</TableHead>
              <TableHead>Durée</TableHead>
              <TableHead>Statut</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredSessions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                  {searchQuery ? 'Aucune session trouvée' : 'Aucune session enregistrée'}
                </TableCell>
              </TableRow>
            ) : (
              filteredSessions.map((session) => (
                <TableRow key={session.id}>
                  <TableCell className="font-medium">
                    {new Date(session.date).toLocaleDateString('fr-FR', {
                      day: '2-digit',
                      month: 'short',
                    })}
                  </TableCell>
                  <TableCell>
                    {session.professeur?.prenom} {session.professeur?.nom}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{session.classe?.nom}</Badge>
                  </TableCell>
                  <TableCell className="text-sm font-mono">
                    {session.heure_prevue_debut} - {session.heure_prevue_fin}
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <div className="font-mono font-semibold">{session.heure_arrivee}</div>
                      {getRetardBadge(session.retard_minutes)}
                    </div>
                  </TableCell>
                  <TableCell>
                    {session.heure_depart ? (
                      <div className="space-y-1">
                        <div className="font-mono font-semibold">{session.heure_depart}</div>
                        {getDepartBadge(session.depart_anticipe_minutes, session.heure_depart)}
                      </div>
                    ) : (
                      <Badge variant="secondary">-</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <div className="font-semibold">
                        {formatDuree(session.duree_effective_minutes)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        / {formatDuree(session.duree_prevue_minutes)}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    {session.statut === 'termine' && (
                      <Badge className="bg-green-600">Terminé</Badge>
                    )}
                    {session.statut === 'en_cours' && (
                      <Badge className="bg-blue-600">En cours</Badge>
                    )}
                    {session.statut === 'annule' && (
                      <Badge variant="secondary">Annulé</Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
