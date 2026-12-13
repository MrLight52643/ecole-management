import { Suspense } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertCircle, CheckCircle, Clock, XCircle, Info } from 'lucide-react';
import { getToutesJustifications, getStatsJustifications } from '@/lib/actions/justifications';
import { getCurrentUserOrganisationType } from '@/lib/helpers/organisation';
import { JustificationsTable } from './justifications-table';
import { ExportJustificationsButton } from './export-justifications-button';
import { SupprimerHistoriqueButton } from './supprimer-historique-button';
import { format } from 'date-fns';
import { AdminStatCard } from '../admin-ui';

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

  // Cote Coran la decision appartient aux professeurs : l'admin consulte et corrige
  const organisationType = await getCurrentUserOrganisationType();
  const validationParProf = organisationType === 'coran';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap justify-end gap-2">
        <SupprimerHistoriqueButton totalJustifications={stats.validees + stats.refusees} />
        <ExportJustificationsButton
          justifications={justifications}
          fileName={`justifications_${format(new Date(), 'yyyy-MM-dd')}.xlsx`}
        />
      </div>

      {/* Statistiques */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
        <AdminStatCard label="À traiter"      value={stats.en_attente} icon={Clock}       iconColor="text-orange-500" iconBg="bg-orange-50" sub="En attente"    subColor="text-orange-500" />
        <AdminStatCard label="Validées"       value={stats.validees}   icon={CheckCircle} iconColor="text-green-500"  iconBg="bg-green-50"  sub="Acceptées"    subColor="text-green-500"  />
        <AdminStatCard label="Refusées"       value={stats.refusees}   icon={XCircle}     iconColor="text-red-500"    iconBg="bg-red-50"    sub="Rejetées"     subColor="text-red-500"    />
        <AdminStatCard label="Toutes demandes" value={stats.total}     icon={Info}        iconColor="text-blue-500"   iconBg="bg-blue-50"   />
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
              {validationParProf
                ? 'Les professeurs traitent ces demandes. Vous pouvez trancher ou corriger une décision si nécessaire.'
                : 'Ces demandes nécessitent votre validation ou refus'}
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      {/* Table des justifications */}
      <Card>
        <CardHeader>
          <CardTitle>Liste des Justifications</CardTitle>
          <CardDescription>
            Toutes les demandes de justification soumises par les parents et les professeurs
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
