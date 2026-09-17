'use client';

import { useState, useCallback, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardFiltersComponent } from './dashboard-filters';
import { ComparatifPeriode } from './comparatif-periode';
import {
  getPresencesEvolutionFiltered,
  getAbsencesParClasseFiltered,
  getComparatifPeriode,
  getAbsencesDetailClasse,
  type DashboardFilters,
  type PresenceParJour,
  type AbsencesParClasse,
  type ComparatifStats,
} from '@/lib/actions/dashboard';

// Imports dynamiques pour les charts
import dynamic from 'next/dynamic';

const PresencesEvolutionChart = dynamic(
  () => import('./presences-evolution-chart').then((mod) => ({ default: mod.PresencesEvolutionChart })),
  { loading: () => <div className="h-80 flex items-center justify-center text-muted-foreground">Chargement...</div> }
);

// Meme raison que ci-dessus : recharts ne doit pas peser sur le chargement du dashboard
const AbsencesDrilldownChart = dynamic(
  () => import('./absences-drilldown-chart').then((mod) => ({ default: mod.AbsencesDrilldownChart })),
  { loading: () => <div className="h-80 flex items-center justify-center text-muted-foreground">Chargement...</div> }
);

interface DashboardClientProps {
  initialEvolution: PresenceParJour[];
  initialAbsences: AbsencesParClasse[];
  classes: { id: string; nom: string }[];
}

const periodeLabels: Record<string, string> = {
  semaine: 'semaine précédente',
  mois: 'mois précédent',
  trimestre: 'trimestre précédent',
  annee: 'année précédente',
};

export function DashboardClient({
  initialEvolution,
  initialAbsences,
  classes,
}: DashboardClientProps) {
  const [filters, setFilters] = useState<DashboardFilters>({ periode: 'mois' });
  const [evolution, setEvolution] = useState<PresenceParJour[]>(initialEvolution);
  const [absences, setAbsences] = useState<AbsencesParClasse[]>(initialAbsences);
  const [comparatif, setComparatif] = useState<ComparatifStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Drill-down state
  const [selectedClasse, setSelectedClasse] = useState<string | null>(null);
  const [classeDetail, setClasseDetail] = useState<{
    eleve: string;
    absences: number;
    justifiees: number;
    nonJustifiees: number;
  }[] | null>(null);

  // Charger les données quand les filtres changent
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      setSelectedClasse(null);
      setClasseDetail(null);

      try {
        const [evoResult, absResult, compResult] = await Promise.all([
          getPresencesEvolutionFiltered(filters),
          getAbsencesParClasseFiltered(filters),
          getComparatifPeriode(filters),
        ]);

        if (evoResult.success) setEvolution(evoResult.data || []);
        if (absResult.success) setAbsences(absResult.data || []);
        if (compResult.success) setComparatif(compResult.data || null);
      } catch (e) {
        console.error('Erreur chargement données dashboard', e);
      }

      setLoading(false);
    };

    loadData();
  }, [filters]);

  // Handler pour le drill-down
  const handleClasseClick = useCallback(async (classeNom: string) => {
    // Trouver l'ID de la classe
    const classe = classes.find((c) => c.nom === classeNom);
    if (!classe) return;

    setLoading(true);
    setSelectedClasse(classeNom);

    try {
      const result = await getAbsencesDetailClasse(classe.id, filters);
      if (result.success) {
        setClasseDetail(result.data || []);
      }
    } catch (e) {
      console.error('Erreur drill-down', e);
    }

    setLoading(false);
  }, [classes, filters]);

  const handleBackFromDrilldown = () => {
    setSelectedClasse(null);
    setClasseDetail(null);
  };

  // Handler pour l'export
  const handleExport = async (format: 'pdf' | 'excel') => {
    setIsExporting(true);

    try {
      // Préparer les données
      const exportData = {
        evolution,
        absences,
        comparatif,
        filters,
        generatedAt: new Date().toISOString(),
      };

      if (format === 'excel') {
        // Export CSV (plus simple et compatible)
        const csvContent = generateCSV(exportData);
        downloadFile(csvContent, 'dashboard-stats.csv', 'text/csv');
      } else {
        // Export JSON (pour PDF on génèrerait via une lib ou serveur)
        const jsonContent = JSON.stringify(exportData, null, 2);
        downloadFile(jsonContent, 'dashboard-stats.json', 'application/json');
      }
    } catch (e) {
      console.error('Erreur export', e);
    }

    setIsExporting(false);
  };

  return (
    <div className="space-y-4">
      {/* Filtres */}
      <DashboardFiltersComponent
        classes={classes}
        filters={filters}
        onFiltersChange={setFilters}
        onExport={handleExport}
        isExporting={isExporting}
      />

      {/* Comparatif période */}
      <ComparatifPeriode
        data={comparatif}
        periodeLabel={periodeLabels[filters.periode || 'mois']}
      />

      {/* Graphiques */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Évolution sur la période */}
        <Card className="rounded-xl shadow-md border border-gray-100 dark:border-gray-800">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-gray-900 dark:text-white">
              Évolution des Présences
            </CardTitle>
            <CardDescription>
              Tendance sur {filters.periode === 'semaine' ? '7 jours' : filters.periode === 'trimestre' ? '90 jours' : filters.periode === 'annee' ? '365 jours' : '30 jours'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="h-[300px] flex items-center justify-center text-gray-500">
                Chargement...
              </div>
            ) : evolution.length > 0 ? (
              <PresencesEvolutionChart data={evolution} />
            ) : (
              <div className="h-[300px] flex items-center justify-center text-gray-500 dark:text-gray-400">
                Aucune donnée disponible
              </div>
            )}
          </CardContent>
        </Card>

        {/* Absences par classe avec drill-down */}
        <Card className="rounded-xl shadow-md border border-gray-100 dark:border-gray-800">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-gray-900 dark:text-white">
              Absences par Classe
            </CardTitle>
            <CardDescription>
              {selectedClasse ? `Détail : ${selectedClasse}` : 'Comparatif du mois en cours'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AbsencesDrilldownChart
              data={absences}
              onClasseClick={handleClasseClick}
              detailData={classeDetail}
              selectedClasse={selectedClasse}
              onBack={handleBackFromDrilldown}
              loading={loading}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// Helpers pour l'export
function generateCSV(data: any): string {
  let csv = 'Type,Date/Classe,Presents,Absents,Retards\n';

  // Evolution
  data.evolution.forEach((e: PresenceParJour) => {
    csv += `Evolution,${e.date},${e.presents},${e.absents},${e.retards}\n`;
  });

  // Absences par classe
  data.absences.forEach((a: AbsencesParClasse) => {
    csv += `Absences,${a.classe},,${a.absences},\n`;
  });

  return csv;
}

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
