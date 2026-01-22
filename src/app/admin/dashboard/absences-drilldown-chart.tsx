'use client';

import { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Users } from 'lucide-react';
import type { AbsencesParClasse } from '@/lib/actions/dashboard';

interface AbsencesDrilldownChartProps {
  data: AbsencesParClasse[];
  onClasseClick?: (classeNom: string) => void;
  detailData?: { eleve: string; absences: number; justifiees: number; nonJustifiees: number }[] | null;
  selectedClasse?: string | null;
  onBack?: () => void;
  loading?: boolean;
}

const COLORS = ['hsl(0, 84%, 60%)', 'hsl(0, 70%, 65%)', 'hsl(0, 60%, 70%)', 'hsl(0, 50%, 75%)'];

export function AbsencesDrilldownChart({
  data,
  onClasseClick,
  detailData,
  selectedClasse,
  onBack,
  loading,
}: AbsencesDrilldownChartProps) {
  // Si on a un détail (drill-down actif), afficher le détail
  if (detailData && selectedClasse) {
    return (
      <div className="w-full">
        {/* Header avec bouton retour */}
        <div className="flex items-center gap-2 mb-4">
          <Button variant="ghost" size="sm" onClick={onBack} className="h-8 px-2">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Retour
          </Button>
          <span className="text-sm font-medium text-gray-600">
            Détail : {selectedClasse}
          </span>
        </div>

        {/* Liste des élèves */}
        {detailData.length > 0 ? (
          <div className="space-y-2 max-h-[280px] overflow-y-auto">
            {detailData.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-gray-800/50 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-full bg-red-100 dark:bg-red-900/30">
                    <Users className="h-4 w-4 text-red-600 dark:text-red-400" />
                  </div>
                  <span className="font-medium text-sm">{item.eleve}</span>
                </div>
                <div className="flex items-center gap-4 text-sm">
                  <div className="text-center">
                    <p className="font-bold text-red-600">{item.absences}</p>
                    <p className="text-xs text-gray-500">Total</p>
                  </div>
                  <div className="text-center">
                    <p className="font-bold text-green-600">{item.justifiees}</p>
                    <p className="text-xs text-gray-500">Justifiées</p>
                  </div>
                  <div className="text-center">
                    <p className="font-bold text-orange-600">{item.nonJustifiees}</p>
                    <p className="text-xs text-gray-500">Non justif.</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex items-center justify-center h-[200px] text-gray-500">
            Aucune absence pour cette classe
          </div>
        )}
      </div>
    );
  }

  // Graphique principal
  return (
    <div className="w-full h-[300px]">
      {loading ? (
        <div className="flex items-center justify-center h-full text-gray-500">
          Chargement...
        </div>
      ) : data.length > 0 ? (
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
            <XAxis
              dataKey="classe"
              className="text-xs"
              tick={{ fontSize: 11 }}
              angle={-15}
              textAnchor="end"
              height={80}
            />
            <YAxis className="text-xs" tick={{ fontSize: 12 }} />
            <Tooltip
              contentStyle={{
                backgroundColor: 'hsl(var(--background))',
                border: '1px solid hsl(var(--border))',
                borderRadius: '6px',
              }}
              cursor={{ fill: 'hsl(var(--muted))' }}
            />
            <Bar
              dataKey="absences"
              name="Absences"
              radius={[4, 4, 0, 0]}
              onClick={(data: any) => onClasseClick?.(data.classe)}
              style={{ cursor: onClasseClick ? 'pointer' : 'default' }}
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      ) : (
        <div className="flex items-center justify-center h-full text-gray-500 dark:text-gray-400">
          Aucune donnée disponible
        </div>
      )}
      {onClasseClick && data.length > 0 && (
        <p className="text-xs text-center text-gray-500 mt-2">
          Cliquez sur une barre pour voir le détail
        </p>
      )}
    </div>
  );
}
