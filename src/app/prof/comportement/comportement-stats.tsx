import { getCurrentAccount } from '@/lib/auth/actions';
import { createClient } from '@/lib/supabase/server';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default async function ComportementStats() {
  const account = await getCurrentAccount();
  if (!account?.professeur_id) {
    return null;
  }

  const supabase = await createClient();

  // Il y a 7 jours
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  const weekAgoStr = weekAgo.toISOString().split('T')[0];

  // Récupérer les classes du professeur
  const { data: classesData } = await supabase
    .from('affectations_profs_classes')
    .select('classe_id')
    .eq('professeur_id', account.professeur_id)
    .eq('actif', true);

  const classes = classesData as Array<{ classe_id: string }> | null;

  if (!classes || classes.length === 0) {
    return (
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600">
              Élèves en alerte
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">0</div>
            <p className="text-xs text-gray-500">Points &lt; 60</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600">
              Punitions en attente
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">0</div>
            <p className="text-xs text-gray-500">À exécuter</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600">
              Déductions cette semaine
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-gray-500">7 derniers jours</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const classeIds = classes.map(c => c.classe_id);

  // Récupérer les élèves des classes
  const { data: elevesData } = await supabase
    .from('eleves')
    .select('id')
    .in('classe_id', classeIds)
    .eq('actif', true);

  const eleves = elevesData as Array<{ id: string }> | null;

  if (!eleves || eleves.length === 0) {
    return (
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600">
              Élèves en alerte
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">0</div>
            <p className="text-xs text-gray-500">Points &lt; 60</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600">
              Punitions en attente
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">0</div>
            <p className="text-xs text-gray-500">À exécuter</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600">
              Déductions cette semaine
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-gray-500">7 derniers jours</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const eleveIds = eleves.map(e => e.id);

  // Élèves en alerte (points < 60)
  const { count: countAlerte } = await supabase
    .from('solde_points_eleves')
    .select('*', { count: 'exact', head: true })
    .in('eleve_id', eleveIds)
    .lt('points_actuels', 60);

  // Punitions en attente
  const { count: countPunitions } = await supabase
    .from('punitions')
    .select('*', { count: 'exact', head: true })
    .in('eleve_id', eleveIds)
    .eq('statut', 'en_attente');

  // Déductions de la semaine
  const { count: countDeductions } = await supabase
    .from('deductions_points')
    .select('*', { count: 'exact', head: true })
    .in('classe_id', classeIds)
    .gte('date_deduction', weekAgoStr);

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-gray-600">
            Élèves en alerte
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-orange-600">{countAlerte || 0}</div>
          <p className="text-xs text-gray-500">Points &lt; 60</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-gray-600">
            Punitions en attente
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-red-600">{countPunitions || 0}</div>
          <p className="text-xs text-gray-500">À exécuter</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-gray-600">
            Déductions cette semaine
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{countDeductions || 0}</div>
          <p className="text-xs text-gray-500">7 derniers jours</p>
        </CardContent>
      </Card>
    </div>
  );
}
