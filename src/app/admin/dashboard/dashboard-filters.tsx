'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Filter, X, Download } from 'lucide-react';
import type { DashboardFilters } from '@/lib/actions/dashboard';

type Classe = { id: string; nom: string };

interface DashboardFiltersProps {
  classes: Classe[];
  filters: DashboardFilters;
  onFiltersChange: (filters: DashboardFilters) => void;
  onExport: (format: 'pdf' | 'excel') => void;
  isExporting?: boolean;
}

const periodes = [
  { value: 'semaine', label: 'Cette semaine' },
  { value: 'mois', label: 'Ce mois' },
  { value: 'trimestre', label: 'Ce trimestre' },
  { value: 'annee', label: 'Cette année' },
];

export function DashboardFiltersComponent({
  classes,
  filters,
  onFiltersChange,
  onExport,
  isExporting,
}: DashboardFiltersProps) {
  const hasFilters = filters.classeId || (filters.periode && filters.periode !== 'mois');

  const handleClasseChange = (value: string) => {
    onFiltersChange({
      ...filters,
      classeId: value === 'all' ? undefined : value,
    });
  };

  const handlePeriodeChange = (value: string) => {
    onFiltersChange({
      ...filters,
      periode: value as DashboardFilters['periode'],
    });
  };

  const handleReset = () => {
    onFiltersChange({ periode: 'mois' });
  };

  return (
    <Card className="border-gray-200 dark:border-gray-700">
      <CardContent className="py-3 px-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
            <Filter className="h-4 w-4" />
            Filtres
          </div>

          {/* Filtre Classe */}
          <Select
            value={filters.classeId || 'all'}
            onValueChange={handleClasseChange}
          >
            <SelectTrigger className="w-[180px] h-9">
              <SelectValue placeholder="Toutes les classes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes les classes</SelectItem>
              {classes.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.nom}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Filtre Période */}
          <Select
            value={filters.periode || 'mois'}
            onValueChange={handlePeriodeChange}
          >
            <SelectTrigger className="w-[150px] h-9">
              <SelectValue placeholder="Période" />
            </SelectTrigger>
            <SelectContent>
              {periodes.map((p) => (
                <SelectItem key={p.value} value={p.value}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Bouton Reset */}
          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleReset}
              className="h-9 text-gray-600"
            >
              <X className="h-4 w-4 mr-1" />
              Réinitialiser
            </Button>
          )}

          {/* Spacer */}
          <div className="flex-1" />

          {/* Boutons Export */}
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onExport('excel')}
              disabled={isExporting}
              className="h-9"
            >
              <Download className="h-4 w-4 mr-1" />
              Excel
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onExport('pdf')}
              disabled={isExporting}
              className="h-9"
            >
              <Download className="h-4 w-4 mr-1" />
              PDF
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
