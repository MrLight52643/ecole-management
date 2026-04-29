import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getEleves, getStatistiquesEleves } from '@/lib/actions/eleves';
import { ElevesTable } from './eleves-table';
import { CreateEleveButton } from './create-eleve-button';
import { DesactiverTousElevesButton } from './desactiver-tous-eleves-button';
import { Users, UserCheck, UserX, GraduationCap, AlertCircle, PieChart } from 'lucide-react';
import { AdminStatCard } from '../admin-ui';

// ISR: Revalidate toutes les 30 secondes
export const revalidate = 30;

export default async function ElevesPage() {
  const [result, statsResult] = await Promise.all([
    getEleves(),
    getStatistiquesEleves(),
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

  const eleves = result.data;
  const totalElevesActifs = eleves.filter(eleve => eleve.actif).length;
  const stats = statsResult.success ? statsResult.data : null;

  // Couleurs pour les formules
  const formuleColors: Record<string, string> = {
    'Coran Homme': 'bg-blue-500',
    'Coran Femme': 'bg-purple-500',
    'Coran Enfant': 'bg-green-500',
    'Arabe': 'bg-orange-500',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-end gap-2">
        <DesactiverTousElevesButton totalElevesActifs={totalElevesActifs} />
        <CreateEleveButton />
      </div>

      {/* KPIs Statistiques */}
      {stats && (
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
          <AdminStatCard label="Élèves actifs"    value={stats.actifs}   icon={Users}       iconColor="text-green-500"  iconBg="bg-green-50"  />
          <AdminStatCard label="Garçons / Filles" value={`${stats.garcons}/${stats.filles}`} icon={PieChart} iconColor="text-blue-500" iconBg="bg-blue-50" />
          <AdminStatCard label="Âge moyen"        value={`${stats.avgAge} ans`} icon={GraduationCap} iconColor="text-purple-500" iconBg="bg-purple-50" />
          <AdminStatCard label="Non affectés"     value={stats.nonAffectes} icon={AlertCircle} iconColor="text-orange-500" iconBg="bg-orange-50" sub="Sans classe" subColor="text-orange-500" />
          <AdminStatCard label="Élèves inactifs"  value={stats.inactifs} icon={UserX}        iconColor="text-gray-500"   iconBg="bg-gray-100" sub="Archivés" subColor="text-gray-500" />
        </div>
      )}

      {/* Répartition par formule */}
      {stats && stats.parFormule.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Répartition par formule</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3">
              {stats.parFormule.map(({ formule, count }) => (
                <div key={formule} className="flex items-center gap-2">
                  <Badge className={formuleColors[formule] || 'bg-gray-500'}>
                    {formule}
                  </Badge>
                  <span className="text-sm font-medium">{count}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Liste des Élèves</CardTitle>
          <CardDescription>
            Consultez et gérez les élèves inscrits dans la Mosquée
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ElevesTable eleves={eleves} />
        </CardContent>
      </Card>
    </div>
  );
}
