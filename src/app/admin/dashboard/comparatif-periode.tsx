'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import type { ComparatifStats } from '@/lib/actions/dashboard';

interface ComparatifPeriodeProps {
  data: ComparatifStats | null;
  periodeLabel: string;
}

export function ComparatifPeriode({ data, periodeLabel }: ComparatifPeriodeProps) {
  if (!data) return null;

  const getEvolutionIcon = (value: number) => {
    if (value > 0) return <TrendingUp className="h-4 w-4 text-green-600" />;
    if (value < 0) return <TrendingDown className="h-4 w-4 text-red-600" />;
    return <Minus className="h-4 w-4 text-gray-400" />;
  };

  const getEvolutionColor = (value: number, inverse = false) => {
    const isPositive = inverse ? value < 0 : value > 0;
    const isNegative = inverse ? value > 0 : value < 0;
    if (isPositive) return 'text-green-600';
    if (isNegative) return 'text-red-600';
    return 'text-gray-500';
  };

  const formatEvolution = (value: number) => {
    if (value === 0) return '0%';
    return `${value > 0 ? '+' : ''}${value}%`;
  };

  return (
    <Card className="border-gray-200 dark:border-gray-700">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
          Comparatif vs {periodeLabel}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-4 gap-4">
          {/* Taux de présence */}
          <div className="text-center">
            <p className="text-xs text-gray-500 mb-1">Taux présence</p>
            <div className="flex items-center justify-center gap-1">
              {getEvolutionIcon(data.evolution.taux)}
              <span className={`text-lg font-bold ${getEvolutionColor(data.evolution.taux)}`}>
                {formatEvolution(data.evolution.taux)}
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-1">
              {data.periode_actuelle.taux}% vs {data.periode_precedente.taux}%
            </p>
          </div>

          {/* Présents */}
          <div className="text-center">
            <p className="text-xs text-gray-500 mb-1">Présents</p>
            <div className="flex items-center justify-center gap-1">
              {getEvolutionIcon(data.evolution.presents)}
              <span className={`text-lg font-bold ${getEvolutionColor(data.evolution.presents)}`}>
                {formatEvolution(data.evolution.presents)}
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-1">
              {data.periode_actuelle.presents} vs {data.periode_precedente.presents}
            </p>
          </div>

          {/* Absents */}
          <div className="text-center">
            <p className="text-xs text-gray-500 mb-1">Absents</p>
            <div className="flex items-center justify-center gap-1">
              {getEvolutionIcon(-data.evolution.absents)}
              <span className={`text-lg font-bold ${getEvolutionColor(data.evolution.absents, true)}`}>
                {formatEvolution(data.evolution.absents)}
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-1">
              {data.periode_actuelle.absents} vs {data.periode_precedente.absents}
            </p>
          </div>

          {/* Retards */}
          <div className="text-center">
            <p className="text-xs text-gray-500 mb-1">Retards</p>
            <div className="flex items-center justify-center gap-1">
              {getEvolutionIcon(-data.evolution.retards)}
              <span className={`text-lg font-bold ${getEvolutionColor(data.evolution.retards, true)}`}>
                {formatEvolution(data.evolution.retards)}
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-1">
              {data.periode_actuelle.retards} vs {data.periode_precedente.retards}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
