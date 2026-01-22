'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

type StatsMois = {
  total_cours: number;
  presents: number;
  absents: number;
  retards: number;
  taux_presence: number;
};

type EleveAvecClasse = {
  id: string;
  prenom: string;
  nom: string;
  date_naissance: string;
  formule_inscription: string;
  classe_id: string | null;
  classe: { nom: string; niveau: string | null } | null;
  stats_mois?: StatsMois;
};

type Props = {
  enfant: EleveAvecClasse;
};

export default function EnfantCard({ enfant }: Props) {
  const age = enfant.date_naissance
    ? Math.floor(
        (new Date().getTime() - new Date(enfant.date_naissance).getTime()) /
          (365.25 * 24 * 60 * 60 * 1000)
      )
    : null;

  // Gérer le cas où classe peut être un tableau
  const classeData = Array.isArray(enfant.classe)
    ? enfant.classe[0]
    : enfant.classe;

  const stats = enfant.stats_mois;
  const tauxPresence = stats?.taux_presence ?? null;

  // Couleur et icône selon le taux
  const getTauxStyle = (taux: number | null) => {
    if (taux === null) return { color: 'text-gray-500', bg: 'bg-gray-100', icon: Minus };
    if (taux >= 90) return { color: 'text-green-700', bg: 'bg-green-100', icon: TrendingUp };
    if (taux >= 75) return { color: 'text-yellow-700', bg: 'bg-yellow-100', icon: Minus };
    return { color: 'text-red-700', bg: 'bg-red-100', icon: TrendingDown };
  };

  const tauxStyle = getTauxStyle(tauxPresence);
  const TauxIcon = tauxStyle.icon;

  return (
    <Card className="hover:shadow-lg transition-shadow">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <CardTitle className="text-lg">
              {enfant.prenom} {enfant.nom}
            </CardTitle>
            {age !== null && <p className="text-sm text-gray-600">{age} ans</p>}
          </div>
          <Badge
            variant={
              enfant.formule_inscription === 'Coran Homme'
                ? 'default'
                : enfant.formule_inscription === 'Coran Femme'
                ? 'secondary'
                : enfant.formule_inscription === 'Coran Enfant'
                ? 'outline'
                : 'destructive'
            }
          >
            {enfant.formule_inscription}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Taux de présence du mois */}
        {stats && stats.total_cours > 0 && (
          <div className={`rounded-lg p-3 ${tauxStyle.bg}`}>
            <div className="flex items-center justify-between">
              <span className={`text-sm font-medium ${tauxStyle.color}`}>
                Présence ce mois
              </span>
              <div className={`flex items-center gap-1 ${tauxStyle.color}`}>
                <TauxIcon className="h-4 w-4" />
                <span className="text-lg font-bold">{tauxPresence}%</span>
              </div>
            </div>
            <div className="flex justify-between text-xs mt-2 text-gray-600">
              <span>{stats.presents + stats.retards} présent{stats.presents + stats.retards > 1 ? 's' : ''}</span>
              {stats.absents > 0 && (
                <span className="text-red-600">{stats.absents} absence{stats.absents > 1 ? 's' : ''}</span>
              )}
              {stats.retards > 0 && (
                <span className="text-yellow-600">{stats.retards} retard{stats.retards > 1 ? 's' : ''}</span>
              )}
            </div>
          </div>
        )}

        {stats && stats.total_cours === 0 && (
          <div className="rounded-lg p-3 bg-gray-50 text-center text-sm text-gray-500">
            Aucun cours ce mois
          </div>
        )}

        {/* Classe */}
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-600">Classe :</span>
          <span className="font-medium">
            {classeData?.nom || 'Non affecté'}
          </span>
        </div>

        {classeData?.niveau && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-600">Niveau :</span>
            <span className="font-medium">{classeData.niveau}</span>
          </div>
        )}

        {/* Bouton voir détail */}
        <Link href={`/parent/enfants/${enfant.id}`} className="block">
          <Button variant="outline" size="sm" className="w-full">
            Voir le détail
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
}
