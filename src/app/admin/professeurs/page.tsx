import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getProfesseursAvecStats, getStatistiquesProfesseurs } from '@/lib/actions/professeurs-admin';
import { ProfesseursTable } from './professeurs-table';
import { CreateProfesseurButton } from './create-professeur-button';
import { Users, UserCheck, UserX, GraduationCap } from 'lucide-react';

// ISR: Revalidate toutes les 60 secondes
export const revalidate = 60;

export default async function ProfesseursPage() {
  const [result, statsResult] = await Promise.all([
    getProfesseursAvecStats(),
    getStatistiquesProfesseurs(),
  ]);

  if (!result.success || !result.data) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Professeurs</h2>
            <p className="text-muted-foreground">
              Gestion des professeurs
            </p>
          </div>
        </div>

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
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Professeurs</h2>
          <p className="text-muted-foreground">
            {professeurs.length} professeur{professeurs.length > 1 ? 's' : ''} actif{professeurs.length > 1 ? 's' : ''}
          </p>
        </div>
        <CreateProfesseurButton />
      </div>

      {/* Statistiques */}
      {stats && (
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
              <p className="text-xs text-muted-foreground">Professeurs enregistrés</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Actifs</CardTitle>
              <UserCheck className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.actifs}</div>
              <p className="text-xs text-muted-foreground">En activité</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Inactifs</CardTitle>
              <UserX className="h-4 w-4 text-red-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.inactifs}</div>
              <p className="text-xs text-muted-foreground">Désactivés</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avec Classes</CardTitle>
              <GraduationCap className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.avecClasses}</div>
              <p className="text-xs text-muted-foreground">Affectations actives</p>
            </CardContent>
          </Card>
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
    </div>
  );
}
