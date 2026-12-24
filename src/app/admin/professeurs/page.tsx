import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getProfesseursAvecStats, getStatistiquesProfesseurs, getAbsencesProfesseurs } from '@/lib/actions/professeurs-admin';
import { AbsencesProfesseurs } from './absences-professeurs';
import { ProfesseursTable } from './professeurs-table';
import { CreateProfesseurButton } from './create-professeur-button';
import { Users, UserCheck, UserX, GraduationCap } from 'lucide-react';
import { AdminStatCard } from '../admin-ui';

// ISR: Revalidate toutes les 60 secondes
export const revalidate = 60;

export default async function ProfesseursPage() {
  const [result, statsResult, absencesResult] = await Promise.all([
    getProfesseursAvecStats(),
    getStatistiquesProfesseurs(),
    getAbsencesProfesseurs(),
  ]);

  if (!result.success || !result.data) {
    return (
      <div className="space-y-6">
        <Card>
          <CardContent className="pt-6">
            <p className="text-red-600">Erreur: {result.error}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const professeurs = result.data;
  const stats = statsResult.success ? statsResult.data : null;

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <CreateProfesseurButton />
      </div>

      {/* Statistiques */}
      {stats && (
        <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
          <AdminStatCard label="Professeurs enregistrés" value={stats.total}       icon={Users}       iconColor="text-green-500"  iconBg="bg-green-50"  />
          <AdminStatCard label="En activité"             value={stats.actifs}      icon={UserCheck}   iconColor="text-blue-500"   iconBg="bg-blue-50"   />
          <AdminStatCard label="Désactivés"              value={stats.inactifs}    icon={UserX}       iconColor="text-red-500"    iconBg="bg-red-50"    />
          <AdminStatCard label="Avec classes"            value={stats.avecClasses} icon={GraduationCap} iconColor="text-purple-500" iconBg="bg-purple-50" sub="Affectations actives" subColor="text-purple-500" />
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Liste des Professeurs</CardTitle>
          <CardDescription>
            Consultez et gérez les professeurs de la Mosquée
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProfesseursTable professeurs={professeurs} />
        </CardContent>
      </Card>

      <AbsencesProfesseurs
        absences={absencesResult.success ? absencesResult.data || [] : []}
        professeurs={professeurs.filter((p) => p.actif)}
      />
    </div>
  );
}
