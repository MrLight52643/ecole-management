'use client';

import { useEffect, useState } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { getStatsProfesseur, type StatsSessionsProfesseur } from '@/lib/actions/sessions-cours';
import type { Tables } from '@/types/database.types';

type Professeur = Tables<'professeurs'>;

interface StatsProfesseursProps {
  professeurs: Professeur[];
  dateDebut: string;
  dateFin: string;
}

export function StatsProfesseurs({ professeurs, dateDebut, dateFin }: StatsProfesseursProps) {
  const [stats, setStats] = useState<Record<string, StatsSessionsProfesseur>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, [professeurs, dateDebut, dateFin]);

  const loadStats = async () => {
    setLoading(true);
    const statsData: Record<string, StatsSessionsProfesseur> = {};

    for (const prof of professeurs) {
      const result = await getStatsProfesseur(prof.id, dateDebut, dateFin);
      if (result.success && result.data) {
        statsData[prof.id] = result.data;
      }
    }

    setStats(statsData);
    setLoading(false);
  };

  if (loading) {
    return <div className="text-center py-8 text-muted-foreground">Chargement des statistiques...</div>;
  }

  const professeursAvecSessions = professeurs.filter(p => {
    const profStats = stats[p.id];
    return profStats && profStats.total_sessions > 0;
  });

  if (professeursAvecSessions.length === 0) {
    return <div className="text-center py-8 text-muted-foreground">Aucune session enregistrée pour cette période</div>;
  }

  const getPunctualityBadge = (taux: number) => {
    if (taux >= 95) return <Badge className="bg-green-600">{taux}%</Badge>;
    if (taux >= 80) return <Badge className="bg-blue-600">{taux}%</Badge>;
    if (taux >= 60) return <Badge className="bg-orange-600">{taux}%</Badge>;
    return <Badge variant="destructive">{taux}%</Badge>;
  };

  const getDurationBadge = (taux: number) => {
    if (taux >= 95 && taux <= 105) return <Badge className="bg-green-600">{taux}%</Badge>;
    if (taux >= 90 && taux <= 110) return <Badge className="bg-blue-600">{taux}%</Badge>;
    if (taux >= 80 && taux <= 120) return <Badge className="bg-orange-600">{taux}%</Badge>;
    return <Badge variant="destructive">{taux}%</Badge>;
  };

  return (
    <div className="rounded-xl border border-[#e5e7eb] overflow-hidden bg-white">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Professeur</TableHead>
            <TableHead className="text-center">Sessions</TableHead>
            <TableHead className="text-center">Ponctualité Arrivée</TableHead>
            <TableHead className="text-center">Ponctualité Départ</TableHead>
            <TableHead className="text-center">Retard Moyen</TableHead>
            <TableHead className="text-center">Respect Durée</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {professeursAvecSessions.map((prof) => {
            const profStats = stats[prof.id];

            return (
              <TableRow key={prof.id}>
                <TableCell className="font-medium">
                  {prof.prenom} {prof.nom}
                </TableCell>
                <TableCell className="text-center">
                  <div className="font-semibold">{profStats.total_sessions}</div>
                  <div className="text-xs text-muted-foreground">
                    {profStats.sessions_terminees} terminées
                  </div>
                </TableCell>
                <TableCell className="text-center">
                  {getPunctualityBadge(Math.round(profStats.taux_ponctualite_arrivee || 0))}
                </TableCell>
                <TableCell className="text-center">
                  {profStats.sessions_terminees > 0 ? (
                    getPunctualityBadge(Math.round(profStats.taux_ponctualite_depart || 0))
                  ) : (
                    <Badge variant="secondary">-</Badge>
                  )}
                </TableCell>
                <TableCell className="text-center">
                  {profStats.moyenne_retard_minutes > 0 ? (
                    <Badge variant="destructive">
                      {Math.round(profStats.moyenne_retard_minutes)} min
                    </Badge>
                  ) : (
                    <Badge className="bg-green-600">0 min</Badge>
                  )}
                </TableCell>
                <TableCell className="text-center">
                  {profStats.sessions_terminees > 0 && profStats.taux_respect_duree ? (
                    getDurationBadge(Math.round(profStats.taux_respect_duree))
                  ) : (
                    <Badge variant="secondary">-</Badge>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
