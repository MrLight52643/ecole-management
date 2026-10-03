import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getPresencesByDate } from '@/lib/actions/presences';
import { getToutesAbsencesProfesseur } from '@/lib/actions/justifications';
import { PresencesTable } from './presences-table';
import { ExportPresencesButton } from './export-presences-button';
import { ExportPeriodeButton } from './export-periode-button';
import { getClassesActives } from '@/lib/actions/groupes';
import { DateNavigation } from './date-navigation';
import { format } from 'date-fns';
import { Users, CheckCircle, XCircle, Clock } from 'lucide-react';
import { AdminStatCard } from '../admin-ui';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AbsencesParEleve } from './absences-par-eleve';
import { dateLocale } from '@/lib/utils/dates';
import { getCurrentUserOrganisationType } from '@/lib/helpers/organisation';

interface PresencesPageProps {
  searchParams: Promise<{ date?: string }>;
}

export default async function PresencesPage({ searchParams }: PresencesPageProps) {
  const params = await searchParams;
  const today = dateLocale();
  const selectedDate = params.date || today;
  const isToday = selectedDate === today;

  const result = await getPresencesByDate(selectedDate);
  const presences = result.data || [];

  const absencesResult = await getToutesAbsencesProfesseur();
  const toutesAbsences = absencesResult.success ? absencesResult.data || [] : [];

  const classesResult = await getClassesActives();
  const classes = classesResult.data || [];

  const organisationType = await getCurrentUserOrganisationType();

  // Calculer les statistiques
  const presents = presences.filter((p) => p.statut === 'present').length;
  const absents = presences.filter((p) => p.statut === 'absent').length;
  const retards = presences.filter((p) => p.statut === 'retard').length;
  const total = presences.length;
  // CORRECTION: Un retard = élève présent
  const tauxPresence = total > 0 ? Math.round(((presents + retards) / total) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <DateNavigation currentDate={selectedDate} />
        <div className="flex flex-wrap items-center gap-2">
          <ExportPresencesButton
            presences={presences}
            fileName={`presences_${selectedDate}.xlsx`}
          />
          <ExportPeriodeButton classes={classes} />
        </div>
      </div>

      {/* Statistiques du jour */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
        <AdminStatCard label="Élèves enregistrés" value={total}    icon={Users}       iconColor="text-gray-500"   iconBg="bg-gray-100"  />
        <AdminStatCard label="Présents"           value={presents} icon={CheckCircle} iconColor="text-green-500"  iconBg="bg-green-50"  sub={`${tauxPresence}% de présence`} subColor="text-green-500" />
        <AdminStatCard label="Absents"            value={absents}  icon={XCircle}     iconColor="text-red-500"    iconBg="bg-red-50"    sub={absents === 0 ? 'Aucune absence' : `${Math.round((absents / total) * 100)}% d'absence`} subColor="text-red-500" />
        <AdminStatCard label="Retards"            value={retards}  icon={Clock}       iconColor="text-orange-500" iconBg="bg-orange-50" sub={retards === 0 ? 'Aucun retard' : `${Math.round((retards / total) * 100)}% de retard`} subColor="text-orange-500" />
      </div>

      {/* Présences du jour / absences par élève */}
      <Tabs defaultValue="jour" className="space-y-4">
        <TabsList>
          <TabsTrigger value="jour" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            Présences du jour
          </TabsTrigger>
          <TabsTrigger value="par-eleve" className="flex items-center gap-2">
            <XCircle className="h-4 w-4" />
            Absences par élève
          </TabsTrigger>
        </TabsList>

        <TabsContent value="jour">
          <Card>
            <CardHeader>
              <CardTitle>
                {isToday ? 'Présences du Jour' : `Présences du ${format(new Date(selectedDate + 'T00:00:00'), 'dd/MM/yyyy')}`}
              </CardTitle>
              <CardDescription>
                {isToday
                  ? "Liste complète des présences, absences et retards enregistrés aujourd'hui"
                  : 'Liste complète des présences, absences et retards enregistrés à cette date'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <PresencesTable
                presences={presences}
                dateMessageAbsence={organisationType === 'arabe' ? selectedDate : undefined}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="par-eleve">
          <Card>
            <CardHeader>
              <CardTitle>Absences par élève</CardTitle>
              <CardDescription>
                Toutes les absences enregistrées, regroupées par élève
              </CardDescription>
            </CardHeader>
            <CardContent>
              <AbsencesParEleve absences={toutesAbsences} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
