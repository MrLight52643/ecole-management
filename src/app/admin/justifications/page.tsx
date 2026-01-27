import { Suspense } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, CheckCircle, Clock, XCircle } from 'lucide-react';
import { getToutesJustifications, getStatsJustifications } from '@/lib/actions/justifications';
import { JustificationsTable } from './justifications-table';
import { ExportJustificationsButton } from './export-justifications-button';
import { SupprimerHistoriqueButton } from './supprimer-historique-button';
import { format } from 'date-fns';

export default async function JustificationsPage() {
  // Récupérer les statistiques
  const statsResult = await getStatsJustifications();
  const stats = statsResult.success ? statsResult.data! : {
    en_attente: 0,
    validees: 0,
    refusees: 0,
    total: 0
  };

  // Récupérer toutes les justifications
  const justificationsResult = await getToutesJustifications();
  const justifications = justificationsResult.success ? justificationsResult.data! : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Justifications d'Absence</h1>
          <p className="text-muted-foreground">
            Gérez les demandes de justification des parents
          </p>
        </div>
        <div className="flex gap-2">
          <SupprimerHistoriqueButton totalJustifications={stats.validees + stats.refusees} />
          <ExportJustificationsButton
            justifications={justifications}
            fileName={`justifications_${format(new Date(), 'yyyy-MM-dd')}.xlsx`}
          />
        </div>
      </div>

      {/* Statistiques */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">En Attente</CardTitle>
            <Clock className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.en_attente}</div>
            <Badge variant="outline" className="mt-1 bg-orange-50 text-orange-700">
              À traiter
            </Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Validées</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.validees}</div>
            <Badge variant="outline" className="mt-1 bg-green-50 text-green-700">
              Acceptées
            </Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Refusées</CardTitle>
            <XCircle className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.refusees}</div>
            <Badge variant="outline" className="mt-1 bg-red-50 text-red-700">
              Rejetées
            </Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total</CardTitle>
            <AlertCircle className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Toutes demandes
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Alerte si justifications en attente */}
      {stats.en_attente > 0 && (
        <Card className="border-orange-200 bg-orange-50">
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-orange-600" />
              <CardTitle className="text-orange-900">
                {stats.en_attente} justification{stats.en_attente > 1 ? 's' : ''} en attente de traitement
              </CardTitle>
            </div>
            <CardDescription className="text-orange-700">
              Ces demandes nécessitent votre validation ou refus
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      {/* Table des justifications */}
      <Card>
        <CardHeader>
          <CardTitle>Liste des Justifications</CardTitle>
          <CardDescription>
            Toutes les demandes de justification soumises par les parents
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<div>Chargement...</div>}>
            <JustificationsTable justifications={justifications} />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}
